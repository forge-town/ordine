import { useState, type ComponentType, type ReactNode } from "react";
import {
  Bell,
  Blocks,
  BookOpen,
  Bot,
  Box,
  Boxes,
  CalendarClock,
  ChevronRight,
  Code,
  Cpu,
  FlaskConical,
  FolderKanban,
  Gauge,
  Globe,
  History,
  Layers,
  MessageSquare,
  Plug,
  Settings,
  ShieldCheck,
  Sliders,
  Wrench,
} from "lucide-react";
import { useTranslation } from "react-i18next";
import { Button } from "@repo/ui/button";
import { cn } from "@repo/ui/lib/utils";
import { PageHeader } from "../../../components/PageHeader";
import { AgentsPage } from "../../AgentsPage";
import { ComponentsPage } from "../../ComponentsPage";
import { ConnectorsPage } from "../../ConnectorsPage";
import { ConversationsPage } from "../../ConversationsPage";
import { DistillationsPage } from "../../DistillationsPage";
import { JobsPage } from "../../JobsPage";
import { ObjectsPage } from "../../ObjectsPage";
import { OperationsPage } from "../../OperationsPage";
import { PipelinesPage } from "../../PipelinesPage";
import { RuntimesPage } from "../../RuntimesPage";
import { SchedulePage } from "../../SchedulePage";
import { SkillsPage } from "../../SkillsPage";
import { UsagePage } from "../../UsagePage";
import {
  AdvancedSection,
  AutonomySection,
  DefaultsSection,
  DeveloperSection,
  LanguageSection,
  NotificationsSection,
  WorkspaceSection,
} from "../sections";

type Section =
  | "pipelines"
  | "jobs"
  | "schedule"
  | "conversations"
  | "agents"
  | "runtimes"
  | "skills"
  | "connectors"
  | "operations"
  | "components"
  | "objects"
  | "distillations"
  | "usage"
  | "advanced"
  | "autonomy"
  | "defaults"
  | "developer"
  | "language"
  | "notifications"
  | "workspace";

const EMBEDDED_SECTIONS = new Set<Section>([
  "pipelines",
  "jobs",
  "schedule",
  "conversations",
  "agents",
  "runtimes",
  "skills",
  "connectors",
  "operations",
  "components",
  "objects",
  "distillations",
  "usage",
]);

const SECTION_ICONS: Record<Section, ComponentType<{ className?: string }>> = {
  pipelines: Layers,
  jobs: History,
  schedule: CalendarClock,
  conversations: MessageSquare,
  agents: Bot,
  runtimes: Cpu,
  skills: BookOpen,
  connectors: Plug,
  operations: Blocks,
  components: Boxes,
  objects: Box,
  distillations: FlaskConical,
  usage: Gauge,
  advanced: Wrench,
  autonomy: ShieldCheck,
  defaults: Sliders,
  developer: Code,
  language: Globe,
  notifications: Bell,
  workspace: FolderKanban,
};

const SECTION_LABEL_KEYS: Record<Section, { key: string; fallback?: string }> = {
  pipelines: { key: "nav.pipelines", fallback: "流水线" },
  jobs: { key: "nav.jobs", fallback: "运行记录" },
  schedule: { key: "nav.schedule", fallback: "定时任务" },
  conversations: { key: "nav.conversations", fallback: "对话" },
  runtimes: { key: "nav.runtimes", fallback: "运行时" },
  agents: { key: "nav.agents", fallback: "智能体" },
  skills: { key: "nav.skills", fallback: "技能" },
  connectors: { key: "nav.items.connectors", fallback: "连接器" },
  operations: { key: "nav.operations", fallback: "操作库" },
  components: { key: "nav.components", fallback: "组件" },
  objects: { key: "nav.objects", fallback: "对象" },
  distillations: { key: "nav.distillations", fallback: "蒸馏" },
  usage: { key: "nav.items.usage", fallback: "用量" },
  language: { key: "settings.sections.language" },
  notifications: { key: "settings.sections.notifications" },
  defaults: { key: "settings.sections.defaults" },
  autonomy: { key: "settings.sections.autonomy" },
  workspace: { key: "settings.sections.workspace" },
  advanced: { key: "settings.sections.advanced" },
  developer: { key: "settings.sections.developer" },
};

