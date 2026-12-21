/**
 * The options of a `t()` that interpolates params sent by the API. The params go only
 * into `replace`, so a name like `lng`, `ns`, `context` or `defaultValue` is a value
 * and never an i18next option; `count` is also an option, to select the plural form.
 * `rename` maps an API name to the placeholder the text uses.
 */
export const apiParamsOptions = (
  params: Record<string, unknown>,
  rename: Record<string, string> = {}
): { replace: Record<string, unknown>; count?: number } => ({
  replace: Object.fromEntries(
    Object.entries(params).map(([key, value]) => [rename[key] ?? key, value])
  ),
  ...("count" in params ? { count: Number(params.count) } : {}),
});
