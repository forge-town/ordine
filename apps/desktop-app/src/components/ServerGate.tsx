import type { ReactNode } from "react";
import { DesktopLifecycleProvider } from "./DesktopLifecycleProvider";
import { DesktopLaunch } from "./DesktopLaunch";
import { ServerGateContent } from "./ServerGateContent";

export const ServerGate = ({ children }: { children: ReactNode }) => (
  <DesktopLifecycleProvider>
    <DesktopLaunch />
    <ServerGateContent>{children}</ServerGateContent>
  </DesktopLifecycleProvider>
);
