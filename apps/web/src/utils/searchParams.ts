/**
 * Sets (or, for `null` or `""`, deletes) one search param in the address bar without
 * navigating: no server round-trip and no scroll. Next syncs `useSearchParams` with it.
 */
export const replaceSearchParam = (
  pathname: string,
  current: URLSearchParams,
  key: string,
  value: string | null
) => {
  const params = new URLSearchParams(current);
  if (value) {
    params.set(key, value);
  } else {
    params.delete(key);
  }
  const query = params.toString();
  window.history.replaceState(null, "", query ? `${pathname}?${query}` : pathname);
};
