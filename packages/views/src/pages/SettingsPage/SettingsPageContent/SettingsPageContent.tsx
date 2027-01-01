import { useState, type ComponentType, type ReactNode } from "react";
import {
  Bell,
  Blocks,
  BookOpen,
  Bot,
  Box,
  Boxes,
  Code,
  Cpu,
  FlaskConical,
  FolderKanban,
  Gauge,
  Globe,
  KeyRound,
  Palette,
  Plug,
  Radio,
  ShieldCheck,
  Sliders,
  Wrench,
} from "lucide-react";
import { useTranslation } from "react-i18next";
import { Button } from "@repo/ui/button";
import { cn } from "@repo/ui/lib/utils";
import { useOptionalPlatform } from "../../../platform";
import { PageHeaderVariantProvider } from "../../../components/PageHeader";
import { AgentsPage } from "../../AgentsPage";
import { ComponentsPage } from "../../ComponentsPage";
import { ConnectorsPage } from "../../ConnectorsPage";
import { DistillationsPage } from "../../DistillationsPage";
import { ObjectsPage } from "../../ObjectsPage";
import { OperationsPage } from "../../OperationsPage";
import { RuntimeDetailPage } from "../../RuntimeDetailPage";
import { RuntimeEditPage } from "../../RuntimeEditPage";
import { RuntimesPage } from "../../RuntimesPage";
import { SkillsPage } from "../../SkillsPage";
import { UsagePage } from "../../UsagePage";
import { SettingsAccountFooter } from "../SettingsAccountFooter";
import {
  AdvancedSection,
  ApiKeysSection,
  AppearanceSection,
  AutonomySection,
  DefaultsSection,
  DeveloperSection,
  LanguageSection,
  NotificationsSection,
  RelaySection,
  WorkspaceSection,
} from "../sections";

type Section =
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
  | "apiKeys"
  | "appearance"
  | "relay"
  | "autonomy"
  | "defaults"
  | "developer"
  | "language"
  | "notifications"
  | "workspace";

const SECTION_ICONS: Record<Section, ComponentType<{ className?: string }>> = {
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
  apiKeys: KeyRound,
  appearance: Palette,
  relay: Radio,
  autonomy: ShieldCheck,
  defaults: Sliders,
  developer: Code,
  language: Globe,
  notifications: Bell,
  workspace: FolderKanban,
};

const SECTION_LABEL_KEYS: Record<Section, { key: string; fallback?: string }> = {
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
  appearance: { key: "settings.sections.appearance", fallback: "外观与皮肤" },
  notifications: { key: "settings.sections.notifications" },
  defaults: { key: "settings.sections.defaults" },
  apiKeys: { key: "settings.sections.apiKeys", fallback: "API 密钥" },
  relay: { key: "settings.sections.relay", fallback: "中继服务" },
  autonomy: { key: "settings.sections.autonomy" },
  workspace: { key: "settings.sections.workspace" },
  advanced: { key: "settings.sections.advanced" },
  developer: { key: "settings.sections.developer" },
};

const SECTION_GROUPS: Array<{ ids: Section[]; titleKey: string; defaultTitle?: string }> = [
  {
    ids: ["runtimes", "agents", "usage"],
    titleKey: "settings.groups.agents",
    defaultTitle: "智能体",
  },
  {
    ids: ["skills", "connectors"],
    titleKey: "settings.groups.capabilities",
    defaultTitle: "能力",
  },
  {
    ids: ["operations", "components", "objects", "distillations"],
    titleKey: "settings.groups.resources",
    defaultTitle: "资源",
  },
  { ids: ["language", "appearance", "notifications"], titleKey: "settings.groups.workspace" },
  { ids: ["defaults", "autonomy", "apiKeys", "relay"], titleKey: "settings.groups.execution" },
  {
    ids: ["workspace", "advanced", ...(import.meta.env.DEV ? (["developer"] as Section[]) : [])],
    titleKey: "settings.groups.data",
  },
];

type SelectedRuntimeView = {
  runtimeId: string;
  mode: "detail" | "edit";
};

const WEB_CLOUD_HIDDEN_SECTIONS = new Set<Section>(["apiKeys", "relay", "developer"]);

