use crate::execution::protected_write;
use crate::process_tree::ProcessTree;
use crate::protocol::token;
use serde::{Deserialize, Serialize};
use std::fs;
use std::net::TcpListener;
use std::path::{Path, PathBuf};
use std::process::{Command, Stdio};
use std::thread;
use std::time::{Duration, Instant};

pub(crate) const CONTAINER_NAME: &str = "ordine-desktop-pg";
pub(crate) const VOLUME_NAME: &str = "ordine-desktop-pgdata";
pub(crate) const IMAGE_NAME: &str = "postgres:16-alpine";
const DB_USER: &str = "ordine";
const DB_NAME: &str = "ordine";
const DEFAULT_HOST_PORT: u16 = 15432;
const READY_TIMEOUT: Duration = Duration::from_secs(45);

#[derive(Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct DockerStatus {
    pub installed: bool,
    pub running: bool,
    pub container_exists: bool,
    pub container_running: bool,
    pub container_name: String,
    pub image: String,
    pub error: Option<String>,
}

#[derive(Serialize, Deserialize)]
struct DockerDbCredentials {
    password: String,
    port: u16,
}

fn find_docker_binary() -> Option<PathBuf> {
    let exe_name = if cfg!(windows) {
        "docker.exe"
    } else {
        "docker"
    };
    if let Some(paths) = std::env::var_os("PATH") {
        for dir in std::env::split_paths(&paths) {
            let candidate = dir.join(exe_name);
            if candidate.is_file() {
                return Some(candidate);
            }
        }
    }
    let mut fallbacks: Vec<PathBuf> = Vec::new();
    #[cfg(target_os = "macos")]
    {
        fallbacks.push(PathBuf::from("/usr/local/bin/docker"));
        fallbacks.push(PathBuf::from("/opt/homebrew/bin/docker"));
        fallbacks.push(PathBuf::from(
            "/Applications/Docker.app/Contents/Resources/bin/docker",
        ));
        if let Some(home) = std::env::var_os("HOME").map(PathBuf::from) {
            fallbacks.push(home.join(".orbstack/bin/docker"));
            fallbacks.push(home.join(".rd/bin/docker"));
            fallbacks.push(home.join(".docker/bin/docker"));
        }
    }
    #[cfg(target_os = "linux")]
    {
        fallbacks.push(PathBuf::from("/usr/bin/docker"));
        fallbacks.push(PathBuf::from("/usr/local/bin/docker"));
    }
    #[cfg(windows)]
    {
        if let Some(pf) = std::env::var_os("ProgramFiles").map(PathBuf::from) {
            fallbacks.push(pf.join("Docker/Docker/resources/bin/docker.exe"));
        }
    }
    fallbacks.into_iter().find(|path| path.is_file())
}

fn docker_cmd(binary: &Path) -> Command {
    let mut cmd = Command::new(binary);
    ProcessTree::configure(&mut cmd);
    cmd.stdin(Stdio::null());
    cmd
}

fn inspect_container_state(binary: &Path) -> (bool, bool) {
    let output = docker_cmd(binary)
        .args([
            "ps",
            "-a",
            "--filter",
            &format!("name=^/{CONTAINER_NAME}$"),
            "--format",
            "{{.State}}",
        ])
        .output();
    match output {
        Ok(out) if out.status.success() => {
            let state = String::from_utf8_lossy(&out.stdout).trim().to_lowercase();
            if state.is_empty() {
                (false, false)
            } else {
                (true, state == "running")
            }
        }
        _ => (false, false),
    }
}

pub(crate) fn probe() -> DockerStatus {
    let base = DockerStatus {
        installed: false,
        running: false,
        container_exists: false,
        container_running: false,
        container_name: CONTAINER_NAME.to_string(),
        image: IMAGE_NAME.to_string(),
        error: None,
    };
    let Some(binary) = find_docker_binary() else {
        return base;
    };
    let info = docker_cmd(&binary)
        .args(["info", "--format", "{{.ServerVersion}}"])
        .output();
    match info {
        Ok(out) if out.status.success() => {
            let (container_exists, container_running) = inspect_container_state(&binary);
            DockerStatus {
                installed: true,
                running: true,
                container_exists,
                container_running,
                ..base
            }
        }
        Ok(out) => {
            let stderr = String::from_utf8_lossy(&out.stderr).trim().to_string();
            DockerStatus {
                installed: true,
                running: false,
                error: if stderr.is_empty() {
                    Some("Docker daemon is not running.".into())
                } else {
                    Some(stderr)
                },
                ..base
            }
        }
        Err(error) => DockerStatus {
            installed: true,
            running: false,
            error: Some(error.to_string()),
            ..base
        },
    }
}

fn find_free_port(preferred: u16) -> Result<u16, String> {
    if TcpListener::bind(("127.0.0.1", preferred)).is_ok() {
        return Ok(preferred);
    }
    for port in (DEFAULT_HOST_PORT + 1)..=(DEFAULT_HOST_PORT + 100) {
        if TcpListener::bind(("127.0.0.1", port)).is_ok() {
            return Ok(port);
        }
    }
    Err("Could not find a free local port for the Docker PostgreSQL container.".into())
}

fn load_or_create_credentials(data_dir: &Path) -> Result<DockerDbCredentials, String> {
    let path = data_dir.join("docker-pg.json");
    if let Ok(bytes) = fs::read(&path) {
        if let Ok(parsed) = serde_json::from_slice::<DockerDbCredentials>(&bytes) {
            if parsed.password.len() >= 16 && parsed.port > 0 {
                return Ok(parsed);
            }
        }
    }
    let creds = DockerDbCredentials {
        password: token()?,
        port: find_free_port(DEFAULT_HOST_PORT)?,
    };
    let bytes = serde_json::to_vec(&creds)
        .map_err(|_| "Could not serialize Docker database credentials.")?;
    protected_write(&path, &bytes)?;
    Ok(creds)
}

