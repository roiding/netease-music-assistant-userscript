import { existsSync, mkdirSync, readFileSync, writeFileSync, statSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import vm from "node:vm";
import { minify } from "terser";
import JavaScriptObfuscator from "javascript-obfuscator";

const root = dirname(fileURLToPath(import.meta.url));
const sourcePath = join(root, "互助脚本.user.js");
const outputDir = join(root, "dist");
const outputPath = join(outputDir, "互助脚本.user.js");
const checkOnly = process.argv.includes("--check");

const source = readFileSync(sourcePath, "utf8");
const headerMatch = source.match(/^\/\/ ==UserScript==[\s\S]*?\/\/ ==\/UserScript==\n/);
if (!headerMatch) {
  throw new Error("userscript metadata block not found");
}
const header = headerMatch[0];
let body = source.slice(header.length);
const coreMatch = body.match(/^    const XEAPI_CORE_WASM_BASE64 = '[^']*';\n/m);
if (!coreMatch) throw new Error("XEAPI core constant not found");
body = body.replace(coreMatch[0], "");
const coreLine = coreMatch[0];
const version = source.match(/\/\/ @version\s+([^\s]+)/)?.[1] || "";

const minified = await minify(body, {
  compress: { passes: 2, drop_console: false },
  mangle: { toplevel: false },
  format: { comments: false },
});
if (!minified.code) {
  throw new Error("terser produced no output");
}

const obfuscated = JavaScriptObfuscator.obfuscate(minified.code, {
  compact: true,
  target: "browser",
  identifierNamesGenerator: "hexadecimal",
  stringArray: true,
  stringArrayThreshold: 0.85,
  stringArrayEncoding: ["base64", "rc4"],
  stringArrayRotate: true,
  stringArrayShuffle: true,
  splitStrings: false,
  controlFlowFlattening: true,
  controlFlowFlatteningThreshold: 0.25,
  deadCodeInjection: true,
  deadCodeInjectionThreshold: 0.15,
  selfDefending: false,
  debugProtection: false,
  disableConsoleOutput: false,
  simplify: true,
}).getObfuscatedCode();

const output = `${header}${coreLine}${obfuscated}\n`;
new vm.Script(output, { filename: outputPath });

if (checkOnly) {
  console.log(`userscript build check ok (${Buffer.byteLength(output)} bytes, version ${version})`);
  process.exit(0);
}

if (!existsSync(outputDir)) mkdirSync(outputDir, { recursive: true });
writeFileSync(outputPath, output);
const before = statSync(sourcePath).size;
const after = statSync(outputPath).size;
console.log(`built ${outputPath}`);
console.log(`version ${version}: ${before} -> ${after} bytes (${Math.round(after / before * 100)}%)`);
