import { useEffect } from "react";
import { RouterProvider } from "@tanstack/react-router";
import { desktopRouter } from "../integrations/router";
import { preloadNavigation } from "../integrations/preloadNavigation";

export const DesktopWorkspaceContent = () => {
  useEffect(() => preloadNavigation(desktopRouter), []);

  return <RouterProvider router={desktopRouter} />;
};
