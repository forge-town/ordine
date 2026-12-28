import { useEffect, useRef, useState } from "react";
import { ResultAsync } from "neverthrow";
import { usePlatform } from "../platform";

type CopyState = "idle" | "copied" | "failed";

export const useCopyText = (text: string) => {
  const { copyText } = usePlatform();
  const [copyState, setCopyState] = useState<CopyState>("idle");
  const request = useRef(0);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  useEffect(() => {
    setCopyState("idle");

    return () => {
      request.current += 1;
      if (timer.current !== null) clearTimeout(timer.current);
    };
  }, [text]);

  const handleCopy = async () => {
    const current = ++request.current;
    if (timer.current !== null) clearTimeout(timer.current);
    const result = await ResultAsync.fromPromise(copyText(text), () => "clipboard-copy-failed");
    if (request.current !== current) return;
    setCopyState(result.isOk() ? "copied" : "failed");
    timer.current = setTimeout(() => setCopyState("idle"), 1500);
  };

  return { copyState, handleCopy };
};
