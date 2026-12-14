import { useLayoutEffect, useRef, useState } from "react";

/** Whether an element's text is cut by its line clamp, re-measured on resize. */
export const useIsClamped = <T extends HTMLElement>(text: string) => {
  const ref = useRef<T>(null);
  const [clamped, setClamped] = useState(false);
  useLayoutEffect(() => {
    const element = ref.current;
    if (!element) return;
    const measure = () => setClamped(element.scrollHeight > element.clientHeight + 1);
    measure();
    if (typeof ResizeObserver === "undefined") return;
    const observer = new ResizeObserver(measure);
    observer.observe(element);
    return () => observer.disconnect();
  }, [text]);
  return { ref, clamped };
};
