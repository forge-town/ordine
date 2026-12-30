import { AlertTriangle, Home, RotateCcw } from "lucide-react";
import { Button } from "@repo/ui/button";

export interface AppErrorFallbackProps {
  title?: string;
  description?: string;
  error?: unknown;
  onGoHome?: () => void;
  onRetry?: () => void;
}

const extractErrorMessage = (error: unknown): string | null => {
  if (!error) return null;
  if (error instanceof Error) return error.message || error.name;
  if (typeof error === "string") return error;

  return null;
};

export const AppErrorFallback = ({
  title = "页面出现异常",
  description = "当前页面渲染遇到了意外错误，你可以先返回主页继续使用，或重试当前操作。",
  error,
  onGoHome,
  onRetry,
}: AppErrorFallbackProps) => {
  const errorMessage = extractErrorMessage(error);

  const handleGoHome = () => {
    if (onGoHome) {
      onGoHome();

      return;
    }
    if (globalThis.location !== undefined) {
      globalThis.location.assign("/");
    }
  };

  const handleRetry = () => {
    if (onRetry) {
      onRetry();

      return;
    }
    if (globalThis.location !== undefined) {
      globalThis.location.reload();
    }
  };

  return (
    <div
      className="flex h-full min-h-[320px] w-full flex-col items-center justify-center bg-background px-6 py-12 text-foreground"
      data-testid="app-error-fallback"
      role="alert"
    >
      <div className="w-full max-w-md rounded-2xl border border-border/80 bg-card p-6 text-center shadow-soft">
        <div className="mx-auto grid size-11 place-items-center rounded-xl bg-destructive/10 text-destructive ring-1 ring-destructive/20">
          <AlertTriangle className="size-5" />
        </div>
        <h1 className="mt-4 text-base font-semibold tracking-tight text-foreground">{title}</h1>
        <p className="mt-1.5 text-xs leading-relaxed text-muted-foreground">{description}</p>

        {errorMessage ? (
          <div
            className="mt-4 max-h-28 overflow-auto rounded-lg border border-border/70 bg-surface-2/60 px-3 py-2 text-left font-mono text-[11px] leading-relaxed text-muted-foreground break-words"
            data-testid="app-error-message"
          >
            {errorMessage}
          </div>
        ) : null}

        <div className="mt-5 flex items-center justify-center gap-2.5">
          <Button
            className="gap-1.5"
            data-testid="error-boundary-home"
            size="sm"
            type="button"
            onClick={handleGoHome}
          >
            <Home className="size-3.5" />
            返回主页
          </Button>
          <Button
            className="gap-1.5"
            data-testid="error-boundary-retry"
            size="sm"
            type="button"
            variant="outline"
            onClick={handleRetry}
          >
            <RotateCcw className="size-3.5" />
            重试
          </Button>
        </div>
      </div>
    </div>
  );
};
