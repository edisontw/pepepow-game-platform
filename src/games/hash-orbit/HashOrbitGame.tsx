"use client";

import { useArcadeFullscreen } from "../../platform/useArcadeFullscreen";
import { trackGameLaunch } from "@/lib/analytics";

const HASH_ORBIT_URL = "/games/hash-orbit/index.html";

export default function HashOrbitGame() {
  const { shellRef, immersive, fullscreenActive, toggleFullscreen } = useArcadeFullscreen<HTMLDivElement>();

  return (
    <div className={`hashorbit-shell${immersive ? " is-immersive" : ""}`} ref={shellRef}>
      <div className="hashorbit-topbar">
        <div>
          <small>PEPEPOW ARCADE / GAME 08</small>
          <strong>HASH ORBIT: GRAVITY RUN</strong>
        </div>
        <div className="hashorbit-actions">
          <a href={HASH_ORBIT_URL} target="_blank" rel="noreferrer" aria-label="Open HASH ORBIT in a new tab" onClick={() => trackGameLaunch("hash_orbit_gravity_run", window.location.hostname)}>OPEN ↗</a>
          <button type="button" onClick={toggleFullscreen} aria-label={fullscreenActive ? "Exit fullscreen" : "Enter fullscreen"}>⛶</button>
        </div>
      </div>
      <div className="hashorbit-embed">
        <iframe
          src={HASH_ORBIT_URL}
          title="HASH ORBIT: Gravity Run"
          allow="autoplay; fullscreen"
          allowFullScreen
          loading="lazy"
        />
      </div>
    </div>
  );
}
