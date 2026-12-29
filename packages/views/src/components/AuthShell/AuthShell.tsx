import type { ReactNode } from "react";
import { OrdineMark } from "@repo/ui/ordine-mark";
import { ThemeApplier, ThemeStoreProvider } from "../../store/themeStore";

export type AuthShellProps = {
  children: ReactNode;
};

export const AuthShell = ({ children }: AuthShellProps) => (
  <ThemeStoreProvider>
    <ThemeApplier />
    <main className="relative flex min-h-svh items-center justify-center overflow-hidden bg-background px-4 py-10 sm:px-6">
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-0 top-0 h-[420px] bg-[radial-gradient(ellipse_60%_70%_at_50%_0%,color-mix(in_oklab,var(--foreground)_4%,transparent),transparent_72%)]"
      />
      <div className="relative w-full max-w-[368px]">
        <div className="mb-7 flex items-center justify-center gap-2.5">
          <OrdineMark className="size-6 shrink-0 text-foreground" />
          <span className="text-[18px] font-semibold leading-none tracking-[-0.03em] text-foreground">
            ordine
          </span>
        </div>
        {children}
      </div>
    </main>
  </ThemeStoreProvider>
);
