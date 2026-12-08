"use client";

import { useCallback, useSyncExternalStore } from "react";

const parsedCache = new Map<string, { raw: string | null; value: unknown }>();
const LOCAL_EVENT = "scriptbox-local-storage";

function subscribe(callback: () => void) {
  const onStorage = () => callback();
  window.addEventListener("storage", onStorage);
  window.addEventListener(LOCAL_EVENT, onStorage);
  return () => {
    window.removeEventListener("storage", onStorage);
    window.removeEventListener(LOCAL_EVENT, onStorage);
  };
}

export function useLocalStorageValue<T>(
  key: string,
  fallback: T
): [T, (next: T | ((prev: T) => T)) => void] {
  const getSnapshot = useCallback((): T => {
    try {
      const raw = window.localStorage.getItem(key);
      const cached = parsedCache.get(key);
      if (cached && cached.raw === raw) {
        return cached.value as T;
      }
      const value = raw === null ? fallback : (JSON.parse(raw) as T);
      parsedCache.set(key, { raw, value });
      return value;
    } catch {
      return fallback;
    }
  }, [key, fallback]);

  const getServerSnapshot = useCallback((): T => fallback, [fallback]);

  const value = useSyncExternalStore(subscribe, getSnapshot, getServerSnapshot);

  const setValue = useCallback(
    (next: T | ((prev: T) => T)) => {
      try {
        const current = getSnapshot();
        const resolved =
          typeof next === "function" ? (next as (prev: T) => T)(current) : next;
        const raw = JSON.stringify(resolved);
        window.localStorage.setItem(key, raw);
        parsedCache.set(key, { raw, value: resolved });
        window.dispatchEvent(new Event(LOCAL_EVENT));
      } catch {
        // Ignore storage quota or serialization errors
      }
    },
    [key, getSnapshot]
  );

  return [value, setValue];
}
