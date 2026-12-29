"use client";
import { Toast as ToastPrimitive } from "@animate-ui/react/primitives/base-ui/toast";

const supportsWebAnimations =
  typeof Element !== "undefined" && typeof Element.prototype.animate === "function";

export function ToastProvider({
  progressBar = supportsWebAnimations,
  timeout = 4000,
  limit = 4,
  ...props
}: ToastPrimitive.Provider.Props & { progressBar?: boolean }) {
  return (
    <ToastPrimitive.Provider limit={limit} progressBar={progressBar} timeout={timeout} {...props} />
  );
}
