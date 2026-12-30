import { createFileRoute } from "@tanstack/react-router";
import { SettingsPage } from "@repo/views/SettingsPage";
import { WebUserFooter } from "@/components/WebUserFooter";

const WebSettingsPage = () => <SettingsPage accountFooter={<WebUserFooter />} />;

export const Route = createFileRoute("/_layout/settings")({
  head: () => ({
    meta: [{ title: "Settings | Ordine" }],
  }),
  component: WebSettingsPage,
});
