import { useRouter } from "@tanstack/react-router";
import { ResultAsync } from "neverthrow";
import { AppErrorFallback } from "./AppErrorFallback";

export const RouterNotFoundFallback = () => {
  const router = useRouter();

  const handleGoHome = () => {
    void ResultAsync.fromPromise(router.navigate({ to: "/" }), () => null).then((result) => {
      if (result.isErr() && globalThis.location !== undefined) {
        globalThis.location.assign("/");
      }
    });
  };

  const handleRetry = () => {
    void ResultAsync.fromPromise(router.invalidate(), () => null);
  };

  return (
    <AppErrorFallback
      description="你访问的页面可能已被移除或地址已变更，点击下方按钮即可回到主页。"
      title="页面不存在"
      onGoHome={handleGoHome}
      onRetry={handleRetry}
    />
  );
};
