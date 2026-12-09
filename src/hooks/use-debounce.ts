import { useEffect, useState } from "react";

/**
 * Hook untuk menunda pembaruan nilai hingga periode delay berakhir.
 * Berguna untuk pencarian input publik agar tidak membanjiri request ke server.
 */
export function useDebounce<T>(value: T, delay = 350): T {
  const [debouncedValue, setDebouncedValue] = useState<T>(value);

  useEffect(() => {
    const handler = setTimeout(() => {
      setDebouncedValue(value);
    }, delay);

    return () => {
      clearTimeout(handler);
    };
  }, [value, delay]);

  return debouncedValue;
}
