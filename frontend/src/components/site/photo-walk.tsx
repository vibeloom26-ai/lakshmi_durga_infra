import { gsap } from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { useEffect, useRef, useState, type RefObject } from "react";
import { walkView, type WalkRoute } from "@/lib/walk-route";

gsap.registerPlugin(ScrollTrigger);

const VERTEX = `#version 300 es
in vec2 corner;
out vec2 screen;
void main() {
  screen = vec2(corner.x, -corner.y) * .5 + .5;
  gl_Position = vec4(corner, 0., 1.);
}`;

/*
 * Neighbouring pictures show the same place from a few steps apart. The camera's
 * window travels to where the next picture sits in this one, with both lined up,
 * and hands over halfway. Each detail also slides from its place in one picture to its
 * place in the other, so the two agree at every step and read as a single moving shot.
 * Whatever only one picture covers is taken from that one.
 */
const FRAGMENT = `#version 300 es
precision highp float;
in vec2 screen;
out vec4 color;
uniform sampler2D here, there, motion;
uniform vec3 next, view;
uniform vec2 window, centre;
uniform float t;
uniform bool lift;

// The closed doors in the lift picture: left, top, right, bottom.
const vec4 DOORS = vec4(.288, .188, .713, .873);

float inside(vec2 p) {
  vec2 edge = smoothstep(vec2(0.), vec2(.03), p) * (1. - smoothstep(vec2(.97), vec2(1.), p));
  return edge.x * edge.y;
}

void main() {
  vec2 at = centre + (screen - .5) * window;
  if (lift) {
    vec3 cabin = texture(here, at).rgb;
    vec3 beyond = texture(there, at).rgb;
    float open = smoothstep(.12, .88, t) * (DOORS.z - DOORS.x) * .5;
    if (at.x > DOORS.x && at.x < DOORS.z && at.y > DOORS.y && at.y < DOORS.w) {
      // Each door slides sideways into the wall, carrying its own surface.
      float side = at.x < .5 ? -1. : 1.;
      vec2 door = vec2(at.x - side * open, at.y);
      bool covered = (door.x - .5) * side > 0.;
      color = vec4(covered ? texture(here, door).rgb : beyond, 1.);
    } else color = vec4(mix(cabin, beyond, smoothstep(.12, .88, t)), 1.);
    return;
  }
  vec2 p = view.xy + at * view.z;
  vec2 spot = (p - next.xy) / next.z;
  // Find the detail that has reached this spot by now, then look it up in both pictures.
  vec2 seen = spot;
  for (int i = 0; i < 4; i++) seen = spot - t * texture(motion, seen).xy;
  vec2 ahead = seen + texture(motion, seen).xy;
  p = next.xy + seen * next.z;
  float turn = smoothstep(.3, .7, t);
  float a = (1. - turn) * (inside(p) + 1e-4);
  float b = turn * (inside(ahead) + 1e-4);
  // Beyond the edge of one picture, use the other however early or late it is.
  a += (1. - inside(ahead)) * inside(p) * turn;
  b += (1. - inside(p)) * inside(ahead) * (1. - turn) * step(.001, t);
  vec3 from = texture(here, clamp(p, 0., 1.)).rgb;
  vec3 to = texture(there, clamp(ahead, 0., 1.)).rgb;
  color = vec4((from * a + to * b) / (a + b), 1.);
}`;

const UNIFORMS = ["here", "there", "motion", "next", "view", "window", "centre", "t", "lift"] as const;
/** Pictures kept on the graphics card either side of the camera. */
const KEEP = 3;
/** Pictures held in memory behind and ahead of the visitor; a whole walk would exhaust a phone. */
const BEHIND = 6;
const AHEAD = 16;
const DOWNLOADS = 4;
/** Tries per picture before giving up on moving pictures; one dropped download is not the end. */
const TRIES = 4;

