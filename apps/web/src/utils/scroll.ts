/** Scrolls the element into view: smoothly, unless the user asked for reduced motion. */
export const revealElement = (element: Element) => {
  const reduce =
    typeof window.matchMedia === "function" &&
    window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  element.scrollIntoView({ behavior: reduce ? "auto" : "smooth", block: "start" });
};
