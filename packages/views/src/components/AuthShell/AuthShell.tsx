import type { ReactNode } from "react";
import { OrdineMark, OrdineWordmark } from "@repo/ui/ordine-mark";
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
          <OrdineMark className="size-7 shrink-0 text-foreground" />
          <OrdineWordmark className="h-[18px] w-auto text-foreground" />
        </div>
        {children}
      </div>
    </main>
  </ThemeStoreProvider>
);
