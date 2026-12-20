import { Result } from "neverthrow";

// Both the browser getter and the operations can throw in restricted contexts.
const createBrowserStorage = (kind: "localStorage" | "sessionStorage") => {
  const read = Result.fromThrowable((key: string) => globalThis[kind].getItem(key));
  const write = Result.fromThrowable((key: string, value: string) =>
    globalThis[kind].setItem(key, value),
  );
  const remove = Result.fromThrowable((key: string) => globalThis[kind].removeItem(key));

  return {
    getItem: (key: string) => read(key).unwrapOr(null),
    setItem: (key: string, value: string) => write(key, value).isOk(),
    removeItem: (key: string) => remove(key).isOk(),
  };
};

export const browserStorage = createBrowserStorage("localStorage");
export const sessionStore = createBrowserStorage("sessionStorage");
