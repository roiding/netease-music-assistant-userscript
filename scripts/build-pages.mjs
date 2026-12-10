import { copyFileSync, mkdirSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const root = dirname(dirname(fileURLToPath(import.meta.url)));
const out = join(root, "pages-dist");
mkdirSync(join(out, "userscript"), { recursive: true });
copyFileSync(join(root, "dist", "互助脚本.user.js"), join(out, "userscript", "latest.user.js"));
writeFileSync(join(out, "_headers"), [
  "/userscript/latest.user.js",
  "  Content-Type: application/javascript; charset=utf-8",
  "  Cache-Control: public, max-age=300",
  "",
].join("\n"));
console.log("pages build ready");
