// Local media preparation only. Run from final-site with the dev server running.
// No generation credentials or remote services are involved.
const fs = require("node:fs");
const path = require("node:path");
const { chromium } = require(require.resolve("playwright-core", {
  paths: [process.cwd(), path.resolve("../room")],
}));

const leg = Number(process.argv[2]);
const route = require("../frontend/src/lib/commercial-route.json");
if (!route[leg]?.folder) throw Error("Supply a segment number from 1 to 8");
const duration = leg >= 3 ? 4 : route[leg].time - route[leg-1].time;
const directory = route[leg].folder;
const root = path.join("walk.local", directory);
const mp4 = fs.readFileSync(path.join(root, "take.mp4"));
const table = mp4.indexOf("stsz");
const samples = mp4.readUInt32BE(table + 12);
if (table < 0 || Math.abs(samples - duration * 24) > 1)
  throw Error("Unexpected sample count: " + samples + ". Check the video before processing.");

async function inspect() {
  const browser = await chromium.launch({channel: "msedge"});
  try {
    const page = await browser.newPage();
    await page.goto("http://127.0.0.1:8033/walk.local/storyboard/1.png");
    await page.exposeFunction("saveSample", (name, uri) => {
      if (!/^(?:end\.png|start\.png|review\.jpg|[0-9]+\.webp)$/.test(name)) throw Error(name);
      fs.writeFileSync(path.join(root, name), Buffer.from(uri.split(",")[1], "base64"));
    });
    const stats = await page.evaluate(async ({directory, samples, duration}) => {
      const v = document.createElement("video");
      v.muted = true;
      await new Promise((resolve, reject) => {
        v.onloadeddata = resolve;
        v.onerror = () => reject(Error("Local video load failed"));
        v.src = "/walk.local/" + directory + "/take.mp4";
      });
      if (Math.abs(v.duration - samples / 24) > .05) throw Error("Expected constant 24 fps");
      function surface(width, height) {
        const c = document.createElement("canvas");
        c.width = width;
        c.height = height;
        return c.getContext("2d", {willReadFrequently: true});
      }
      const frame = surface(v.videoWidth, v.videoHeight);
      const review = surface(1280, 720);
      const proxy = surface(96, 54);
      let previous;
      const changes = [];
      for (let i = 0; i < samples; i++) {
        await new Promise((resolve, reject) => {
          v.onseeked = resolve;
          v.onerror = () => reject(Error("Failed to decode " + i));
          v.currentTime = (i + .45) * v.duration / samples;
        });
        frame.drawImage(v, 0, 0);
        if (i === 0 || i === samples - 1)
          await window.saveSample(i === 0 ? "start.png" : "end.png", frame.canvas.toDataURL());
        proxy.drawImage(v, 0, 0, 96, 54);
        const pixels = proxy.getImageData(0, 0, 96, 54).data;
        if (previous) changes.push(pixels.reduce((sum, value, k) =>
          sum + Math.abs(value - previous[k]), 0) / pixels.length);
        previous = pixels;
        for (let j = 0; j < 16; j++) {
          if (i === Math.round(j * (samples - 1) / 15))
            review.drawImage(v, (j % 4) * 320, Math.floor(j / 4) * 180, 320, 180);
        }
        await window.saveSample(i + ".webp", frame.canvas.toDataURL("image/webp", .9));
      }
      await window.saveSample("review.jpg", review.canvas.toDataURL("image/jpeg", .93));
      return {samples, duration: v.duration, width: v.videoWidth, height: v.videoHeight,
        duplicates: changes.filter(n => n === 0).length,
        maxChange: Math.max(...changes), largestStep: changes.indexOf(Math.max(...changes)) + 1};
    }, {directory, samples, duration});
    console.log(stats);
    fs.writeFileSync(path.join(root, "measurements.json"), JSON.stringify(stats, null, 2));
  } finally {
    await browser.close();
  }
}
inspect().catch(error => { console.error(error); process.exitCode = 1; });
