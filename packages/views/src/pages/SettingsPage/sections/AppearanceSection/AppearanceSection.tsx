import { Palette, Sparkles } from "lucide-react";
import { useTranslation } from "react-i18next";
import { useStore } from "zustand";
import { Badge } from "@repo/ui/badge";
import { Button } from "@repo/ui/button";
import { Tabs, TabsList, TabsTrigger } from "@repo/ui/tabs";
import { AgentAvatar } from "../../../../components/AgentAvatar";
import { PageHeader } from "../../../../components/PageHeader";
import { toastStore } from "../../../../store/toastStore";
import { useThemeStore, type ThemePreference, type ThemeSkin } from "../../../../store/themeStore";
import { SkinPreviewCard } from "./SkinPreviewCard";

const THEME_OPTIONS: readonly ThemePreference[] = ["light", "dark", "system"];

const SKIN_DEFINITIONS: ReadonlyArray<{
  description: string;
  id: ThemeSkin;
  tag?: string;
  title: string;
}> = [
  {
    id: "default",
    title: "默认极简",
    description: "柔和圆角、克制留白与清晰信息层级，适合长时间专注编排与阅读。",
  },
  {
    id: "pixel",
    title: "像素工坊",
    tag: "像素风",
    description: "硬朗直角边框、实体偏移阴影与复古点阵质感，像掌机工作台一样操控智能体。",
  },
];

export const AppearanceSection = () => {
  const { t } = useTranslation();
  const themeStore = useThemeStore();
  const preference = useStore(themeStore, (state) => state.preference);
  const setPreference = useStore(themeStore, (state) => state.setPreference);
  const skin = useStore(themeStore, (state) => state.skin);
  const setSkin = useStore(themeStore, (state) => state.setSkin);

  const handleSelectSkin = (nextSkin: ThemeSkin) => {
    if (nextSkin === skin) return;
    setSkin(nextSkin);
    toastStore.getState().addToast({
      type: "success",
      title: nextSkin === "pixel" ? "已切换为像素工坊皮肤" : "已切换为默认极简皮肤",
    });
  };

  const handleThemeChange = (next: string | null) => {
    if (next === "light" || next === "dark" || next === "system") {
      setPreference(next);
    }
  };

  const handlePreviewClick = () => {
    toastStore.getState().addToast({
      type: "success",
      title: skin === "pixel" ? "像素按键手感已生效" : "当前为默认极简皮肤",
    });
  };

  return (
    <div className="flex h-full flex-col overflow-hidden" data-testid="appearance-section">
      <PageHeader
        icon={<Palette className="size-[18px] text-muted-foreground" />}
        sub={t("settings.appearanceDescription", {
          defaultValue: "切换工作台皮肤风格与明暗配色，修改立即生效并自动保存。",
        })}
        title={t("settings.sections.appearance", { defaultValue: "外观与皮肤" })}
      />

      <div className="min-h-0 flex-1 overflow-y-auto px-4 pb-10 pt-2 sm:px-7">
        <div className="max-w-3xl space-y-8">
          {/* Skin Picker */}
          <section className="space-y-3" data-testid="skin-picker-section">
            <div>
              <h2 className="text-sm font-semibold text-foreground">界面皮肤</h2>
              <p className="mt-0.5 text-xs text-muted-foreground">
                在现代极简工作台与复古像素工坊之间自由切换，支持浅色与深色双配色。
              </p>
            </div>
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              {SKIN_DEFINITIONS.map((item) => (
                <SkinPreviewCard
                  key={item.id}
                  description={item.description}
                  selected={skin === item.id}
                  skin={item.id}
                  tag={item.tag}
                  title={item.title}
                  onSelect={handleSelectSkin}
                />
              ))}
            </div>
          </section>

          {/* Color Mode */}
          <section className="space-y-2.5">
            <div>
              <h2 className="text-sm font-semibold text-foreground">明暗模式</h2>
              <p className="mt-0.5 text-xs text-muted-foreground">
                默认极简与像素工坊均完整适配浅色与深色模式。
              </p>
            </div>
            <Tabs value={preference} onValueChange={handleThemeChange}>
              <TabsList className="w-fit" data-testid="appearance-theme-tabs">
                {THEME_OPTIONS.map((option) => (
                  <TabsTrigger key={option} value={option}>
                    {t(`settings.appearance.${option}`)}
                  </TabsTrigger>
                ))}
              </TabsList>
            </Tabs>
          </section>

          {/* Live Tactile Preview */}
          <section className="space-y-2.5">
            <h2 className="text-sm font-semibold text-foreground">当前皮肤控件预览</h2>
            <div
              className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-border/80 bg-surface p-4"
              data-testid="appearance-preview-card"
            >
              <div className="flex items-center gap-3">
                <AgentAvatar avatar="pixel:astronaut" name="任务指挥官" size="md" />
                <div>
                  <div className="flex items-center gap-2">
                    <span className="text-sm font-medium text-foreground">任务指挥官</span>
                    <Badge variant="outline">
                      <Sparkles className="size-3" />
                      <span>{skin === "pixel" ? "像素模式" : "极简模式"}</span>
                    </Badge>
                  </div>
                  <p className="mt-0.5 text-xs text-muted-foreground">
                    按钮、卡片、输入框、表格与标签均会随当前皮肤即时变化。
                  </p>
                </div>
              </div>
              <div className="flex items-center gap-2">
                <Button size="sm" type="button" variant="outline" onClick={handlePreviewClick}>
                  测试手感
                </Button>
                <Button size="sm" type="button" onClick={handlePreviewClick}>
                  主按钮
                </Button>
              </div>
            </div>
          </section>
        </div>
      </div>
    </div>
  );
};
