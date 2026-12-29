import { headerSize, readSamples, type Mp4Samples } from "./mp4-samples";
import type { VideoSegment } from "./walkthrough-video";

// One decoder lives for the whole journey. Opening a <video> per clip while the
// visitor scrolls blocks the page, so clips are only ever swapped in here.
type Clip = Mp4Samples & { bytes: Uint8Array; received: number };
type Group = { frames: Map<number, Promise<ImageBitmap>>; done: Promise<unknown> };

const post = self as unknown as { postMessage(message: unknown, transfer?: Transferable[]): void };
const GROUPS = 2;
const AHEAD = 6;
let segments: VideoSegment[] = [];
const groups = new Map<number, Group>();
let decoder: VideoDecoder | undefined;
let configured = "";
let queue: Promise<unknown> = Promise.resolve();
let outputs = new Map<number, (image: Promise<ImageBitmap>) => void>();
let fail: (error: Error) => void = () => {};
let complete = () => {};

// Clips are used while they are still arriving: a frame can be shown as soon as its
// own bytes are here. Both versions of a clip are kept until the sharp one is whole.
const sharp = new Map<number, Clip>();
const light = new Map<number, Clip>();
const waiting = new Map<number, number>();
const errors = new Map<number, number>();
let wake: (() => void)[] = [];
function announce() {
  const calls = wake;
  wake = [];
  for (const call of calls) call();
}

const segmentOf = (frame: number) =>
  segments.findIndex((s) => frame >= s.start && frame < s.start + s.count);
const whole = (clip?: Clip) => Boolean(clip && clip.received >= clip.bytes.length);
const usable = (index: number) => whole(sharp.get(index)) || whole(light.get(index));

// The run of samples, starting at a key frame, that a frame is decoded with.
function run(clip: Clip, local: number): [number, number] {
  let first = local;
  while (!clip.samples[first]!.key) first--;
  let end = first + 1;
  while (end < clip.samples.length && !clip.samples[end]!.key) end++;
  return [first, end];
}
function bytesFor(clip: Clip, local: number) {
  const { offset, size } = clip.samples[run(clip, local)[1] - 1]!;
  return offset + size;
}
function pick(index: number, local: number) {
  return [sharp.get(index), light.get(index)].find((c) => c && c.received >= bytesFor(c, local));
}

// How fast clips arrive (bytes/ms), where the visitor is and how fast they move (frames/ms).
let rate = 0;
let sharpBytes = 2_400_000;
let focus = 0;
let here = 0;
let heading = 1;
let sample = { frame: 0, at: 0 };
let moving = { pace: 0, at: 0 };
function track(frame: number) {
  const now = performance.now();
  const elapsed = now - sample.at;
  if (elapsed < 250) return;
  moving = { pace: elapsed > 1000 ? 0 : Math.abs(frame - sample.frame) / elapsed, at: now };
  sample = { frame, at: now };
}
const pace = () => (performance.now() - moving.at > 500 ? 0 : moving.pace);

const LIGHT = 0.17; // size of a light clip against the sharp one
const BRISK = 0.045; // frames/ms of an ordinary scroll, assumed while the visitor rests
const patience = () => (sharp.size + light.size > 1 ? 400 : 1200);
const size = (index: number) => sharp.get(index)?.bytes.length ?? sharpBytes;
const local = () => focus - segments[here]!.start;
const need = () => {
  const clip = sharp.get(here);
  return clip ? bytesFor(clip, local()) : (sharpBytes * (local() + 12)) / segments[here]!.count;
};

/** Frames until the visitor enters a clip lying in their direction, else undefined. */
function distance(index: number) {
  const { start, count } = segments[index]!;
  if (index === here) return 0;
  if ((index - here) * heading < 0) return undefined;
  return heading > 0 ? start - focus : focus - (start + count);
}

// Whether the sharp clip would come too late, so the light one should be fetched first.
function late(index: number) {
  if (!segments[index]!.light || !rate) return false;
  const time = size(index) / rate;
  if (index === here && need() / rate > patience()) return true;
  const away = distance(index);
  if (!pace() || away === undefined) return index !== here && time > segments[index]!.count / BRISK;
  return time > (index === here ? left() : Math.max(0, away)) / pace();
}
function left() {
  const { start, count } = segments[here]!;
  return heading > 0 ? start + count - focus : focus - start;
}