fn inspect_bound_port(binary: &Path) -> Option<u16> {
    let output = docker_cmd(binary)
        .args(["port", CONTAINER_NAME, "5432/tcp"])
        .output()
        .ok()?;
    if !output.status.success() {
        return None;
    }
    let text = String::from_utf8_lossy(&output.stdout);
    let line = text.lines().next()?.trim();
    line.rsplit(':').next()?.parse::<u16>().ok()
}

fn wait_until_ready(binary: &Path) -> Result<(), String> {
    let deadline = Instant::now() + READY_TIMEOUT;
    while Instant::now() < deadline {
        let ready = docker_cmd(binary)
            .args(["exec", CONTAINER_NAME, "pg_isready", "-U", DB_USER, "-d", DB_NAME])
            .stdout(Stdio::null())
            .stderr(Stdio::null())
            .status();
        if matches!(ready, Ok(status) if status.success()) {
            return Ok(());
        }
        thread::sleep(Duration::from_millis(400));
    }
    Err("Timed out waiting for the Docker PostgreSQL container to become ready.".into())
}

pub(crate) fn ensure_started<F>(data_dir: &Path, mut on_stage: F) -> Result<String, String>
where
    F: FnMut(&str),
{
    let binary = find_docker_binary()
        .ok_or("Docker was not found on this machine. Install Docker Desktop or OrbStack first.")?;
    let info = docker_cmd(&binary)
        .args(["info", "--format", "{{.ServerVersion}}"])
        .output()
        .map_err(|_| "Could not invoke Docker.")?;
    if !info.status.success() {
        return Err("Docker is installed but not running. Start Docker Desktop or OrbStack and retry.".into());
    }

    fs::create_dir_all(data_dir).map_err(|_| "Could not create the separate v2 data directory.")?;
    let mut creds = load_or_create_credentials(data_dir)?;
    let (exists, running) = inspect_container_state(&binary);

    if exists {
        if !running {
            on_stage("starting_docker_db");
            let start = docker_cmd(&binary)
                .args(["start", CONTAINER_NAME])
                .output()
                .map_err(|_| "Could not start the local PostgreSQL container.")?;
            if !start.status.success() {
                let stderr = String::from_utf8_lossy(&start.stderr).trim().to_string();
                return Err(if stderr.is_empty() {
                    "Could not start the existing Docker PostgreSQL container.".into()
                } else {
                    format!("Could not start the Docker PostgreSQL container: {stderr}")
                });
            }
        }
        if let Some(bound_port) = inspect_bound_port(&binary) {
            creds.port = bound_port;
        }
    } else {
        let has_image = docker_cmd(&binary)
            .args(["image", "inspect", IMAGE_NAME])
            .stdout(Stdio::null())
            .stderr(Stdio::null())
            .status()
            .map(|status| status.success())
            .unwrap_or(false);
        if !has_image {
            on_stage("pulling_image");
            let pull = docker_cmd(&binary)
                .args(["pull", IMAGE_NAME])
                .output()
                .map_err(|_| "Could not pull the PostgreSQL Docker image.")?;
            if !pull.status.success() {
                let stderr = String::from_utf8_lossy(&pull.stderr).trim().to_string();
                return Err(if stderr.is_empty() {
                    format!("Could not pull Docker image {IMAGE_NAME}.")
                } else {
                    format!("Could not pull Docker image {IMAGE_NAME}: {stderr}")
                });
            }
        }

        let port = find_free_port(creds.port)?;
        if port != creds.port {
            creds.port = port;
            let bytes = serde_json::to_vec(&creds)
                .map_err(|_| "Could not update Docker database port configuration.")?;
            protected_write(&data_dir.join("docker-pg.json"), &bytes)?;
        }

        on_stage("starting_docker_db");
        let run = docker_cmd(&binary)
            .args([
                "run",
                "-d",
                "--name",
                CONTAINER_NAME,
                "-e",
                &format!("POSTGRES_USER={DB_USER}"),
                "-e",
                &format!("POSTGRES_PASSWORD={}", creds.password),
                "-e",
                &format!("POSTGRES_DB={DB_NAME}"),
                "-p",
                &format!("127.0.0.1:{}:5432", creds.port),
                "-v",
                &format!("{VOLUME_NAME}:/var/lib/postgresql/data"),
                IMAGE_NAME,
            ])
            .output()
            .map_err(|_| "Could not create the Docker PostgreSQL container.")?;
        if !run.status.success() {
            let stderr = String::from_utf8_lossy(&run.stderr).trim().to_string();
            return Err(if stderr.is_empty() {
                "Could not launch the Docker PostgreSQL container.".into()
            } else {
                format!("Could not launch the Docker PostgreSQL container: {stderr}")
            });
        }
    }

    on_stage("starting_docker_db");
    wait_until_ready(&binary)?;
    Ok(format!(
        "postgresql://{DB_USER}:{}@127.0.0.1:{}/{DB_NAME}",
        creds.password, creds.port
    ))
}

pub(crate) fn stop_if_running() {
    let Some(binary) = find_docker_binary() else {
        return;
    };
    let (_, running) = inspect_container_state(&binary);
    if running {
        let _ = docker_cmd(&binary)
            .args(["stop", "-t", "10", CONTAINER_NAME])
            .stdout(Stdio::null())
            .stderr(Stdio::null())
            .status();
    }
}
