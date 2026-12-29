import { useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import { OrdineMark } from "@repo/ui/ordine-mark";
import { useDesktopSession } from "../integrations/sidecar/DesktopSessionContext";
import "./desktop-launch.css";

const assemblyMs = 520;
const releaseMs = 180;

export const DesktopLaunch = () => {
  const { status, credentials } = useDesktopSession();
  const { t } = useTranslation();
  const [startedAt] = useState(() => performance.now());
  const [phase, setPhase] = useState<"opening" | "leaving" | "done">("opening");
  const ready = status.phase === "ready" && credentials !== null;
  const interrupted = status.phase !== "starting" && status.phase !== "ready";

  useEffect(() => {
    if (phase === "done") return;
    const dismiss = () => setPhase("done");
    if (interrupted) {
      dismiss();

      return;
    }
    if (!ready) return;
    const reduced = globalThis.matchMedia("(prefers-reduced-motion: reduce)");
    if (reduced.matches) {
      dismiss();

      return;
    }
    const timer =
      phase === "opening"
        ? globalThis.setTimeout(
            () => setPhase("leaving"),
            Math.max(0, startedAt + assemblyMs - performance.now()),
          )
        : globalThis.setTimeout(dismiss, releaseMs);
    reduced.addEventListener("change", dismiss);
    globalThis.addEventListener("pointerdown", dismiss, true);
    globalThis.addEventListener("keydown", dismiss, true);

    return () => {
      globalThis.clearTimeout(timer);
      reduced.removeEventListener("change", dismiss);
      globalThis.removeEventListener("pointerdown", dismiss, true);
      globalThis.removeEventListener("keydown", dismiss, true);
    };
  }, [interrupted, phase, ready, startedAt]);

  if (interrupted || phase === "done") return null;

  return (
    <div
      aria-hidden="true"
      className="desktop-launch studio-backdrop pointer-events-none fixed inset-0 z-50 grid place-items-center text-foreground"
      data-phase={phase}
      data-slot="desktop-launch"
    >
      <div className="desktop-launch-lockup relative flex flex-col items-center">
        <div className="desktop-launch-symbol relative">
          <OrdineMark className="size-16" />
        </div>
        <span className="desktop-launch-name mt-4 text-xl font-semibold tracking-tight">
          ordine
        </span>
        {!ready && (
          <p className="desktop-launch-status absolute top-full mt-6 w-72 text-center text-xs text-muted-foreground">
            {t("executionUi.startingExecutionService")}
          </p>
        )}
      </div>
    </div>
  );
};
