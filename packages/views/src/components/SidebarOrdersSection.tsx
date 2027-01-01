import { useContext } from "react";
import { QueryClientContext } from "@tanstack/react-query";
import { useOptionalPlatform } from "../platform";
import { SidebarOrdersList } from "./SidebarOrdersList";

export interface SidebarOrdersSectionProps {
  onNavigate?: () => void;
}

export const SidebarOrdersSection = ({ onNavigate: handleNavigate }: SidebarOrdersSectionProps) => {
  const platform = useOptionalPlatform();
  const queryClient = useContext(QueryClientContext);

  if (!queryClient || !platform?.apiBaseUrl || typeof platform.request !== "function") {
    return null;
  }

  return <SidebarOrdersList platform={platform} onNavigate={handleNavigate} />;
};
