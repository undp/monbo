import { isValidElement, type ReactElement, type ReactNode } from "react";

type Match = (element: ReactElement) => boolean;
type Component = (props: unknown) => ReactNode | Promise<ReactNode>;

// Server components are async functions: calling one is safe outside React. Any other
// function component may run hooks, so it is left unrun and only its children are read.
const isAsyncComponent = (type: unknown): type is Component =>
  typeof type === "function" && type.constructor.name === "AsyncFunction";

const childrenOf = async (element: ReactElement): Promise<ReactNode[]> => {
  if (isAsyncComponent(element.type)) {
    return [await element.type(element.props)];
  }
  const { children } = element.props as { children?: ReactNode };
  return [children];
};

const search = async (
  node: ReactNode,
  match: Match,
  trail: ReactElement[]
): Promise<ReactElement[] | null> => {
  if (Array.isArray(node)) {
    for (const item of node) {
      const found = await search(item, match, trail);
      if (found) return found;
    }
    return null;
  }
  if (!isValidElement(node)) return null;
  const element = node as ReactElement;
  if (match(element)) return trail;
  const next = [...trail, element];
  for (const child of await childrenOf(element)) {
    const found = await search(child, match, next);
    if (found) return found;
  }
  return null;
};

/** The elements from the root down to the first element matching `match`
 * (excluded), or null when none does. Async components are called and awaited. */
export const elementsTo = (node: ReactNode, match: Match) => search(node, match, []);

/** The types of `elementsTo`. */
export const pathTo = async (node: ReactNode, match: Match) =>
  (await elementsTo(node, match))?.map((element) => element.type) ?? null;

/** The first element matching `match`, or null. */
export const findElement = async (
  node: ReactNode,
  match: Match
): Promise<ReactElement | null> => {
  let found: ReactElement | null = null;
  await pathTo(node, (element) => {
    if (found || !match(element)) return false;
    found = element;
    return true;
  });
  return found;
};
