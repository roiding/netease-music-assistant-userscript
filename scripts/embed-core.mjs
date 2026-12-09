import { readFileSync, writeFileSync } from "node:fs";
import { execFileSync } from "node:child_process";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const root = dirname(dirname(fileURLToPath(import.meta.url)));
const wasm = join(root, "wasm-core", "target", "wasm32-unknown-unknown", "release", "xeapi_core.wasm");
execFileSync("cargo", ["build", "--release", "--target", "wasm32-unknown-unknown"], {
  cwd: join(root, "wasm-core"), stdio: "inherit", env: { ...process.env, PATH: `${process.env.HOME}/.cargo/bin:${process.env.PATH}` },
});
const base64 = readFileSync(wasm).toString("base64");
const scriptPath = join(root, "互助脚本.user.js");
const source = readFileSync(scriptPath, "utf8");
const pattern = /const XEAPI_CORE_WASM_BASE64 = '[^']*';/;
if (!pattern.test(source)) throw new Error("XEAPI_CORE_WASM_BASE64 marker not found");
writeFileSync(scriptPath, source.replace(pattern, `const XEAPI_CORE_WASM_BASE64 = '${base64}';`));
console.log(`embedded ${base64.length} base64 chars from ${wasm}`);
