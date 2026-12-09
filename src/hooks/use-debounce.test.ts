import { act, renderHook } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { useDebounce } from "./use-debounce";

afterEach(() => {
  vi.useRealTimers();
});

describe("useDebounce hook", () => {
  it("returns initial value immediately", () => {
    const { result } = renderHook(() => useDebounce("sulsel", 300));
    expect(result.current).toBe("sulsel");
  });

  it("updates value after specified delay", () => {
    vi.useFakeTimers();
    const { result, rerender } = renderHook(
      ({ val, delay }: { val: string; delay: number }) => useDebounce(val, delay),
      { initialProps: { val: "makassar", delay: 300 } }
    );

    rerender({ val: "gowa", delay: 300 });
    expect(result.current).toBe("makassar");

    act(() => {
      vi.advanceTimersByTime(300);
    });

    expect(result.current).toBe("gowa");
  });
});
