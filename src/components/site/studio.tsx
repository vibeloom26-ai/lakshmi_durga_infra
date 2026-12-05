import { lazy, Suspense, useState, Component, type ReactNode } from "react";
import { ClientOnly, Link } from "@tanstack/react-router";
import { Box, LoaderCircle } from "lucide-react";
import { Button } from "@/components/ui/button";
import { images } from "@/lib/platform/data";
import { PublicLayout, PageHeader } from "./layout";
const RoomScene = lazy(() => import("./room-scene"));
class SceneBoundary extends Component<{ children: ReactNode }, { failed: boolean }> {
  override state = { failed: false };
  static getDerivedStateFromError() {
    return { failed: true };
  }
  override render() {
    return this.state.failed ? (
      <div className="p-8">
        <img src={images.living} alt="Static fallback room concept" />
        <p>3D preview unavailable. Static concept shown.</p>
      </div>
    ) : (
      this.props.children
    );
  }
}
export function StudioPage() {
  const [loaded, setLoaded] = useState(false);
  const [room, setRoom] = useState("Living Room");
  const [material, setMaterial] = useState("Wood");
  const [colour, setColour] = useState("Ivory");
  const [light, setLight] = useState(1);
  const [spline, setSpline] = useState("");
  const [sceneUrl, setSceneUrl] = useState("");
  return (
    <PublicLayout>
      <PageHeader
        title="A new perspective on your space."
        kicker="3D design studio"
        description="Explore an interactive room concept. View a published Spline design when supplied by your designer."
      />
      <div className="demo-banner">
        <Box size={14} />
        Concept demonstration · Not a measured company design or professional verification.
      </div>
      <div className="studio-layout">
        <div className="scene-viewport">
          {sceneUrl ? (
            <iframe
              title="Published Spline design"
              src={sceneUrl}
              className="w-full h-full border-0"
            />
          ) : loaded ? (
            <ClientOnly fallback={<p className="p-8">Loading interactive scene…</p>}>
              <SceneBoundary>
                <Suspense
                  fallback={
                    <div className="p-8 flex gap-2">
                      <LoaderCircle className="animate-spin" />
                      Loading 3D scene…
                    </div>
                  }
                >
                  <RoomScene room={room} material={material} colour={colour} light={light} />
                </Suspense>
              </SceneBoundary>
            </ClientOnly>
          ) : (
            <>
              <img
                src={images.living}
                alt="Static illustrative living-room preview"
                className="h-full"
              />
              <div className="absolute inset-0 flex items-center justify-center">
                <Button variant="hero" onClick={() => setLoaded(true)}>
                  <Box />
                  Open interactive 3D concept
                </Button>
              </div>
            </>
          )}
          <span className="scene-label">
            {sceneUrl
              ? "Published Spline scene"
              : loaded
                ? `${room} · Interactive concept`
                : "Static preview · Illustrative image"}
          </span>
        </div>
        <aside className="scene-panel">
          <div className="eyebrow text-primary">Your concept</div>
          <h3>Make room for possibilities.</h3>
          <label className="field">
            Room
            <select
              value={room}
              onChange={(e) => {
                setRoom(e.target.value);
                setLoaded(true);
                setSceneUrl("");
              }}
            >
              {["Living Room", "Bedroom", "Kitchen"].map((r) => (
                <option key={r}>{r}</option>
              ))}
            </select>
          </label>
          <label className="field">
            Flooring
            <select
              value={material}
              disabled={!!sceneUrl}
              onChange={(e) => {
                setMaterial(e.target.value);
                setLoaded(true);
              }}
            >
              <option>Wood</option>
              <option>Stone</option>
            </select>
          </label>
          <p className="text-xs">Wall palette</p>
          <div className="swatches">
            {["Ivory", "Bronze", "Charcoal"].map((c) => (
              <Button
                key={c}
                aria-label={`${c} wall colour`}
                disabled={!!sceneUrl}
                title={c}
                className={`swatch swatch-${c.toLowerCase()} ${colour === c ? "selected" : ""}`}
                onClick={() => {
                  setColour(c);
                  setLoaded(true);
                }}
              />
            ))}
          </div>
          <label className="field">
            Lighting
            <input
              type="range"
              min="0.3"
              max="1.7"
              step="0.1"
              value={light}
              disabled={!!sceneUrl}
              onChange={(e) => {
                setLight(Number(e.target.value));
                setLoaded(true);
              }}
            />
          </label>
          <details className="border-t py-4">
            <summary className="text-xs cursor-pointer">Open supplied Spline scene</summary>
            <form
              onSubmit={(e) => {
                e.preventDefault();
                try {
                  const url = new URL(spline);
                  if (
                    url.protocol === "https:" &&
                    (url.hostname === "my.spline.design" || url.hostname === "prod.spline.design")
                  )
                    setSceneUrl(url.href);
                  else alert("Use a published HTTPS Spline scene URL.");
                } catch {
                  alert("Please enter a valid Spline URL.");
                }
              }}
            >
              <label className="field">
                Published URL
                <input
                  type="url"
                  required
                  value={spline}
                  onChange={(e) => setSpline(e.target.value)}
                  placeholder="https://my.spline.design/…"
                />
              </label>
              <Button size="sm" type="submit">
                Open scene
              </Button>
            </form>
          </details>
          <Button variant="hero" asChild className="w-full">
            <Link to="/book-consultation">Request a custom design</Link>
          </Button>
          <p className="sample-note mt-4">
            Material controls change only the built-in concept. Supplied scenes use their own
            supported interactions.
          </p>
        </aside>
      </div>
    </PublicLayout>
  );
}
