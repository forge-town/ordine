use std::path::{Component, Path, PathBuf};

fn resolved_destination(path: &Path) -> Result<PathBuf, String> {
    let ancestor = path
        .ancestors()
        .find(|candidate| candidate.exists())
        .ok_or("The data directory has no accessible parent.")?;
    let parent = std::fs::canonicalize(ancestor)
        .map_err(|_| "The data directory parent could not be verified.")?;
    Ok(parent.join(
        path.strip_prefix(ancestor)
            .map_err(|_| "Invalid data directory.")?,
    ))
}

/// Resolve the existing parent before writing anything, including directory junctions/symlinks.
pub(crate) fn validate_data_directory(data: &Path, _home: &Path) -> Result<(), String> {
    if !data.is_absolute()
        || data
            .components()
            .any(|component| component == Component::ParentDir)
    {
        return Err("Ordine requires an absolute data directory without parent traversal.".into());
    }
    let _destination = resolved_destination(data)?;
    Ok(())
}

#[cfg(test)]
mod tests {
    use super::*;
    #[test]
    fn parent_traversal_is_refused_without_writes() {
        let home = std::env::temp_dir().join(format!("ordine-path-{}", uuid::Uuid::new_v4()));
        std::fs::create_dir_all(home.join(".ordine")).unwrap();
        assert!(validate_data_directory(&home.join(".ordine/data/../other"), &home).is_err());
        assert!(validate_data_directory(&home.join(".ordine/data"), &home).is_ok());
        assert!(!home.join(".ordine/data").exists());
    }
}
