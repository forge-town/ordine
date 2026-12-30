import { useRouter, type ErrorComponentProps } from "@tanstack/react-router";
import { ResultAsync } from "neverthrow";
import { AppErrorFallback } from "./AppErrorFallback";

export const RouterErrorFallback = ({ error, reset }: ErrorComponentProps) => {
  const router = useRouter();

  const handleGoHome = () => {
    reset();
    void ResultAsync.fromPromise(router.navigate({ to: "/" }), () => null).then((result) => {
      if (result.isErr() && globalThis.location !== undefined) {
        globalThis.location.assign("/");
      }
    });
  };

  const handleRetry = () => {
    reset();
    void ResultAsync.fromPromise(router.invalidate(), () => null);
  };

  return <AppErrorFallback error={error} onGoHome={handleGoHome} onRetry={handleRetry} />;
};
