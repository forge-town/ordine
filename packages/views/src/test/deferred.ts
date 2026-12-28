import { vi } from "vitest";

export const deferred = <T>() => {
  const resolve = vi.fn<(value: T) => void>();
  const promise = new Promise<T>((complete) => {
    resolve.mockImplementation(complete);
  });

  return { promise, resolve };
};