// What to fetch next: the clip in view, then those ahead, then sharp versions.
const near = () => {
  const ahead = Array.from({ length: AHEAD }, (_, i) => here + heading * (i + 1));
  return [here, ...ahead, here - heading, ...waiting.keys()].filter((i) => segments[i]);
};
function choose(): { index: number; small: boolean } | undefined {
  if (!usable(here)) return { index: here, small: late(here) };
  if (!pace() && !whole(sharp.get(here))) return { index: here, small: false };
  const missing = near().find((i) => !usable(i));
  if (missing !== undefined) return { index: missing, small: late(missing) };
  const next = near().find((i) => !whole(sharp.get(i)));
  return next === undefined ? undefined : { index: next, small: false };
}

type Job = { index: number; small: boolean; written: number; stop: AbortController };
let job: Job | undefined;

// Drop a download that is no longer the most useful one.
function review() {
  if (!job || !rate) return;
  const { index, small, written, stop } = job;
  const remaining = (size(index) * (small ? LIGHT : 1) - written) / rate;
  if (!pick(here, local())) {
    if (index !== here) {
      if (remaining > 150) stop.abort();
    } else if (!small && segments[index]!.light) {
      const short = need() - written;
      if (short / rate > patience() && need() * LIGHT < short * 0.7) stop.abort();
    }
    return;
  }
  const away = distance(index);
  if (small || !pace() || away === undefined || !segments[index]!.light) return;
  if (usable(index) && !near().some((i) => !usable(i))) return;
  const frames = index === here ? left() : away + segments[index]!.count;
  if (remaining > frames / pace() && size(index) * LIGHT < (size(index) - written) * 0.7)
    stop.abort();
}

async function download(current: Job) {
  const { index, small, stop } = current;
  const { src, light: lighter } = segments[index]!;
  const store = small ? light : sharp;
  const response = await fetch(small ? lighter! : src, { signal: stop.signal });
  if (!response.ok || !response.body) throw Error("Walkthrough segment unavailable");
  const reader = response.body.getReader();
  const started = performance.now();
  let clip = store.get(index);
  let head = new Uint8Array(0);
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    if (clip) {
      clip.bytes.set(value.subarray(0, clip.bytes.length - current.written), current.written);
    } else {
      const joined = new Uint8Array(head.length + value.length);
      joined.set(head);
      joined.set(value, head.length);
      head = joined;
      if (headerSize(head) !== undefined) {
        const info = readSamples(head.buffer);
        const end = Math.max(...info.samples.map((s) => s.offset + s.size));
        clip = { ...info, bytes: new Uint8Array(end), received: 0 };
        clip.bytes.set(head.subarray(0, end));
        store.set(index, clip);
        if (!small) sharpBytes = end;
      }
    }
    current.written += value.length;
    // A repeated download fills the same bytes again; what was there stays usable.
    if (clip) clip.received = Math.max(clip.received, Math.min(current.written, clip.bytes.length));
    const elapsed = performance.now() - started;
    if (elapsed > 120) rate = current.written / elapsed;
    announce();
    review();
  }
  if (!whole(clip)) throw Error("Walkthrough segment incomplete");
  rate = current.written / Math.max(1, performance.now() - started);
  if (small || !light.has(index)) return;
  // The sharp clip replaces the light one: have the page redraw it.
  light.delete(index);
  const { start, count } = segments[index]!;
  for (const [id, group] of groups) {
    if (id < start || id >= start + count) continue;
    groups.delete(id);
    release(group);
  }
  post.postMessage({ sharpened: [start, start + count] });
}

// One download at a time, to leave the line free for the clip in view.
async function fill() {
  if (job) return;
  for (let next = choose(); next; next = choose()) {
    job = { ...next, written: 0, stop: new AbortController() };
    try {
      await download(job);
      errors.delete(next.index);
    } catch {
      if (!job.stop.signal.aborted) {
        const count = (errors.get(next.index) ?? 0) + 1;
        errors.set(next.index, count);
        announce();
        if (count >= 3) break; // tried again when the visitor moves on
        await new Promise((resolve) => setTimeout(resolve, 600 * count));
      }
    }
  }
  job = undefined;
}

