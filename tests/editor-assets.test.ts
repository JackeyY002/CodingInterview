import { cpSync, mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import vm from "node:vm";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { prepareEditorAssets } from "../scripts/prepare-editor.mjs";

const source = resolve("node_modules/monaco-editor/min/vs");
const cssFile = "language/css/monaco.contribution.js";
const yamlFile = readdirSync(source).find((name) => /^yaml\.contribution\.[a-f0-9]+\.js$/.test(name))!;
const cssId = "vs/language/css/monaco.contribution";
const yamlId = `vs/${yamlFile.slice(0, -3)}`;
let temporary: string;
let destination: string;

beforeAll(() => {
  temporary = mkdtempSync(join(tmpdir(), "monaco-assets-"));
  destination = join(temporary, "generated-vs");
  prepareEditorAssets({ source, destination });
});
afterAll(() => { rmSync(temporary, { recursive: true, force: true }); });

function probe(root: string, order: string[]) {
  const modules = new Map<string, { deps: string[]; factory: (...args: any[]) => unknown }>();
  const sandbox = vm.createContext({ define: (name: string, deps: string[], factory: (...args: any[]) => unknown) => modules.set(name, { deps, factory }) });
  for (const key of order) {
    const filename = join(root, key === "css" ? cssFile : yamlFile);
    vm.runInContext(readFileSync(filename, "utf8"), sandbox, { filename, timeout: 1000 });
  }
  const registered: string[] = [];
  const api = {
    Emitter: class { fire() {} },
    languages: {
      onLanguage() {}, registerTokensProviderFactory() {}, onLanguageEncountered() {},
      register(language: { id: string }) { registered.push(language.id); },
    } as Record<string, any>,
  };
  const exports: Record<string, any> = {};
  let error: Error | undefined;
  try {
    // Deliberately defer factories until every script has registered, as an async
    // AMD loader can do. No language service, browser, worker or network is used.
    modules.get(cssId)!.factory(() => {}, exports, api);
    modules.get(yamlId)?.factory(() => {}, api);
  } catch (failure) { error = failure as Error; }
  return { modules, sandbox, api, exports, registered, error };
}

function files(root: string, relative = ""): string[] {
  return readdirSync(join(root, relative), { withFileTypes: true }).flatMap((entry) => {
    const path = join(relative, entry.name);
    return entry.isDirectory() ? files(root, path) : [path];
  }).sort();
}

describe("local Monaco AMD contribution scope isolation", () => {
  it("retains the unmodified package as a negative control for the observed helper collision", () => {
    expect(probe(source, ["css"]).error).toBeUndefined();
    const failure = probe(source, ["css", "yaml"]).error;
    expect(failure?.name).toBe("TypeError");
    expect(failure?.message).toBe("Property description must be an object: undefined");
  });

  it.each([["css"], ["yaml", "css"], ["css", "yaml"]])("preserves AMD factories and CSS exports in registration order %j", (...order) => {
    const result = probe(destination, order);
    expect(result.error).toBeUndefined();
    expect(result.modules.get(cssId)?.deps).toEqual(["require", "exports", "../../editor.api.001a2486"]);
    expect(result.exports.cssDefaults).toBe(result.api.languages.css.cssDefaults);
    expect(result.exports.cssDefaults.languageId).toBe("css");
    expect(result.exports.lessDefaults.languageId).toBe("less");
    expect(result.exports.scssDefaults.languageId).toBe("scss");
    expect(result.exports.__esModule).toBe(true);
    if (order.includes("yaml")) {
      expect(result.modules.get(yamlId)?.deps).toEqual(["require", "./editor.api.001a2486"]);
      expect(result.registered).toEqual(expect.arrayContaining(["java", "yaml"]));
    }
    for (const helper of ["h", "m", "r", "p", "o"]) expect(Object.hasOwn(result.sandbox, helper)).toBe(false);
  });

  it("changes only the two confirmed contributions and leaves a working global AMD loader", () => {
    const original = files(source);
    expect(files(destination)).toEqual(original);
    for (const file of original.filter((name) => ![cssFile, yamlFile].includes(name))) {
      expect(readFileSync(join(destination, file)).equals(readFileSync(join(source, file)))).toBe(true);
    }
    const sandbox = vm.createContext({ console, setTimeout, clearTimeout });
    vm.runInContext(readFileSync(join(destination, "loader.js"), "utf8"), sandbox, { timeout: 1000 });
    expect(typeof sandbox.define).toBe("function");
    expect(sandbox.define.amd).toBeDefined();
    expect(typeof sandbox.require).toBe("function");
    vm.runInContext('define("fixture/dependency", [], function () { return 21; }); define("fixture/main", ["./dependency"], function (value) { return value * 2; }); globalThis.resolved = require("fixture/main");', sandbox, { timeout: 1000 });
    expect(sandbox.resolved).toBe(42);
  });

  it("rebuilds identical assets twice from the untouched installed package", () => {
    const before = new Map(files(destination).map((file) => [file, readFileSync(join(destination, file))]));
    prepareEditorAssets({ source, destination });
    for (const [file, bytes] of before) expect(readFileSync(join(destination, file)).equals(bytes)).toBe(true);
    expect(readFileSync(join(source, cssFile), "utf8").startsWith("var ")).toBe(true);
    expect(readFileSync(join(source, yamlFile), "utf8").startsWith("var ")).toBe(true);
  });

  it.each(["missing", "wrong-format"])("rejects a %s target before changing the previous generated assets", (failure) => {
    const input = join(temporary, failure);
    cpSync(source, input, { recursive: true });
    if (failure === "missing") rmSync(join(input, yamlFile));
    else writeFileSync(join(input, cssFile), 'define("wrong/module", [], function () {});');
    const before = readFileSync(join(destination, cssFile));
    expect(() => prepareEditorAssets({ source: input, destination })).toThrow();
    expect(readFileSync(join(destination, cssFile)).equals(before)).toBe(true);
  });
});
