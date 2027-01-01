// Builds the website and publishes it to the live Cloudflare Pages site.
// Run on the computer whose Cloudflare login owns the site:
//   npm run deploy:pages            publishes to the live address
//   npm run deploy:pages -- --test  publishes to a separate test address first
//   npm run deploy:pages -- --build only builds and prepares the folder
// Set VITE_API_BASE_URL to the hosted backend's address once there is one.
import { spawnSync } from "node:child_process";
import { cpSync, mkdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

const PROJECT = process.env.PAGES_PROJECT ?? "lakshmi-durga-infra";
const LIVE_BRANCH = process.env.PAGES_BRANCH ?? "main";
const asked = process.argv.slice(2);

function run(command, options = {}) {
  const { status } = spawnSync(command, { shell: true, stdio: "inherit", ...options });
  if (status !== 0) process.exit(status ?? 1);
}

// An address from a local .env file must never reach visitors, so this always overrides it.
const backend = process.env.VITE_API_BASE_URL ?? "";
if (/localhost|127\.0\.0\.1/.test(backend)) throw Error("VITE_API_BASE_URL points at this computer.");
run("npm run build", { env: { ...process.env, NITRO_PRESET: "cloudflare_pages", VITE_API_BASE_URL: backend } });

// Publish from a folder of its own: the wrangler.jsonc above this one covers the whole
// repository, and Wrangler refuses to choose between it and the one the build wrote.
const built = JSON.parse(readFileSync("dist/_worker.js/wrangler.json", "utf8"));
const folder = join(tmpdir(), "lakshmi-durga-pages");
rmSync(folder, { recursive: true, force: true });
mkdirSync(folder);
cpSync("dist", join(folder, "dist"), { recursive: true });
writeFileSync(join(folder, "wrangler.json"), JSON.stringify({
  name: PROJECT,
  pages_build_output_dir: "dist",
  compatibility_date: built.compatibility_date,
  compatibility_flags: built.compatibility_flags,
}, null, 2));
console.log(`Ready to publish: ${folder}`);

if (!asked.includes("--build")) {
  const branch = asked.includes("--test") ? "test" : LIVE_BRANCH;
  run(`npx --yes wrangler@4 pages deploy --project-name ${PROJECT} --branch ${branch} --commit-dirty=true`, { cwd: folder });
}
