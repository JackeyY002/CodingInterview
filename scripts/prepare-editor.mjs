import { cpSync, existsSync, mkdirSync, rmSync } from "node:fs";
import { resolve } from "node:path";
const source = resolve("node_modules/monaco-editor/min/vs");
if (!existsSync(source))
  throw new Error("Monaco assets are missing; reinstall dependencies.");
mkdirSync(resolve("public/monaco"), { recursive: true });
rmSync(resolve("public/monaco/vs"), { recursive: true, force: true });
cpSync(source, resolve("public/monaco/vs"), { recursive: true });
console.log("Monaco editor assets prepared locally.");
