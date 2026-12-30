import { createElement, useEffect, useRef, useState } from "react";
import * as THREE from "three";
import { PublicLayout } from "./layout";

export function ThreeWalkthroughPage() {
  const containerRef = useRef<HTMLDivElement>(null);
  const videoRef = useRef<HTMLVideoElement>(null);
  const [loadState, setLoadState] = useState<"loading" | "ready" | "error">("loading");
  const [hintVisible, setHintVisible] = useState(true);
  const [progress, setProgress] = useState(0);

  useEffect(() => {
    if (document.querySelector('script[data-model-viewer="google"]')) return;
    const script = document.createElement("script");
    script.type = "module";
    script.src = "https://ajax.googleapis.com/ajax/libs/model-viewer/3.4.0/model-viewer.min.js";
    script.dataset.modelViewer = "google";
    document.head.appendChild(script);
  }, []);

  useEffect(() => {
    const container = containerRef.current;
    const video = videoRef.current;
    if (!container || !video) return;
    let disposed = false;

    video.muted = true;
    video.playsInline = true;
    video.preload = "auto";
    video.disablePictureInPicture = true;
    video.setAttribute("webkit-playsinline", "true");
    video.src = "/assets/walkthrough-web.mp4";

    const renderer = new THREE.WebGLRenderer({
      antialias: true,
      alpha: false,
      powerPreference: "high-performance",
    });
    // Use the device's sharp display density while keeping a reasonable GPU ceiling.
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2.5));
    renderer.toneMapping = THREE.NoToneMapping;
    renderer.setClearColor(0x090a0e, 1);
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    container.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(45, 1, 0.1, 100);
    const texture = new THREE.VideoTexture(video);
    texture.colorSpace = THREE.SRGBColorSpace;
    texture.minFilter = THREE.LinearFilter;
    texture.magFilter = THREE.LinearFilter;
    texture.generateMipmaps = false;
    texture.anisotropy = Math.min(8, renderer.capabilities.getMaxAnisotropy());

    const geometry = new THREE.PlaneGeometry(16, 9, 64, 1);
    const positions = geometry.getAttribute("position") as THREE.BufferAttribute;
    for (let i = 0; i < positions.count; i++) {
      const x = positions.getX(i);
      positions.setZ(i, 0.58 * (x / 8) ** 2);
    }
    geometry.computeVertexNormals();
    const screen = new THREE.Mesh(geometry, new THREE.MeshBasicMaterial({ map: texture }));
    scene.add(screen);

    let dragging = false;
    let pointerId: number | null = null;
    let pointerX = 0;
    let pointerY = 0;
    let tiltX = 0;
    let tiltY = 0;
    let lastFrameAt = performance.now();
    let frame = 0;
    let videoFrameHandle: number | undefined;

    const fit = () => {
      const width = container.clientWidth;
      const height = container.clientHeight;
      renderer.setSize(width, height, false);
      camera.aspect = width / height;
      camera.updateProjectionMatrix();
      const fov = THREE.MathUtils.degToRad(camera.fov);
      // Only the slim progress bar remains on screen; do not reserve the old room-nav space.
      const navSafeHeight = Math.min(46, height * 0.08);
      const usableHeight = Math.max(1, height - navSafeHeight);
      const usableAspect = width / usableHeight;
      const heightDistance = 9 / (2 * Math.tan(fov / 2));
      const widthDistance = 16 / (2 * Math.tan(fov / 2) * usableAspect);
      camera.position.set(0, 0, Math.max(heightDistance, widthDistance) * 1.04);
      camera.lookAt(0, 0, 0);
    };

    const pointerDown = (event: PointerEvent) => {
      event.preventDefault();
      setHintVisible(false);
      dragging = true;
      pointerId = event.pointerId;
      container.setPointerCapture(pointerId);
      container.classList.add("dragging");
      const rect = container.getBoundingClientRect();
      pointerX = THREE.MathUtils.clamp(((event.clientX - rect.left) / rect.width) * 2 - 1, -1, 1);
      pointerY = THREE.MathUtils.clamp(((event.clientY - rect.top) / rect.height) * 2 - 1, -1, 1);
      // Playback is only requested from a direct user gesture. The held gesture moves
      // the presentation natively; it never seeks or turns compressed MP4 frames.
      void video.play().catch(() => undefined);
    };

    const pointerMove = (event: PointerEvent) => {
      const rect = container.getBoundingClientRect();
      pointerX = THREE.MathUtils.clamp(((event.clientX - rect.left) / rect.width) * 2 - 1, -1, 1);
      pointerY = THREE.MathUtils.clamp(((event.clientY - rect.top) / rect.height) * 2 - 1, -1, 1);
      if (!dragging || event.pointerId !== pointerId) return;
    };

    const pointerEnd = (event: PointerEvent) => {
      if (!dragging || event.pointerId !== pointerId) return;
      dragging = false;
      container.classList.remove("dragging");
      if (pointerId != null && container.hasPointerCapture(pointerId)) container.releasePointerCapture(pointerId);
      pointerId = null;
      video.pause();
    };

    const seeked = () => {
      texture.needsUpdate = true;
    };
    const timeUpdate = () => {
      if (video.duration) setProgress(video.currentTime / video.duration);
    };
    const loadedData = () => {
      if (disposed) return;
      setLoadState("ready");
      fit();
    };
    const metadataLoaded = () => {
      fit();
    };
    const failed = () => { if (!disposed) setLoadState("error"); };

    container.addEventListener("pointerdown", pointerDown);
    container.addEventListener("pointermove", pointerMove);
    container.addEventListener("pointerup", pointerEnd);
    container.addEventListener("pointercancel", pointerEnd);
    video.addEventListener("loadeddata", loadedData);
    video.addEventListener("canplay", loadedData);
    video.addEventListener("loadedmetadata", metadataLoaded);
    video.addEventListener("seeked", seeked);
    video.addEventListener("timeupdate", timeUpdate);
    video.addEventListener("error", failed);
    window.addEventListener("resize", fit);
    fit();
    video.load();

    const videoFrame = (
      video as HTMLVideoElement & {
        requestVideoFrameCallback?: (callback: VideoFrameCallback) => number;
      }
    ).requestVideoFrameCallback;
    if (videoFrame) {
      const updateVideoFrame = () => {
        texture.needsUpdate = true;
        videoFrameHandle = video.requestVideoFrameCallback(updateVideoFrame);
      };
      videoFrameHandle = video.requestVideoFrameCallback(updateVideoFrame);
    }

    const animate = (now: number) => {
      frame = requestAnimationFrame(animate);
      const delta = Math.min((now - lastFrameAt) / 1000, 0.05);
      lastFrameAt = now;
      const desiredX = dragging ? -pointerY * 0.035 : 0;
      const desiredY = dragging ? pointerX * 0.045 : 0;
      tiltX += (desiredX - tiltX) * (dragging ? 0.085 : 0.06);
      tiltY += (desiredY - tiltY) * (dragging ? 0.085 : 0.06);
      screen.rotation.x = tiltX;
      screen.rotation.y = tiltY;
      screen.position.x += ((dragging ? pointerX * 0.1 : 0) - screen.position.x) * 0.08;
      screen.position.y += ((dragging ? -pointerY * 0.06 : 0) - screen.position.y) * 0.08;
      renderer.render(scene, camera);
    };
    frame = requestAnimationFrame(animate);

    return () => {
      disposed = true;
      cancelAnimationFrame(frame);
      window.removeEventListener("resize", fit);
      if (videoFrameHandle !== undefined && "cancelVideoFrameCallback" in video) {
        video.cancelVideoFrameCallback(videoFrameHandle);
      }
      container.removeEventListener("pointerdown", pointerDown);
      container.removeEventListener("pointermove", pointerMove);
      container.removeEventListener("pointerup", pointerEnd);
      container.removeEventListener("pointercancel", pointerEnd);
      video.removeEventListener("loadeddata", loadedData);
      video.removeEventListener("canplay", loadedData);
      video.removeEventListener("loadedmetadata", metadataLoaded);
      video.removeEventListener("seeked", seeked);
      video.removeEventListener("timeupdate", timeUpdate);
      video.removeEventListener("error", failed);
      video.pause();
      video.removeAttribute("src");
      video.load();
      geometry.dispose();
      screen.material.dispose();
      texture.dispose();
      renderer.dispose();
      renderer.domElement.remove();
    };
  }, []);

  return (
    <PublicLayout hideFooter>
      <div className="three-experience">
        <section className="three-page">
          <video ref={videoRef} className="three-video" muted playsInline preload="auto" />
          <div
            ref={containerRef}
            className="three-canvas"
            aria-label="Interactive 3D walkthrough"
          />
          {loadState === "loading" && <div className="three-loader" role="status">Loading 3D walkthrough…</div>}
          {loadState === "error" && (
            <div className="three-loader three-loader-error" role="alert">
              <p>We couldn’t load the walkthrough.</p>
              <button type="button" onClick={() => { setLoadState("loading"); videoRef.current?.load(); }}>
                Try again
              </button>
            </div>
          )}
          {loadState === "ready" && hintVisible && (
            <div className="three-hint">Hold &amp; move to play with 3D motion</div>
          )}
          <div className="three-progress">
            <div style={{ width: `${progress * 100}%` }} />
          </div>
        </section>
        <aside className="model-panel" aria-label="Interactive 3D model">
          <div className="model-panel-heading">
            <span>Commercial building</span>
            <small>Drag to rotate · Pinch to zoom</small>
          </div>
          {createElement("model-viewer", {
            src: "/models/commercial-building.glb",
            alt: "3D model of a four-storey commercial office building with blue glass wings",
            // The model has no ground, so keep the camera above its unfinished base.
            "camera-orbit": "30deg 72deg auto",
            "min-camera-orbit": "auto 25deg auto",
            "max-camera-orbit": "auto 80deg auto",
            "camera-controls": "",
            "touch-action": "pan-y",
            "shadow-intensity": "1",
            "auto-rotate": "",
            "rotation-per-second": "12deg",
            exposure: "1",
            style: { width: "100%", height: "calc(100% - 52px)", background: "transparent" },
          })}
        </aside>
      </div>
    </PublicLayout>
  );
}
