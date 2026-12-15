import { readdirSync, statSync } from "node:fs";
import { dirname, join, relative } from "node:path";
import { fileURLToPath } from "node:url";

const EXCLUDED = ["utils/report", "test"];

export const SRC = join(dirname(fileURLToPath(import.meta.url)), "..");

const isSource = (file: string) => /\.tsx?$/.test(file) && !/\.test\.tsx?$/.test(file);

const isExcluded = (srcPath: string) =>
  EXCLUDED.some((excluded) => srcPath === excluded || srcPath.startsWith(`${excluded}/`));

export const sourceFiles = (path: string): string[] => {
  if (isExcluded(relative(SRC, path).split("\\").join("/"))) return [];
  if (!statSync(path).isDirectory()) return isSource(path) ? [path] : [];
  return readdirSync(path).flatMap((entry) => sourceFiles(join(path, entry)));
};