// Resolves once the bytes for a frame are here.
async function clipFor(index: number, frame: number) {
  const at = frame - segments[index]!.start;
  if (!waiting.has(index) && (errors.get(index) ?? 0) >= 3) errors.delete(index);
  waiting.set(index, (waiting.get(index) ?? 0) + 1);
  try {
    for (;;) {
      const clip = pick(index, at);
      if (clip) return clip;
      if ((errors.get(index) ?? 0) >= 3) {
        errors.delete(index);
        throw Error("Walkthrough segment unavailable");
      }
      const news = new Promise<void>((resolve) => wake.push(resolve));
      void fill();
      await news;
      // The visitor has gone elsewhere; the page asks again if it still wants this.
      const last = segments.at(-1)!;
      if (Math.abs(frame - focus) > 60 && frame !== last.start + last.count - 1) return;
    }
  } finally {
    const others = waiting.get(index)! - 1;
    if (others) waiting.set(index, others);
    else waiting.delete(index);
  }
}

function look(frame: number) {
  const index = segmentOf(frame);
  if (index < 0) return;
  if (frame !== focus) heading = Math.sign(frame - focus);
  focus = frame;
  here = index;
  track(frame);
  review();
  void fill();
}

function release(group: Group) {
  for (const image of group.frames.values())
    void image.then(
      (i) => i.close(),
      () => {},
    );
}

function decodeGroup(index: number, clip: Clip, first: number, end: number): Group {
  const frames = new Map<number, Promise<ImageBitmap>>();
  const resolvers = new Map<number, (image: Promise<ImageBitmap>) => void>();
  const rejects: ((error: Error) => void)[] = [];
  for (let i = first; i < end; i++) {
    const image = new Promise<ImageBitmap>((resolve, reject) => {
      resolvers.set(i, resolve);
      rejects.push(reject);
    });
    image.catch(() => {});
    frames.set(segments[index]!.start + i, image);
  }
  const done = queue.then(async () => {
    outputs = resolvers;
    fail = (error) => rejects.forEach((reject) => reject(error));
    try {
      if (!decoder || decoder.state === "closed") {
        configured = "";
        decoder = new VideoDecoder({
          output(frame) {
            const resolve = outputs.get(frame.timestamp);
            if (!resolve) return frame.close();
            outputs.delete(frame.timestamp);
            resolve(createImageBitmap(frame).finally(() => frame.close()));
            if (!outputs.size) complete();
          },
          error: (error) => {
            fail(error);
            complete();
          },
        });
      }
      const settings = `${clip.codec} ${clip.description}`;
      if (configured !== settings) {
        decoder.configure({
          codec: clip.codec,
          description: clip.description,
          optimizeForLatency: true,
        });
        configured = settings;
      }
      const finished = new Promise<void>((resolve) => (complete = resolve));
      for (let i = first; i < end; i++) {
        const { offset, size, key } = clip.samples[i]!;
        decoder.decode(
          new EncodedVideoChunk({
            type: key ? "key" : "delta",
            timestamp: i,
            data: clip.bytes.subarray(offset, offset + size),
          }),
        );
      }
      // Flushing stalls hardware decoders for ~60 ms, so only do it for decoders
      // that hold frames back. The clips have no B-frames and need no reordering.
      const timer = setTimeout(() => {
        if (decoder?.state === "configured") decoder.flush().then(complete, complete);
        else complete();
      }, 500);
      await finished;
      clearTimeout(timer);
      fail(Error("Frame missing from decoder output"));
    } catch (error) {
      fail(error as Error);
    }
  });
  queue = done;
  return { frames, done };
}

async function frame(frame: number) {
  const index = segmentOf(frame);
  if (index < 0) throw Error("Frame outside timeline");
  const clip = await clipFor(index, frame);
  if (!clip) return;
  const [first, end] = run(clip, frame - segments[index]!.start);
  const id = segments[index]!.start + first;
  let group = groups.get(id);
  // A bitmap is handed over once; decode again if the page has since dropped it.
  if (!group?.frames.has(frame)) {
    if (group) release(group);
    group = decodeGroup(index, clip, first, end);
  }
  groups.delete(id);
  groups.set(id, group);
  for (const [key, old] of groups) {
    if (groups.size <= GROUPS) break;
    groups.delete(key);
    release(old);
  }
  const image = group.frames.get(frame)!;
  group.frames.delete(frame);
  return image;
}

self.onmessage = async ({
  data,
}: MessageEvent<{ segments?: VideoSegment[]; frame?: number; look?: number }>) => {
  if (data.segments) {
    segments = data.segments;
    return;
  }
  if (data.look !== undefined) return look(data.look);
  try {
    const image = await frame(data.frame!);
    if (image) post.postMessage({ frame: data.frame, image }, [image]);
    else post.postMessage({ frame: data.frame, skipped: true });
  } catch (error) {
    post.postMessage({ frame: data.frame, error: String(error) });
  }
};
