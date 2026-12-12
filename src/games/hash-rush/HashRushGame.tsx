"use client";

import { useArcadeFullscreen } from "../../platform/useArcadeFullscreen";
import { trackGameLaunch } from "@/lib/analytics";

const HASH_RUSH_URL = "/games/hash-rush/index.html";

export default function HashRushGame() {
  const { shellRef, immersive, fullscreenActive, toggleFullscreen } = useArcadeFullscreen<HTMLDivElement>();

  return (
    <div className={immersive ? "hashorbit-shell is-immersive" : "hashorbit-shell"} ref={shellRef}>
      <div className="hashorbit-topbar">
        <div>
          <small>PEPEPOW ARCADE / GAME 09</small>
          <strong>HASH RUSH: MINING CONVOY</strong>
        </div>
        <div className="hashorbit-actions">
          <a href={HASH_RUSH_URL} target="_blank" rel="noreferrer" aria-label="Open Hash Rush in a new tab" onClick={() => trackGameLaunch("hash_rush_mining_convoy", window.location.hostname)}>OPEN ↗</a>
          <button type="button" onClick={toggleFullscreen} aria-label={fullscreenActive ? "Exit fullscreen" : "Enter fullscreen"}>⛶</button>
        </div>
      </div>
      <div className="hashorbit-embed">
        <iframe
          src={HASH_RUSH_URL}
          title="HASH RUSH: Mining Convoy"
          allow="autoplay; fullscreen"
          allowFullScreen
          loading="lazy"
        />
      </div>
    </div>
  );
}