const SECTION_GROUPS: Array<{ ids: Section[]; titleKey: string; defaultTitle?: string }> = [
  {
    ids: ["pipelines", "jobs", "schedule", "conversations"],
    titleKey: "settings.groups.pipelinesAndRuns",
    defaultTitle: "流水线与运行",
  },
  {
    ids: ["runtimes", "agents", "skills", "connectors"],
    titleKey: "settings.groups.agentsAndCapabilities",
    defaultTitle: "智能体与能力",
  },
  {
    ids: ["operations", "components", "objects", "distillations", "usage"],
    titleKey: "settings.groups.resourcesAndConfig",
    defaultTitle: "资源与配置",
  },
  { ids: ["language", "notifications"], titleKey: "settings.groups.workspace" },
  { ids: ["defaults", "autonomy"], titleKey: "settings.groups.execution" },
  {
    ids: ["workspace", "advanced", ...(import.meta.env.DEV ? (["developer"] as Section[]) : [])],
    titleKey: "settings.groups.data",
  },
];

export const SettingsPageContent = ({ actions }: { actions?: ReactNode }) => {
  const { t } = useTranslation();
  const [active, setActive] = useState<Section>("language");
  const isEmbeddedPage = EMBEDDED_SECTIONS.has(active);

  return (
    <div className="flex h-full flex-col overflow-hidden">
      <PageHeader
        actions={actions}
        icon={<Settings className="h-4 w-4 text-primary" />}
        title={t("settings.title")}
      />

      <div className="flex min-h-0 flex-1 flex-col overflow-hidden md:flex-row">
        <nav className="shrink-0 overflow-y-auto border-b border-border bg-background md:w-52 md:border-b-0 md:border-r md:py-4">
          <div className="flex gap-1 overflow-x-auto p-2 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden md:block md:p-0">
            {SECTION_GROUPS.map((group) => (
              <div key={group.titleKey} className="contents md:block md:pb-3">
                <div className="hidden px-4 pb-1 text-[10px] font-semibold uppercase text-muted-foreground md:block">
                  {t(group.titleKey, { defaultValue: group.defaultTitle })}
                </div>
                {group.ids.map((id) => {
                  const Icon = SECTION_ICONS[id];
                  const labelMeta = SECTION_LABEL_KEYS[id];
                  const label = t(labelMeta.key, { defaultValue: labelMeta.fallback });
                  const handleSectionClick = () => setActive(id);

                  return (
                    <Button
                      key={id}
                      className={cn(
                        "h-9 w-auto shrink-0 justify-start gap-2 rounded-md px-3 text-sm md:w-full md:rounded-none md:px-4",
                        active === id
                          ? "bg-accent font-medium text-accent-foreground"
                          : "text-muted-foreground hover:bg-accent/50 hover:text-foreground",
                      )}
                      data-testid={`settings-nav-${id}`}
                      type="button"
                      variant="ghost"
                      onClick={handleSectionClick}
                    >
                      <Icon className="h-4 w-4 shrink-0" />
                      {label}
                      {active === id ? (
                        <ChevronRight className="ml-auto hidden h-3.5 w-3.5 text-primary md:block" />
                      ) : null}
                    </Button>
                  );
                })}
              </div>
            ))}
          </div>
        </nav>

        {isEmbeddedPage ? (
          <div className="min-h-0 min-w-0 flex-1 overflow-hidden" data-embedded-page="true">
            {active === "pipelines" && <PipelinesPage />}
            {active === "jobs" && <JobsPage />}
            {active === "schedule" && <SchedulePage />}
            {active === "conversations" && <ConversationsPage />}
            {active === "runtimes" && <RuntimesPage />}
            {active === "agents" && <AgentsPage />}
            {active === "skills" && <SkillsPage />}
            {active === "connectors" && <ConnectorsPage />}
            {active === "operations" && <OperationsPage />}
            {active === "components" && <ComponentsPage />}
            {active === "objects" && <ObjectsPage />}
            {active === "distillations" && <DistillationsPage />}
            {active === "usage" && <UsagePage />}
          </div>
        ) : (
          <div className="min-h-0 min-w-0 flex-1 overflow-y-auto px-4 pb-8 pt-5 sm:px-7">
            <div className="mx-auto max-w-lg space-y-6">
              {active === "language" && <LanguageSection />}
              {active === "notifications" && <NotificationsSection />}
              {active === "defaults" && <DefaultsSection />}
              {active === "autonomy" && <AutonomySection />}
              {active === "workspace" && <WorkspaceSection />}
              {active === "advanced" && <AdvancedSection />}
              {active === "developer" && <DeveloperSection />}
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
