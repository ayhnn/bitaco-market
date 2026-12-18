import { useCallback, useEffect, useRef, type MouseEvent, type PointerEvent } from "react";

export function useHorizontalDragScroll(enabled = true) {
  const containerRef = useRef<HTMLDivElement>(null);
  const stateRef = useRef<{
    active: boolean;
    dragged: boolean;
    startX: number;
    startScrollLeft: number;
    suppressClickUntil: number;
  }>({
    active: false,
    dragged: false,
    startX: 0,
    startScrollLeft: 0,
    suppressClickUntil: 0,
  });

  useEffect(() => {
    if (!enabled) return;

    const handleMouseMove = (event: globalThis.MouseEvent) => {
      const state = stateRef.current;
      const el = containerRef.current;
      if (!state.active || !el) return;

      const delta = event.clientX - state.startX;
      if (!state.dragged && Math.abs(delta) > 6) {
        state.dragged = true;
      }
      if (state.dragged) {
        event.preventDefault();
        el.scrollLeft = state.startScrollLeft - delta;
      }
    };

    const handleMouseUp = () => {
      const state = stateRef.current;
      if (!state.active) return;
      state.active = false;
      if (state.dragged) {
        state.suppressClickUntil = Date.now() + 100;
      }
      state.dragged = false;
    };

    window.addEventListener("mousemove", handleMouseMove);
    window.addEventListener("mouseup", handleMouseUp);
    window.addEventListener("blur", handleMouseUp);
    return () => {
      window.removeEventListener("mousemove", handleMouseMove);
      window.removeEventListener("mouseup", handleMouseUp);
      window.removeEventListener("blur", handleMouseUp);
    };
  }, [enabled]);

  const onPointerDown = useCallback(
    (event: PointerEvent<HTMLDivElement>) => {
      if (!enabled) return;
      if (event.pointerType !== "mouse" || event.button !== 0) return;
      if (event.target instanceof Element && event.target.closest("[data-no-drag='true']")) {
        return;
      }
      const el = containerRef.current;
      if (!el) return;

      stateRef.current.active = true;
      stateRef.current.dragged = false;
      stateRef.current.startX = event.clientX;
      stateRef.current.startScrollLeft = el.scrollLeft;
    },
    [enabled],
  );

  const onClickCapture = useCallback((event: MouseEvent<HTMLDivElement>) => {
    if (Date.now() < stateRef.current.suppressClickUntil) {
      event.preventDefault();
      event.stopPropagation();
    }
  }, []);

  return {
    containerRef,
    scrollProps: {
      onPointerDown,
      onClickCapture,
    },
  };
}
