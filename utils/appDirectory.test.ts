/**
 * Expo Router's require.context('./app') bundles every file under app/ as a
 * route module. Test/spec files and Node-only imports crash iOS Metro because
 * the native React runtime has no Node standard library.
 */
import { readdirSync, readFileSync, statSync } from "node:fs";
import { join, relative } from "node:path";

function assert(condition: unknown, label: string): asserts condition {
  if (!condition) throw new Error(label);
}

const TEST_OR_SPEC = /\.(test|spec)\.[^.]+$/i;
const NODE_BUILTIN_IMPORT =
  /(?:from\s+|require\(\s*|import\(\s*)["'](?:node:[^"']+|fs|path|os|child_process|crypto|http|https|net|stream|buffer|util|url|zlib|events|assert|querystring|readline|tty|dgram|dns|cluster|module|vm|worker_threads)["']/;

function walk(dir: string, files: string[], dirs: string[]): void {
  for (const name of readdirSync(dir)) {
    const full = join(dir, name);
    const info = statSync(full);
    if (info.isDirectory()) {
      dirs.push(full);
      walk(full, files, dirs);
      continue;
    }
    files.push(full);
  }
}

const repoRoot = process.cwd();
const appDir = join(repoRoot, "app");
const files: string[] = [];
const dirs: string[] = [];
walk(appDir, files, dirs);

const testOrSpecFiles = files.filter((file) => TEST_OR_SPEC.test(file.split("/").pop() ?? ""));
assert(
  testOrSpecFiles.length === 0,
  `test/spec files must not live under app/: ${testOrSpecFiles
    .map((file) => relative(repoRoot, file))
    .join(", ")}`,
);

const testsDirs = dirs.filter((dir) => (dir.split("/").pop() ?? "") === "__tests__");
assert(
  testsDirs.length === 0,
  `__tests__ directories must not live under app/: ${testsDirs
    .map((dir) => relative(repoRoot, dir))
    .join(", ")}`,
);

const nodeOnlyFiles: string[] = [];
for (const file of files) {
  if (!/\.(ts|tsx|js|jsx|mjs|cjs)$/.test(file)) continue;
  const source = readFileSync(file, "utf8");
  if (NODE_BUILTIN_IMPORT.test(source) || /["']node:[^"']+["']/.test(source)) {
    nodeOnlyFiles.push(relative(repoRoot, file));
  }
}
assert(
  nodeOnlyFiles.length === 0,
  `Node-only imports must not live under app/: ${nodeOnlyFiles.join(", ")}`,
);

console.log("utils/appDirectory.test.ts passed");
