// `light` is a smaller version of the same clip, shown when the full one would
// arrive too late, until it has downloaded.
export type VideoSegment = { start: number; count: number; src: string; light?: string };

// Only three short, fully downloaded clips stay resident. Each clip has its own
// seek queue so a reverse seek cannot overwrite a concurrent decode.
export class WalkthroughVideo {
  private clips = new Map<
    number,
    Promise<{ video: HTMLVideoElement; url: string; queue: Promise<unknown> }>
  >();
  private controller = new AbortController();
  constructor(private segments: VideoSegment[]) {}

  private load(index: number) {
    let clip = this.clips.get(index);
    if (clip) return clip;
    clip = (async () => {
      const response = await fetch(this.segments[index]!.src, { signal: this.controller.signal });
      if (!response.ok) throw Error("Walkthrough segment unavailable");
      const blob = await response.blob();
      if (this.controller.signal.aborted) throw Error("Disposed");
      const url = URL.createObjectURL(blob);
      const video = document.createElement("video");
      video.muted = true;
      video.playsInline = true;
      video.preload = "auto";
      try {
        await new Promise<void>((resolve, reject) => {
          video.onloadeddata = () => resolve();
          video.onerror = () => reject(Error("Video decoding unavailable"));
          video.src = url;
          video.load();
        });
        if (this.controller.signal.aborted) throw Error("Disposed");
        return { video, url, queue: Promise.resolve() };
      } catch (error) {
        URL.revokeObjectURL(url);
        throw error;
      }
    })();
    this.clips.set(index, clip);
    return clip;
  }

  async frame(frame: number): Promise<ImageBitmap> {
    const index = this.segments.findIndex((s) => frame >= s.start && frame < s.start + s.count);
    if (index < 0) throw Error("Frame outside timeline");
    const clip = await this.load(index);
    for (const neighbor of [index + 1, index - 1]) {
      if (this.segments[neighbor]) void this.load(neighbor).catch(() => {});
    }
    for (const [key, old] of this.clips) {
      if (Math.abs(key - index) <= 1) continue;
      this.clips.delete(key);
      void old
        .then((c) =>
          c.queue.finally(() => {
            c.video.removeAttribute("src");
            c.video.load();
            URL.revokeObjectURL(c.url);
          }),
        )
        .catch(() => {});
    }
    const decode = clip.queue.then(async () => {
      if (this.controller.signal.aborted) throw Error("Disposed");
      const time = (frame - this.segments[index]!.start + 0.25) / 24;
      await new Promise<void>((resolve, reject) => {
        const timer = setTimeout(() => reject(Error("Frame seek timed out")), 8000);
        clip.video.onseeked = () => {
          clearTimeout(timer);
          resolve();
        };
        clip.video.onerror = () => {
          clearTimeout(timer);
          reject(Error("Frame seek failed"));
        };
        clip.video.currentTime = time;
      });
      return createImageBitmap(clip.video);
    });
    clip.queue = decode.catch(() => {});
    return decode;
  }

  dispose() {
    this.controller.abort();
    for (const clip of this.clips.values()) {
      void clip
        .then((c) =>
          c.queue.finally(() => {
            c.video.removeAttribute("src");
            c.video.load();
            URL.revokeObjectURL(c.url);
          }),
        )
        .catch(() => {});
    }
    this.clips.clear();
  }
}

// The visitor moved on before the frame arrived; ask again if it is still wanted.
export class FrameSkipped extends Error {}

// Decodes on a background thread where WebCodecs exists, otherwise (or after any
// failure there) seeks <video> elements as before.
export class WalkthroughDecoder {
  private worker: Worker | undefined;
  private fallback?: WalkthroughVideo;
  private waiting = new Map<
    number,
    { resolve(image: ImageBitmap): void; reject(error: Error): void }
  >();
  private disposed = false;

  constructor(
    private segments: VideoSegment[],
    onSharpened?: (from: number, to: number) => void,
  ) {
    if (typeof VideoDecoder === "undefined" || typeof Worker === "undefined") return;
    try {
      const worker = new Worker(new URL("./walkthrough-worker.ts", import.meta.url), {
        type: "module",
      });
      worker.onmessage = ({
        data,
      }: MessageEvent<{
        frame: number;
        image?: ImageBitmap;
        error?: string;
        skipped?: boolean;
        sharpened?: [number, number];
      }>) => {
        if (data.sharpened) return onSharpened?.(...data.sharpened);
        const request = this.waiting.get(data.frame);
        this.waiting.delete(data.frame);
        if (data.image && request) request.resolve(data.image);
        else if (data.image) data.image.close();
        else request?.reject(data.skipped ? new FrameSkipped() : Error(data.error));
      };
      worker.onerror = () => this.stop(Error("Walkthrough worker failed"));
      worker.postMessage({
        segments: segments.map((s) => ({
          ...s,
          src: new URL(s.src, location.href).href,
          ...(s.light ? { light: new URL(s.light, location.href).href } : {}),
        })),
      });
      this.worker = worker;
    } catch {
      this.worker = undefined;
    }
  }

  private stop(error: Error) {
    this.worker?.terminate();
    this.worker = undefined;
    const waiting = [...this.waiting.values()];
    this.waiting.clear();
    for (const request of waiting) request.reject(error);
  }

  async frame(frame: number): Promise<ImageBitmap> {
    if (this.worker) {
      try {
        return await new Promise<ImageBitmap>((resolve, reject) => {
          this.waiting.set(frame, { resolve, reject });
          this.worker!.postMessage({ frame });
        });
      } catch (error) {
        if (this.disposed || error instanceof FrameSkipped) throw error;
        this.stop(error as Error);
      }
    }
    if (this.disposed) throw Error("Disposed");
    this.fallback ??= new WalkthroughVideo(this.segments);
    return this.fallback.frame(frame);
  }

  // Where the visitor is heading, so that clip is downloaded first.
  look(frame: number) {
    this.worker?.postMessage({ look: frame });
  }

  // Parallel requests worth making: cheap from the worker, costly as video seeks.
  get slots() {
    return this.worker ? 12 : 3;
  }

  dispose() {
    this.disposed = true;
    this.stop(Error("Disposed"));
    this.fallback?.dispose();
  }
}
