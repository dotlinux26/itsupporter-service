import { useCallback, useEffect, useRef, useState } from 'react';
import type { MouseEvent, PointerEvent } from 'react';

export function useHorizontalDragScroll<T extends HTMLElement>(options: { preventPageScrollAtEdges?: boolean } = {}) {
  const scrollRef = useRef<T | null>(null);
  const [scrollElement, setScrollElement] = useState<T | null>(null);
  const setScrollRef = useCallback((element: T | null) => {
    scrollRef.current = element;
    setScrollElement(element);
  }, []);
  const preventPageScrollAtEdges = options.preventPageScrollAtEdges ?? false;
  const pointerDragRef = useRef<{
    pointerId: number;
    startX: number;
    startScrollLeft: number;
    moved: boolean;
  } | null>(null);
  const suppressClickRef = useRef(false);
  const [isDragging, setIsDragging] = useState(false);

  const onPointerDown = (event: PointerEvent<T>) => {
    if (event.pointerType !== 'mouse' || event.button !== 0) return;
    pointerDragRef.current = {
      pointerId: event.pointerId,
      startX: event.clientX,
      startScrollLeft: event.currentTarget.scrollLeft,
      moved: false,
    };
  };

  const onPointerMove = (event: PointerEvent<T>) => {
    const drag = pointerDragRef.current;
    if (!drag || drag.pointerId !== event.pointerId) return;

    const distance = event.clientX - drag.startX;
    if (Math.abs(distance) > 4) {
      if (!drag.moved) setIsDragging(true);
      drag.moved = true;
      event.currentTarget.scrollLeft = drag.startScrollLeft - distance;
    }
  };

  const finishPointerDrag = (event: PointerEvent<T>) => {
    const drag = pointerDragRef.current;
    if (!drag || drag.pointerId !== event.pointerId) return;

    setIsDragging(false);
    if (drag.moved) {
      suppressClickRef.current = true;
      window.setTimeout(() => {
        suppressClickRef.current = false;
      }, 0);
    }
    pointerDragRef.current = null;
  };

  const onClickCapture = (event: MouseEvent<T>) => {
    if (!suppressClickRef.current) return;
    event.preventDefault();
    event.stopPropagation();
    suppressClickRef.current = false;
  };

  useEffect(() => {
    const element = scrollElement;
    if (!element) return;

    const handleWheel = (event: WheelEvent) => {
      const maxScrollLeft = element.scrollWidth - element.clientWidth;
      if (maxScrollLeft <= 0) return;

      const currentScrollLeft = element.scrollLeft;
      const delta = Math.abs(event.deltaX) > Math.abs(event.deltaY) ? event.deltaX : event.deltaY;
      const nextScrollLeft = Math.min(maxScrollLeft, Math.max(0, currentScrollLeft + delta));
      const didScroll = nextScrollLeft !== currentScrollLeft;
      if (didScroll) element.scrollLeft = nextScrollLeft;
      if (didScroll || preventPageScrollAtEdges) event.preventDefault();
    };

    element.addEventListener('wheel', handleWheel, { passive: false });
    return () => element.removeEventListener('wheel', handleWheel);
  }, [preventPageScrollAtEdges, scrollElement]);

  return {
    scrollRef,
    setScrollRef,
    isDragging,
    onPointerDown,
    onPointerMove,
    onPointerUp: finishPointerDrag,
    onPointerLeave: finishPointerDrag,
    onPointerCancel: finishPointerDrag,
    onClickCapture,
  };
}
