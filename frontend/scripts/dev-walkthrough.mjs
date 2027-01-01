import { spawn } from "node:child_process";
import { watch } from "node:fs";
import { resolve } from "node:path";

const frontendRoot = resolve(import.meta.dirname, "..");
const repositoryRoot = resolve(frontendRoot, "..");
const nodeCommand = process.execPath;
const syncScript = resolve(frontendRoot, "scripts", "sync-walkthrough.mjs");
const viteScript = resolve(frontendRoot, "node_modules", "vite", "bin", "vite.js");

const runSync = () => {
  const sync = spawn(nodeCommand, [syncScript], {
    cwd: frontendRoot,
    stdio: "inherit",
  });
  return sync;
};

runSync().once("exit", () => {
  const vite = spawn(nodeCommand, [viteScript, "dev"], {
    cwd: frontendRoot,
    stdio: "inherit",
  });

  let timer;
  const watcher = watch(resolve(repositoryRoot, "assets"), () => {
    clearTimeout(timer);
    timer = setTimeout(() => runSync(), 150);
  });

  const stop = () => {
    clearTimeout(timer);
    watcher.close();
    vite.kill();
  };
  process.once("SIGINT", stop);
  process.once("SIGTERM", stop);
});