function createRenderer(canvas: HTMLCanvasElement, { legs, motion }: WalkRoute) {
  const gl = canvas.getContext("webgl2", { alpha: false, antialias: false });
  if (!gl) return;
  const program = gl.createProgram();
  for (const [type, source] of [
    [gl.VERTEX_SHADER, VERTEX],
    [gl.FRAGMENT_SHADER, FRAGMENT],
  ] as const) {
    const shader = gl.createShader(type)!;
    gl.shaderSource(shader, source);
    gl.compileShader(shader);
    gl.attachShader(program, shader);
  }
  gl.linkProgram(program);
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
    console.error("Walkthrough shader:", gl.getProgramInfoLog(program));
    return;
  }
  gl.useProgram(program);
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
  const corner = gl.getAttribLocation(program, "corner");
  gl.enableVertexAttribArray(corner);
  gl.vertexAttribPointer(corner, 2, gl.FLOAT, false, 0, 0);
  const uniform = Object.fromEntries(
    UNIFORMS.map((name) => [name, gl.getUniformLocation(program, name)]),
  ) as Record<(typeof UNIFORMS)[number], WebGLUniformLocation | null>;
  gl.uniform1i(uniform.here, 0);
  gl.uniform1i(uniform.there, 1);
  gl.uniform1i(uniform.motion, 2);
  // One grid at a time; still until the measurements arrive.
  let shifts: Float32Array | undefined;
  let shown = -1;
  const grid = gl.createTexture();
  gl.activeTexture(gl.TEXTURE2);
  gl.bindTexture(gl.TEXTURE_2D, grid);
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RG16F, 1, 1, 0, gl.RG, gl.FLOAT, new Float32Array(2));
  for (const side of [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T])
    gl.texParameteri(gl.TEXTURE_2D, side, gl.CLAMP_TO_EDGE);
  for (const filter of [gl.TEXTURE_MIN_FILTER, gl.TEXTURE_MAG_FILTER])
    gl.texParameteri(gl.TEXTURE_2D, filter, gl.LINEAR);
  const images = new Map<number, ImageBitmap>();
  const textures = new Map<number, WebGLTexture>();
  function texture(index: number) {
    const ready = textures.get(index);
    const image = images.get(index);
    if (ready || !image) return ready;
    const made = gl!.createTexture();
    gl!.activeTexture(gl!.TEXTURE0);
    gl!.bindTexture(gl!.TEXTURE_2D, made);
    gl!.texImage2D(gl!.TEXTURE_2D, 0, gl!.RGBA, gl!.RGBA, gl!.UNSIGNED_BYTE, image);
    gl!.generateMipmap(gl!.TEXTURE_2D);
    gl!.texParameteri(gl!.TEXTURE_2D, gl!.TEXTURE_MIN_FILTER, gl!.LINEAR_MIPMAP_LINEAR);
    gl!.texParameteri(gl!.TEXTURE_2D, gl!.TEXTURE_WRAP_S, gl!.CLAMP_TO_EDGE);
    gl!.texParameteri(gl!.TEXTURE_2D, gl!.TEXTURE_WRAP_T, gl!.CLAMP_TO_EDGE);
    textures.set(index, made);
    return made;
  }

  return {
    has: (index: number) => images.has(index),
    add(index: number, image: ImageBitmap) {
      images.set(index, image);
    },
    /** Lets go of every picture outside this range. */
    keep(from: number, to: number) {
      for (const [index, image] of images)
        if (index < from || index > to) {
          image.close();
          images.delete(index);
        }
    },
    move(data: ArrayBuffer) {
      if (!motion || data.byteLength !== legs.length * motion.width * motion.height * 4) return;
      shifts = Float32Array.from(new Int16Array(data), (value) => value / 65536);
    },
    draw(index: number, t: number) {
      const leg = legs[index]!;
      // All the pictures at once would be too much for a phone's memory.
      for (const [i, old] of textures)
        if (Math.abs(i - index) > KEEP) {
          gl.deleteTexture(old);
          textures.delete(i);
        }
      const from = texture(index);
      const to = texture(index + 1);
      if (!from || !to) return false;
      if (shifts && motion && shown !== index) {
        const { width, height } = motion;
        const size = width * height * 2;
        gl.activeTexture(gl.TEXTURE2);
        gl.texImage2D(
          gl.TEXTURE_2D, 0, gl.RG16F, width, height, 0, gl.RG, gl.FLOAT,
          shifts.subarray(index * size, (index + 1) * size),
        );
        shown = index;
      }
      const { width, height } = canvas;
      gl.viewport(0, 0, width, height);
      gl.activeTexture(gl.TEXTURE0);
      gl.bindTexture(gl.TEXTURE_2D, from);
      gl.activeTexture(gl.TEXTURE1);
      gl.bindTexture(gl.TEXTURE_2D, to);
      gl.uniform3fv(uniform.next, leg.next);
      gl.uniform3fv(uniform.view, walkView(leg.next, t));
      // Fill the screen like object-fit: cover. On upright screens, look where the leg says,
      // or lean towards the way ahead.
      const shape = width / height / (16 / 9);
      const wide = Math.min(1, shape);
      const lean = Math.sin(Math.PI * t);
      const middle = leg.next[0] + leg.next[2] / 2;
      const aim = leg.focus
        ? leg.focus[0] + (leg.focus[1] - leg.focus[0]) * t
        : 0.5 + (middle - 0.5) * lean;
      const x = Math.min(1 - wide / 2, Math.max(wide / 2, aim));
      gl.uniform2f(uniform.window, wide, Math.min(1, 1 / shape));
      gl.uniform2f(uniform.centre, leg.lift ? 0.5 : x, 0.5);
      gl.uniform1f(uniform.t, t);
      gl.uniform1i(uniform.lift, leg.lift ? 1 : 0);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
      return true;
    },
    dispose() {
      for (const texture of textures.values()) gl.deleteTexture(texture);
      for (const image of images.values()) image.close();
      images.clear();
      gl.deleteTexture(grid);
      gl.deleteProgram(program);
    },
  };
}

