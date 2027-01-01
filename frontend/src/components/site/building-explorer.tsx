import { gsap } from "gsap";
import { useEffect, useRef, useState } from "react";
import * as THREE from "three";
import { OrbitControls } from "three/examples/jsm/controls/OrbitControls.js";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";
import {
  buildings,
  planRooms,
  planView,
  type BuildingKind,
  type Point3,
} from "@/lib/building-models";

type View = { camera: Point3; target: Point3; reach?: number };
type Stage = {
  show: (kind: BuildingKind, plan: boolean) => void;
  fly: (view: View, instant?: boolean) => void;
};

function createStage(
  host: HTMLElement,
  onState: (kind: BuildingKind, state: "ready" | "error") => void,
): Stage & { dispose: () => void } {
  const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFShadowMap;
  // The buildings do not move, so shadows are only redrawn when what is shown changes.
  renderer.shadowMap.autoUpdate = false;
  host.appendChild(renderer.domElement);

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(35, 1, 0.5, 300);
  // Dusk: cool sky, low warm sun.
  scene.add(new THREE.HemisphereLight(0xe6e2ee, 0x8a7460, 2.5));
  const sun = new THREE.DirectionalLight(0xffcf9e, 1.7);
  sun.position.set(26, 30, 30);
  sun.castShadow = true;
  sun.shadow.mapSize.set(1536, 1536);
  sun.shadow.radius = 3;
  sun.shadow.bias = -0.0006;
  sun.shadow.normalBias = 0.05;
  Object.assign(sun.shadow.camera, { left: -30, right: 30, top: 30, bottom: -30, far: 110 });
  scene.add(sun);

  const reduced = matchMedia("(prefers-reduced-motion: reduce)");
  const controls = new OrbitControls(camera, renderer.domElement);
  controls.enableDamping = true;
  controls.enablePan = false;
  controls.autoRotateSpeed = 0.7;
  controls.autoRotate = !reduced.matches;
  // One finger scrolls the page on phones; sideways drags still turn the model.
  renderer.domElement.style.touchAction = "pan-y";

  const loader = new GLTFLoader();
  const models = new Map<BuildingKind, THREE.Object3D>();
  const waiting = new Set<BuildingKind>();
  let wanted: { kind: BuildingKind; plan: boolean } | undefined;
  // The view being shown, until the visitor turns the model themselves.
  let current: View | undefined;
  let disposed = false;
  let flight: gsap.core.Tween | undefined;

  function apply() {
    if (!wanted) return;
    for (const [kind, model] of models) model.visible = kind === wanted.kind;
    const home = models.get("residential");
    if (home)
      for (const node of home.children) {
        // The plan view lifts off everything above the furnished apartment.
        if (node.name === "plan") node.visible = wanted.plan;
        if (/^(storey-[34]|roof)$/.test(node.name)) node.visible = !wanted.plan;
      }
    renderer.shadowMap.needsUpdate = true;
  }
  async function load(kind: BuildingKind) {
    if (models.has(kind)) return onState(kind, "ready");
    if (waiting.has(kind)) return;
    waiting.add(kind);
    try {
      const { scene: loaded } = await loader.loadAsync(buildings[kind].src);
      if (disposed) return;
      const root =
        kind === "residential" ? loaded.getObjectByName("residential-building")! : loaded;
      root.traverse((item) => {
        if (!(item instanceof THREE.Mesh)) return;
        const material = item.material as THREE.MeshStandardMaterial;
        if (kind === "commercial") {
          // Its light is already painted into the texture.
          material.toneMapped = false;
          return;
        }
        item.receiveShadow = true;
        item.castShadow = !material.transparent;
      });
      // The commercial model is about two units wide; bring both to a similar size.
      if (kind === "commercial") root.scale.setScalar(12);
      models.set(kind, root);
      scene.add(root);
      apply();
      onState(kind, "ready");
    } catch {
      if (!disposed) onState(kind, "error");
    } finally {
      waiting.delete(kind);
    }
  }

  /** Step back on narrow panels so the whole subject stays in frame. */
  function placed({ camera: from, target, reach }: View) {
    const aim = new THREE.Vector3(...target);
    const offset = new THREE.Vector3(...from).sub(aim);
    if (reach) {
      const half = Math.tan(THREE.MathUtils.degToRad(camera.fov / 2)) * Math.min(1, camera.aspect);
      offset.setLength(Math.max(offset.length(), (reach * 1.12) / half));
    }
    return { aim, from: aim.clone().add(offset) };
  }
  function fly(view: View, instant = false) {
    current = view;
    const { aim, from } = placed(view);
    flight?.kill();
    controls.minDistance = 0;
    controls.maxDistance = Infinity;
    const start = {
      from: camera.position.clone(),
      aim: controls.target.clone(),
    };
    const state = { t: 0 };
    const step = () => {
      camera.position.lerpVectors(start.from, from, state.t);
      controls.target.lerpVectors(start.aim, aim, state.t);
    };
    const settle = () => {
      const distance = from.distanceTo(aim);
      controls.minDistance = distance * 0.35;
      controls.maxDistance = distance * 1.4;
    };
    if (instant || reduced.matches) {
      state.t = 1;
      step();
      settle();
      return;
    }
    flight = gsap.to(state, {
      t: 1,
      duration: 1.4,
      ease: "power2.inOut",
      onUpdate: step,
      onComplete: settle,
    });
  }

  controls.addEventListener("start", () => {
    flight?.kill();
    current = undefined;
    controls.autoRotate = false;
  });
  const resize = () => {
    const { clientWidth: width, clientHeight: height } = host;
    if (!width || !height) return;
    renderer.setSize(width, height, false);
    camera.aspect = width / height;
    camera.updateProjectionMatrix();
    if (current) fly(current, true);
  };
  const sizes = new ResizeObserver(resize);
  sizes.observe(host);
  // Draw only while the panel is on screen.
  const tick = () => {
    controls.maxPolarAngle = wanted?.kind === "commercial" ? 1.38 : 1.5;
    controls.update();
    renderer.render(scene, camera);
  };
  const seen = new IntersectionObserver(([entry]) =>
    renderer.setAnimationLoop(entry?.isIntersecting ? tick : null),
  );
  seen.observe(host);
  resize();

  return {
    show(kind, plan) {
      if (plan) controls.autoRotate = false;
      wanted = { kind, plan };
      apply();
      void load(kind);
    },
    fly,
    dispose() {
      disposed = true;
      flight?.kill();
      sizes.disconnect();
      seen.disconnect();
      renderer.setAnimationLoop(null);
      controls.dispose();
      for (const model of models.values())
        model.traverse((item) => {
          if (!(item instanceof THREE.Mesh)) return;
          item.geometry.dispose();
          const material = item.material as THREE.MeshStandardMaterial;
          material.emissiveMap?.dispose();
          material.dispose();
        });
      sun.shadow.dispose();
      renderer.dispose();
      renderer.domElement.remove();
    },
  };
}

