import { defineConfig } from "vitest/config";

// Unit tests (see the Testing section of README.md). Components and hooks
// (`*.test.tsx`) run in jsdom, everything else (`*.test.ts`) in node, which starts
// faster. A `*.test.ts` that needs a DOM (or FileReader) says so in its first line:
// `// @vitest-environment jsdom`.
export default defineConfig({
  resolve: {
    // The `@/` alias, read from tsconfig.json like Next does.
    tsconfigPaths: true,
  },
  test: {
    setupFiles: ["src/test/setup.ts"],
    // A timeout is for a test that hangs, not for a slow machine: with the 5 s default,
    // about a hundred tests timed out at least once when several suites ran at a time.
    testTimeout: 20_000,
    // Read by src/config/env.ts when a module is imported: readable URLs in
    // assertions instead of the `__NEXT_PUBLIC_API_URL__` placeholder.
    env: { NEXT_PUBLIC_API_URL: "http://api.test" },
    projects: [
      {
        extends: true,
        test: { name: "dom", environment: "jsdom", include: ["src/**/*.test.tsx"] },
      },
      {
        extends: true,
        test: { name: "node", environment: "node", include: ["src/**/*.test.ts"] },
      },
    ],
  },
});
