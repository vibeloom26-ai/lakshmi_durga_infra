export type Mp4Samples = {
  codec: string;
  description: Uint8Array;
  samples: { offset: number; size: number; key: boolean }[];
};

// Reads the sample table of the walkthrough's own single-track H.264 files
// (scripts/upscale-walkthrough.py). Not a general MP4 parser.
export function readSamples(buffer: ArrayBuffer): Mp4Samples {
  const view = new DataView(buffer);
  function find(path: string[], from = 0, to = buffer.byteLength): [number, number] {
    for (let at = from; at + 8 <= to;) {
      const size = view.getUint32(at);
      if (size < 8) break;
      const type = String.fromCharCode(...new Uint8Array(buffer, at + 4, 4));
      if (type === path[0]) {
        return path.length === 1 ? [at + 8, at + size] : find(path.slice(1), at + 8, at + size);
      }
      at += size;
    }
    throw Error(`Missing MP4 box ${path[0]}`);
  }
  const [start, end] = find(["moov", "trak", "mdia", "minf", "stbl"]);
  const table = (name: string) => find([name], start, end)[0];

  // stsd: 8 byte header, then the avc1 entry with its 78 fixed bytes.
  const [entry, entryEnd] = find(["avc1"], table("stsd") + 8, end);
  const [avcc, avccEnd] = find(["avcC"], entry + 78, entryEnd);
  const description = new Uint8Array(buffer.slice(avcc, avccEnd));
  const codec =
    "avc1." + [...description.slice(1, 4)].map((b) => b.toString(16).padStart(2, "0")).join("");

  const stsz = table("stsz");
  const fixed = view.getUint32(stsz + 4);
  const count = view.getUint32(stsz + 8);
  const stss = table("stss");
  const keys = new Set<number>();
  for (let i = 0; i < view.getUint32(stss + 4); i++) keys.add(view.getUint32(stss + 8 + i * 4) - 1);
  const stco = table("stco");
  const chunks = view.getUint32(stco + 4);
  const stsc = table("stsc");
  const runs = view.getUint32(stsc + 4);

  const samples: Mp4Samples["samples"] = [];
  for (let chunk = 0, run = 0; chunk < chunks; chunk++) {
    while (run + 1 < runs && view.getUint32(stsc + 8 + (run + 1) * 12) <= chunk + 1) run++;
    let offset = view.getUint32(stco + 8 + chunk * 4);
    const perChunk = view.getUint32(stsc + 8 + run * 12 + 4);
    for (let i = 0; i < perChunk && samples.length < count; i++) {
      const size = fixed || view.getUint32(stsz + 12 + samples.length * 4);
      samples.push({ offset, size, key: keys.has(samples.length) });
      offset += size;
    }
  }
  if (samples.length !== count || !samples[0]?.key) throw Error("Unreadable MP4 sample table");
  return { codec, description, samples };
}

// Where the pictures start: everything before it is the header readSamples needs.
// Undefined until enough of the file has arrived.
export function headerSize(bytes: Uint8Array): number | undefined {
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  for (let at = 0; at + 8 <= bytes.byteLength;) {
    if (view.getUint32(at + 4) === 0x6d646174) return at; // "mdat"
    const size = view.getUint32(at);
    if (size < 8) throw Error("Unreadable MP4");
    at += size;
  }
  return undefined;
}