/** Real 3D: turn either building around, or open the apartment and look at its rooms. */
export default function BuildingExplorer() {
  const host = useRef<HTMLDivElement>(null);
  const stage = useRef<Stage>(undefined);
  const [kind, setKind] = useState<BuildingKind>("residential");
  const [plan, setPlan] = useState(false);
  const [room, setRoom] = useState<string>();
  const [states, setStates] = useState<Partial<Record<BuildingKind, "ready" | "error">>>({});
  const [supported, setSupported] = useState(true);

  useEffect(() => {
    let created: ReturnType<typeof createStage>;
    try {
      created = createStage(host.current!, (loaded, state) =>
        setStates((before) => ({ ...before, [loaded]: state })),
      );
    } catch {
      setSupported(false);
      return;
    }
    stage.current = created;
    created.show("residential", false);
    created.fly(buildings.residential, true);
    return () => {
      stage.current = undefined;
      created.dispose();
    };
  }, []);

  function open(nextKind: BuildingKind, nextPlan: boolean) {
    const switched = nextKind !== kind;
    setKind(nextKind);
    setPlan(nextPlan);
    setRoom(undefined);
    stage.current?.show(nextKind, nextPlan);
    stage.current?.fly(nextPlan ? planView : buildings[nextKind], switched);
  }

  const state = supported ? states[kind] : "error";
  return (
    <aside className="model-panel" aria-label="Interactive 3D buildings">
      <div className="model-panel-heading">
        <div className="model-switch" role="group" aria-label="Building">
          {(["residential", "commercial"] as const).map((option) => (
            <button
              key={option}
              type="button"
              aria-pressed={kind === option}
              onClick={() => kind !== option && open(option, false)}
            >
              {buildings[option].label}
            </button>
          ))}
        </div>
        <small>Drag to rotate · Pinch to zoom</small>
      </div>
      <div className="model-view">
        <div
          ref={host}
          className="model-canvas"
          role="img"
          aria-label={`3D model of a ${kind} building${plan ? ", opened to show an apartment" : ""}`}
        />
        {state !== "ready" && (
          <div className="model-status" role="status">
            {state === "error" ? (
              <>
                <img src={buildings[kind].still} alt={`${buildings[kind].label} building`} />
                <span>The 3D model could not be shown on this device.</span>
              </>
            ) : (
              <span>Loading 3D model…</span>
            )}
          </div>
        )}
      </div>
      {kind === "residential" && state === "ready" && (
        <div className="model-controls">
          <div className="model-switch" role="group" aria-label="View">
            <button type="button" aria-pressed={!plan} onClick={() => open(kind, false)}>
              Outside
            </button>
            <button type="button" aria-pressed={plan} onClick={() => open(kind, true)}>
              Floor plan
            </button>
          </div>
          {plan && (
            <div className="model-rooms" role="group" aria-label="Rooms">
              {planRooms.map((item) => (
                <button
                  key={item.name}
                  type="button"
                  aria-pressed={room === item.name}
                  onClick={() => {
                    setRoom(item.name);
                    stage.current?.fly(item);
                  }}
                >
                  {item.name}
                </button>
              ))}
            </div>
          )}
          {plan && <small>Illustrative layout, not to scale.</small>}
        </div>
      )}
    </aside>
  );
}