/**
 * Scroll-driven walk through the pictures of a route. Visitors who prefer reduced
 * motion, or whose browser has no WebGL, get the same rooms as still pictures.
 */
export default function PhotoWalk({
  route,
  section,
  onStage,
}: {
  route: WalkRoute;
  section: RefObject<HTMLElement | null>;
  onStage: (stage: number) => void;
}) {
  const surface = useRef<HTMLCanvasElement>(null);
  const [still, setStill] = useState(0);
  const [moving, setMoving] = useState(false);

  useEffect(() => {
    const canvas = surface.current!;
    const walk = section.current!;
    const reduced = matchMedia("(prefers-reduced-motion: reduce)");
    const renderer = createRenderer(canvas, route);
    let lost = false;
    let disposed = false;
    let request = 0;
    let stage = -1;
    let reached = 0;
    const loading = new Set<number>();
    const failures = new Map<number, number>();

    // Scroll position in, eased position out, the same forwards and backwards.
    const position = { at: 0 };
    const scroll = gsap.to(position, {
      at: 1,
      ease: "none",
      onUpdate: schedule,
      scrollTrigger: {
        trigger: walk,
        start: "top top",
        end: "bottom bottom",
        scrub: reduced.matches ? true : 0.5,
      },
    });
    function update() {
      request = 0;
      if (disposed) return;
      const stills = !renderer || lost || reduced.matches;
      const { leg, t } = route.at(position.at);
      reached = leg;
      if (!stills) {
        load();
        // Hold the picture on screen until the next ones have arrived.
        if (!renderer.has(leg) || !renderer.has(leg + 1)) return;
      }
      const room = leg + (t >= 0.5 ? 1 : 0);
      if (room !== stage) {
        stage = room;
        setStill(room);
        onStage(route.scenes[room]!.room);
      }
      if (stills) {
        setMoving(false);
        return;
      }
      const ratio = Math.min(devicePixelRatio || 1, 2);
      const width = Math.round(canvas.clientWidth * ratio);
      const height = Math.round(canvas.clientHeight * ratio);
      if (!width || !height) return;
      if (canvas.width !== width || canvas.height !== height) {
        canvas.width = width;
        canvas.height = height;
      }
      if (renderer.draw(leg, t)) setMoving(true);
    }
    function schedule() {
      if (!request && !disposed) request = requestAnimationFrame(update);
    }
    /** Fetches the pictures around the visitor, nearest first. */
    function load() {
      const from = Math.max(0, reached - BEHIND);
      const to = Math.min(route.scenes.length - 1, reached + AHEAD);
      renderer!.keep(from, to);
      const wanted = [];
      for (let i = reached; i <= to; i++) wanted.push(i);
      for (let i = reached - 1; i >= from; i--) wanted.push(i);
      for (const index of wanted) {
        if (loading.size >= DOWNLOADS) return;
        if (loading.has(index) || renderer!.has(index)) continue;
        loading.add(index);
        fetch(route.scenes[index]!.src)
          .then((response) => (response.ok ? response.blob() : Promise.reject(response.status)))
          .then((blob) => createImageBitmap(blob))
          .then((image) => (disposed ? image.close() : renderer!.add(index, image)))
          .catch(async () => {
            const tries = (failures.get(index) ?? 0) + 1;
            failures.set(index, tries);
            // Without this picture the walk cannot continue, so fall back to stills.
            if (tries >= TRIES) lost = true;
            else await new Promise((resolve) => setTimeout(resolve, 400 * tries));
          })
          .finally(() => {
            loading.delete(index);
            schedule();
          });
      }
    }
    const contextLost = () => {
      lost = true;
      schedule();
    };

    if (renderer && route.motion)
      fetch(route.motion.src)
        .then((response) => (response.ok ? response.arrayBuffer() : Promise.reject(response.status)))
        .then((data) => {
          if (disposed) return;
          renderer.move(data);
          schedule();
        })
        .catch((error) => console.warn("Walkthrough motion unavailable, fading instead:", error));
    const observer = new ResizeObserver(schedule);
    observer.observe(canvas);
    reduced.addEventListener("change", schedule);
    canvas.addEventListener("webglcontextlost", contextLost);
    schedule();
    return () => {
      disposed = true;
      cancelAnimationFrame(request);
      observer.disconnect();
      scroll.scrollTrigger?.kill();
      scroll.kill();
      reduced.removeEventListener("change", schedule);
      canvas.removeEventListener("webglcontextlost", contextLost);
      renderer?.dispose();
    };
  }, [route, section, onStage]);

  const scene = route.scenes[still]!;
  return (
    <>
      <img
        className="home-walk-still"
        src={scene.src}
        alt={`${scene.name} of ${route.place}`}
      />
      <canvas
        ref={surface}
        className="home-walk-canvas"
        aria-hidden="true"
        style={{ opacity: moving ? 1 : 0 }}
      />
    </>
  );
}
