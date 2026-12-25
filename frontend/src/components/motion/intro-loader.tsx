import { useEffect } from "react";

export const introKey = "ld-intro-seen";

/**
 * Runs before first paint (inlined in <head>): only a first visit in this tab
 * session, without reduced motion, shows the intro.
 */
export const introScript = `try{if(!sessionStorage.getItem("${introKey}")&&!matchMedia("(prefers-reduced-motion: reduce)").matches)document.documentElement.dataset.intro="play"}catch(e){}`;

/**
 * Logo outline drawn with SVG strokes (~1.2s), then the panel lifts away with a
 * clip-path wipe. Both run in CSS from first paint, so the intro can never hold
 * the hero for longer than ~1.8s, even before the page has hydrated.
 */
export function IntroLoader() {
  useEffect(() => {
    const root = document.documentElement;
    if (root.dataset["intro"] !== "play") return;
    try {
      sessionStorage.setItem(introKey, "1");
    } catch {
      /* private mode: the intro may show again, which is harmless */
    }
    const done = setTimeout(() => (root.dataset["intro"] = "done"), 1900);
    return () => clearTimeout(done);
  }, []);

  return (
    <div className="intro-loader" aria-hidden="true">
      <svg className="intro-mark" viewBox="0 0 100 120" fill="none">
        {/* Tower with spire, rising out of the L and D of the company mark. */}
        <path pathLength={1} d="M50 3V15M44 22L50 15L56 22V30H60V40H63V62H37V40H40V30H44Z" />
        <path pathLength={1} d="M46 30V58M50 24V58M54 30V58" />
        <path pathLength={1} d="M20 62V106H47V97H30V62Z" />
        <path
          pathLength={1}
          d="M53 62H64C81 62 90 71 90 84C90 97 81 106 64 106H53ZM62 71V97H64C75 97 81 92 81 84C81 76 75 71 64 71Z"
        />
      </svg>
      <p className="intro-word">
        Lakshmi Durga <span>Infrastructure</span>
      </p>
    </div>
  );
}