export const SettingsPageContent = ({ accountFooter }: { accountFooter?: ReactNode }) => {
  const { t } = useTranslation();
  const platform = useOptionalPlatform();
  const isWebCloud = platform?.clientSurface === "web-cloud";
  const hideHostOnlySections =
    isWebCloud && (!platform?.hasLocalServer || Boolean(platform?.activeRemoteWorkspace));
  const visibleGroups = SECTION_GROUPS.map((group) => ({
    ...group,
    ids: hideHostOnlySections
      ? group.ids.filter((id) => !WEB_CLOUD_HIDDEN_SECTIONS.has(id))
      : group.ids,
  })).filter((group) => group.ids.length > 0);
  const [active, setActive] = useState<Section>("language");
  const effectiveActive =
    hideHostOnlySections && WEB_CLOUD_HIDDEN_SECTIONS.has(active) ? "language" : active;
  const [selectedRuntimeView, setSelectedRuntimeView] = useState<SelectedRuntimeView | null>(null);

  const handleConfigureRuntime = (runtimeId: string) => {
    setSelectedRuntimeView({ runtimeId, mode: "detail" });
  };
  const handleRuntimeBackToList = () => {
    setSelectedRuntimeView(null);
  };
  const handleRuntimeOpenEdit = () => {
    setSelectedRuntimeView((current) =>
      current ? { runtimeId: current.runtimeId, mode: "edit" } : null,
    );
  };
  const handleRuntimeBackToDetail = () => {
    setSelectedRuntimeView((current) =>
      current ? { runtimeId: current.runtimeId, mode: "detail" } : null,
    );
  };

  return (
    <div
      className="flex h-full min-h-0 flex-col overflow-hidden md:flex-row"
      data-slot="settings-page"
    >
      <aside
        className="flex shrink-0 flex-col border-b border-border/70 bg-background md:w-52 md:border-b-0 md:border-r"
        data-slot="settings-sidebar"
      >
        <nav className="min-h-0 flex-1 overflow-y-auto md:pb-4 md:pt-8">
          <div className="flex gap-1 overflow-x-auto p-2 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden md:block md:p-0">
            {visibleGroups.map((group) => (
              <div key={group.titleKey} className="contents md:block md:pb-3">
                <div className="hidden px-4 pb-1 text-[10px] font-semibold uppercase text-muted-foreground md:block">
                  {t(group.titleKey, { defaultValue: group.defaultTitle })}
                </div>
                {group.ids.map((id) => {
                  const Icon = SECTION_ICONS[id];
                  const labelMeta = SECTION_LABEL_KEYS[id];
                  const label = t(labelMeta.key, { defaultValue: labelMeta.fallback });
                  const handleSectionClick = () => {
                    setSelectedRuntimeView(null);
                    setActive(id);
                  };

                  return (
                    <Button
                      key={id}
                      className={cn(
                        "h-9 w-auto shrink-0 justify-start gap-2 rounded-md px-3 text-sm md:w-full md:rounded-none md:px-4",
                        effectiveActive === id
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
                    </Button>
                  );
                })}
              </div>
            ))}
          </div>
        </nav>

        <div
          className="hidden shrink-0 border-t border-border/70 p-2 md:block"
          data-testid="settings-sidebar-account"
        >
          {accountFooter ?? <SettingsAccountFooter />}
        </div>
      </aside>

      <PageHeaderVariantProvider value="settings">
        <div
          className="flex min-h-0 min-w-0 flex-1 flex-col overflow-hidden px-1 sm:px-3"
          data-embedded-page="true"
          data-testid="settings-content-pane"
        >
          {effectiveActive === "runtimes" &&
            (selectedRuntimeView === null ? (
              <RuntimesPage onConfigureRuntime={handleConfigureRuntime} />
            ) : selectedRuntimeView.mode === "detail" ? (
              <RuntimeDetailPage
                runtimeIdOverride={selectedRuntimeView.runtimeId}
                onBack={handleRuntimeBackToList}
                onEdit={handleRuntimeOpenEdit}
              />
            ) : (
              <RuntimeEditPage
                runtimeIdOverride={selectedRuntimeView.runtimeId}
                onBack={handleRuntimeBackToDetail}
                onSaved={handleRuntimeBackToDetail}
              />
            ))}
          {effectiveActive === "agents" && <AgentsPage />}
          {effectiveActive === "skills" && <SkillsPage />}
          {effectiveActive === "connectors" && <ConnectorsPage />}
          {effectiveActive === "operations" && <OperationsPage />}
          {effectiveActive === "components" && <ComponentsPage />}
          {effectiveActive === "objects" && <ObjectsPage />}
          {effectiveActive === "distillations" && <DistillationsPage />}
          {effectiveActive === "usage" && <UsagePage />}
          {effectiveActive === "language" && <LanguageSection />}
          {effectiveActive === "appearance" && <AppearanceSection />}
          {effectiveActive === "notifications" && <NotificationsSection />}
          {effectiveActive === "defaults" && <DefaultsSection />}
          {effectiveActive === "autonomy" && <AutonomySection />}
          {effectiveActive === "apiKeys" && <ApiKeysSection />}
          {effectiveActive === "relay" && <RelaySection />}
          {effectiveActive === "workspace" && <WorkspaceSection />}
          {effectiveActive === "advanced" && <AdvancedSection />}
          {effectiveActive === "developer" && <DeveloperSection />}
        </div>
      </PageHeaderVariantProvider>
    </div>
  );
};
