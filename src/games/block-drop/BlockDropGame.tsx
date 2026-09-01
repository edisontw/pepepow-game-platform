"use client";

import { useArcadeFullscreen } from "../../platform/useArcadeFullscreen";
import { trackGameLaunch } from "@/lib/analytics";

const BLOCK_DROP_URL = "https://classic-falling-blocks.edisonhuang.chatgpt.site/";

export default function BlockDropGame() {
  const { shellRef, immersive, fullscreenActive, toggleFullscreen } = useArcadeFullscreen<HTMLDivElement>();

  return (
    <div className={`blockdrop-shell${immersive ? " is-immersive" : ""}`} ref={shellRef}>
      <div className="blockdrop-topbar">
        <div>
          <small>PEPEPOW ARCADE / GAME 07</small>
          <strong>PEPEPOW BLOCK DROP</strong>
        </div>
        <div className="blockdrop-actions">
          <a href={BLOCK_DROP_URL} target="_blank" rel="noreferrer" aria-label="Open PEPEPOW Block Drop in a new tab" onClick={() => trackGameLaunch("pepepow_block_drop", "classic-falling-blocks.edisonhuang.chatgpt.site")}>OPEN ↗</a>
          <button type="button" onClick={toggleFullscreen} aria-label={fullscreenActive ? "Exit fullscreen" : "Enter fullscreen"}>⛶</button>
        </div>
      </div>
      <div className="blockdrop-embed">
        <iframe
          src={BLOCK_DROP_URL}
          title="PEPEPOW Block Drop"
          allow="autoplay; fullscreen"
          allowFullScreen
          loading="lazy"
        />
      </div>
    </div>
  );
}
