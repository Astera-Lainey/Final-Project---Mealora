import { useEffect, useState } from "react";

// Works like useState, but the value is loaded from and saved to localStorage.
// T below is generic type parameter, which allows the hook to work with any type of value.
// T can be the profile page for example
export function useLocalStorageState<T>(key: string, initialValue: T) {
  const [value, setValue] = useState<T>(() => {
    try {
      const stored = localStorage.getItem(key);
      return stored === null ? initialValue : (JSON.parse(stored) as T);
    } catch {
      return initialValue;
    }
  });
  useEffect(() => localStorage.setItem(key, JSON.stringify(value)), [key, value]);
  return [value, setValue] as const;
}
