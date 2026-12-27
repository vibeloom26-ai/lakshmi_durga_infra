// Check the real local review edit. Pass the last reviewed leg as the argument.
const path = require("node:path");
const assert = require("node:assert/strict");
const { chromium } = require(require.resolve("playwright-core", {
  paths: [process.cwd(), path.resolve("../room")],
}));
const leg = Number(process.argv[2]);
assert.ok(Number.isInteger(leg) && leg >= 2 && leg <= 8);
const allClips = require("../frontend/src/lib/commercial-review.json");
const inspection = process.argv.includes("--inspection");
const url = "http://127.0.0.1:8033/?commercial=" + (inspection ? "inspection" : "journey");
const boundary = allClips.findIndex(clip => clip.inspectionOnly);
const clips = inspection || boundary < 0 ? allClips : allClips.slice(0, boundary);
assert.equal(clips.at(-1).chapter, leg);
const last = clips.reduce((sum, clip) => sum + clip.lastFrame, 0);
const stops = [0, 96, 191, 192, 193, 248, 249, 287, 288];
let at = 288;
for (const clip of clips.slice(1)) {
  stops.push(at + 1, at + Math.floor(clip.lastFrame/2), at + clip.lastFrame - 1, at + clip.lastFrame);
  at += clip.lastFrame;
}
const viewports = [[360,800], [390,844], [430,932], [768,1024], [1366,768], [1440,900], [1920,1080]];

async function verify() {
  const browser = await chromium.launch({channel: "msedge"});
  try {
    const page = await browser.newPage();
    page.setDefaultTimeout(12000);
    await page.goto(url);
    await page.waitForSelector(".walk canvas[data-pose]");
    for (const [width,height] of viewports) {
      await page.setViewportSize({width,height});
      await page.waitForTimeout(300);
      const result = await page.evaluate(async ({last,stops,clips}) => {
        const root = document.querySelector(".walk");
        const stage = root.querySelector(".walk-stage");
        const canvas = stage.querySelector("canvas");
        const expected = document.createElement("canvas");
        const ctx = expected.getContext("2d");
        const errors = [];
        let max = 0;
        for (const i of [...stops,...stops.slice(0,-1).reverse()]) {
          const now = performance.now();
          const distance = root.offsetHeight - stage.offsetHeight;
          scrollTo({top: root.getBoundingClientRect().top + scrollY + distance * i / last, behavior: "instant"});
          const ready = () => Math.round(Number(canvas.dataset.pose) * last) === i;
          while (!ready() && performance.now()-now < 2000) await new Promise(requestAnimationFrame);
          max = Math.max(max, performance.now()-now);
          if (!ready()) throw Error("Position mismatch at " + i + " in " + innerWidth);
          const src = new Image();
          let index = i;
          const clip = clips.find(c => {
            if (index <= c.lastFrame) return true;
            index -= c.lastFrame;
            return false;
          });
          src.src = "/walk.local/" + clip.folder + "/" + index + ".webp";
          await src.decode();
          expected.width = src.naturalWidth;
          expected.height = src.naturalHeight;
          ctx.drawImage(src,0,0);
          if (canvas.hidden || canvas.toDataURL("image/jpeg",.6) !== expected.toDataURL("image/jpeg",.6))
            errors.push(["pixels",i]);
          if (Math.abs(stage.getBoundingClientRect().top)>1 || root.nextElementSibling.getBoundingClientRect().top<innerHeight-1)
            errors.push(["pin",i]);
          if (document.documentElement.scrollWidth > innerWidth) errors.push(["overflow",i]);
        }
        return {maxMs: Math.round(max), errors};
      }, {last,stops,clips});
      console.log(width, stops.length*2-1, result);
      assert.deepEqual(result.errors, []);
    }
    await page.emulateMedia({reducedMotion:"reduce"});
    await page.waitForSelector(".walk[data-static=true] img");
    assert.equal(await page.locator(".walk canvas").isVisible(),false);
    console.log("Reduced motion poster passed");
  } finally {
    await browser.close();
  }
}
verify().catch(e=>{console.error(e);process.exitCode=1});
