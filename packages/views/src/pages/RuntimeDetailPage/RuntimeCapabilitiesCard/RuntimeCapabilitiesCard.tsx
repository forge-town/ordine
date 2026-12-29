import { Globe, Monitor, Plug, Shield, Sparkles, Terminal } from "lucide-react";
import {
  DEFAULT_LOCAL_EXECUTION_CAPABILITIES,
  type AgentRuntime,
  type LocalExecutionCapabilities,
  type RuntimeSandboxMode,
} from "@repo/schemas";
import { Button } from "@repo/ui/button";
import { cn } from "@repo/ui/lib/utils";

export interface RuntimeCapabilitiesCardProps {
  runtimeType: AgentRuntime;
  value?: LocalExecutionCapabilities;
  disabled?: boolean;
  onChange: (next: LocalExecutionCapabilities) => void;
}

const SANDBOX_OPTIONS: readonly {
  value: RuntimeSandboxMode;
  label: string;
  hint: string;
  flag: string;
}[] = [
  {
    value: "workspace-write",
    label: "工作区读写",
    hint: "允许在工作区与授权目录读写文件",
    flag: "workspace-write",
  },
  {
    value: "danger-full-access",
    label: "完全访问",
    hint: "放开全部本地路径读写与执行权限",
    flag: "danger-full-access",
  },
  {
    value: "read-only",
    label: "仅只读",
    hint: "禁止写入文件，仅读取和对话输出",
    flag: "read-only",
  },
];

type BooleanCapabilityKey = Exclude<keyof LocalExecutionCapabilities, "sandboxMode">;

const TOGGLE_ITEMS: readonly {
  key: BooleanCapabilityKey;
  label: string;
  description: string;
  codexFlag: string;
  claudeFlag: string;
  icon: typeof Terminal;
}[] = [
  {
    key: "allowShellTools",
    label: "命令与文件工具",
    description: "允许执行本地脚本、命令行以及读写素材与产物文件。",
    codexFlag: "shell_tool / unified_exec / js_repl",
    claudeFlag: "Bash / Edit / Write",
    icon: Terminal,
  },
  {
    key: "allowSkillDiscovery",
    label: "宿主机 Skill 自动发现",
    description: "允许运行时读取本地技能目录与 SKILL.md 并直接调用技能。",
    codexFlag: "skip_host_skill_discovery=false · ~/.codex/skills",
    claudeFlag: "~/.claude/skills · SKILL.md",
    icon: Sparkles,
  },
  {
    key: "allowWebSearch",
    label: "联网搜索",
    description: "允许在执行过程中搜索网页或抓取外部参考资料。",
    codexFlag: "web_search=live · search_tool",
    claudeFlag: "WebSearch / WebFetch",
    icon: Globe,
  },
  {
    key: "allowMcpAndPlugins",
    label: "插件与 MCP 工具",
    description: "允许加载已配置的 MCP 服务与运行时插件。",
    codexFlag: "plugins / apps / remote_plugin",
    claudeFlag: "MCP servers",
    icon: Plug,
  },
  {
    key: "allowBrowserTools",
    label: "浏览器与桌面控制",
    description: "允许运行时调用内置浏览器或桌面自动化能力。",
    codexFlag: "browser_use / computer_use",
    claudeFlag: "browser automation",
    icon: Monitor,
  },
];

export const RuntimeCapabilitiesCard = ({
  runtimeType,
  value,
  disabled = false,
  onChange,
}: RuntimeCapabilitiesCardProps) => {
  const current: LocalExecutionCapabilities = {
    ...DEFAULT_LOCAL_EXECUTION_CAPABILITIES,
    ...value,
  };

  const handleSandboxSelect = (sandboxMode: RuntimeSandboxMode) => {
    if (disabled || sandboxMode === current.sandboxMode) return;
    onChange({ ...current, sandboxMode });
  };

  const handleToggle = (key: BooleanCapabilityKey) => {
    if (disabled) return;
    onChange({ ...current, [key]: !current[key] });
  };

  return (
    <section
      aria-label="运行能力白盒配置"
      className="space-y-4 rounded-xl border border-border bg-surface-2/40 p-4"
      data-testid="runtime-capabilities-card"
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <Shield className="size-4 text-foreground" />
          <div>
            <h3 className="text-xs font-semibold text-foreground">运行能力开关（白盒配置）</h3>
            <p className="text-[11px] text-muted-foreground">
              直接映射为启动 {runtimeType} CLI 时的真实参数，不再隐藏限制任何工具。
            </p>
          </div>
        </div>
      </div>

      {/* Sandbox mode selector */}
      <div className="space-y-2 rounded-lg border border-border bg-surface p-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span className="text-xs font-medium text-foreground">沙箱与文件写入权限</span>
          <span className="font-mono text-[10.5px] text-muted-foreground">
            {runtimeType === "claude-code"
              ? `--permission-mode ${current.sandboxMode === "read-only" ? "plan" : "bypassPermissions"}`
              : `--sandbox ${current.sandboxMode}`}
          </span>
        </div>
        <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
          {SANDBOX_OPTIONS.map((option) => {
            const active = current.sandboxMode === option.value;

            return (
              <Button
                key={option.value}
                unstyled
                aria-pressed={active}
                className={cn(
                  "flex flex-col items-start rounded-lg border px-3 py-2 text-left transition-colors disabled:opacity-50",
                  active
                    ? "border-foreground bg-foreground text-background"
                    : "border-border bg-background text-foreground hover:bg-surface-2",
                )}
                data-testid={`runtime-sandbox-${option.value}`}
                disabled={disabled}
                type="button"
                onClick={() => handleSandboxSelect(option.value)}
              >
                <span className="text-xs font-medium">{option.label}</span>
                <span
                  className={cn(
                    "mt-0.5 text-[10.5px] leading-4",
                    active ? "text-background/80" : "text-muted-foreground",
                  )}
                >
                  {option.hint}
                </span>
              </Button>
            );
          })}
        </div>
      </div>

      {/* Capability switches */}
      <div className="divide-y divide-border/70 overflow-hidden rounded-lg border border-border bg-surface">
        {TOGGLE_ITEMS.map((item) => {
          const IconComponent = item.icon;
          const enabled = current[item.key];
          const flagText = runtimeType === "claude-code" ? item.claudeFlag : item.codexFlag;

          return (
            <div key={item.key} className="flex items-center justify-between gap-3 px-3.5 py-2.5">
              <div className="flex min-w-0 items-start gap-2.5">
                <div className="mt-0.5 flex size-7 shrink-0 items-center justify-center rounded-md border border-border bg-surface-2 text-foreground">
                  <IconComponent className="size-3.5" />
                </div>
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="text-xs font-medium text-foreground">{item.label}</span>
                    <span className="font-mono text-[10px] text-muted-foreground">{flagText}</span>
                  </div>
                  <p className="mt-0.5 text-[11px] leading-4 text-muted-foreground">
                    {item.description}
                  </p>
                </div>
              </div>

              <Button
                aria-pressed={enabled}
                className="h-7 shrink-0 rounded-md px-2.5 text-xs"
                data-testid={`runtime-capability-${item.key}`}
                disabled={disabled}
                size="sm"
                type="button"
                variant={enabled ? "default" : "outline"}
                onClick={() => handleToggle(item.key)}
              >
                {enabled ? "已开启" : "已关闭"}
              </Button>
            </div>
          );
        })}
      </div>
    </section>
  );
};
