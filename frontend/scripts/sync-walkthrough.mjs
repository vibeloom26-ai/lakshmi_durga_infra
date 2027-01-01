import { readdir, stat, copyFile, mkdir } from "node:fs/promises";
import { extname, join, resolve } from "node:path";

const frontendRoot = resolve(import.meta.dirname, "..");
const repositoryRoot = resolve(frontendRoot, "..");
const sourceDirectory = join(repositoryRoot, "assets");
const destinationDirectory = join(frontendRoot, "public", "assets");
const destination = join(destinationDirectory, "walkthrough-web.mp4");

await mkdir(destinationDirectory, { recursive: true });

let source;
try {
  const entries = await readdir(sourceDirectory, { withFileTypes: true });
  const videos = [];
  for (const entry of entries) {
    if (!entry.isFile() || ![".mp4", ".m4v", ".mov", ".webm"].includes(extname(entry.name).toLowerCase())) continue;
    const file = join(sourceDirectory, entry.name);
    videos.push({ file, modified: (await stat(file)).mtimeMs });
  }
  videos.sort((a, b) => b.modified - a.modified);
  source = videos[0]?.file;
} catch {
  source = undefined;
}

if (source) {
  await copyFile(source, destination);
  console.log(`Synced walkthrough media: ${source} -> ${destination}`);
} else {
  console.log("No MP4/M4V/MOV/WebM source found in assets/.");
}
