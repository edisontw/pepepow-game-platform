"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import RunnerGame from "@/games/runner/RunnerGame";
import PetMatchingGame from "@/games/pet-matching/PetMatchingGame";
import PlantDefenseGame from "@/games/plant-defense/PlantDefenseGame";
import IdlePetMiningGame from "@/games/idle-pet-mining/IdlePetMiningGame";
import ExplorationGame from "@/games/blockscape-3d/ExplorationGame";
import CardBattlerGame from "@/games/node-tactics/CardBattlerGame";
import BlockDropGame from "@/games/block-drop/BlockDropGame";
import HashOrbitGame from "@/games/hash-orbit/HashOrbitGame";
import HashRushGame from "@/games/hash-rush/HashRushGame";
import { trackGameLaunch } from "@/lib/analytics";

const games = [
  { id: "01", analyticsName: "auto_shooting_runner", hash: "play-game", title: "Auto-Shooting Runner", short: "Runner", genre: "ACTION", time: "ENDLESS", controls: "WASD · ARROWS · DRAG", component: <RunnerGame /> },
  { id: "02", analyticsName: "pet_matching", hash: "play-pet-match", title: "Pet Matching", short: "Pet Match", genre: "PUZZLE", time: "ENDLESS", controls: "TAP / CLICK", component: <PetMatchingGame /> },
  { id: "03", analyticsName: "plant_defense", hash: "play-plant-defense", title: "Plant Defense", short: "Defense", genre: "STRATEGY", time: "ENDLESS", controls: "TAP / CLICK", component: <PlantDefenseGame /> },
  { id: "04", analyticsName: "idle_pet_mining", hash: "play-idle-pet", title: "Idle Pet & Mining", short: "Pet & Mine", genre: "IDLE", time: "OPEN ENDED", controls: "TAP / CLICK", component: <IdlePetMiningGame /> },
  { id: "05", analyticsName: "blockscape_3d", hash: "play-3d-world", title: "Blockscape 3D", short: "Blockscape", genre: "EXPLORE", time: "5–10 MIN", controls: "WASD · ARROWS", component: <ExplorationGame /> },
  { id: "06", analyticsName: "node_tactics", hash: "play-card-battler", title: "Node Tactics", short: "Tactics", genre: "TACTICAL ROGUELITE", time: "8–15 MIN", controls: "TAP / CLICK", component: <CardBattlerGame /> },
  { id: "07", analyticsName: "pepepow_block_drop", hash: "play-block-drop", title: "PEPEPOW Block Drop", short: "Block Drop", genre: "PUZZLE", time: "ENDLESS", controls: "KEYS · SWIPE · TAP", component: <BlockDropGame /> },
  { id: "08", analyticsName: "hash_orbit_gravity_run", hash: "play-hash-orbit", title: "HASH ORBIT: Gravity Run", short: "Hash Orbit", genre: "PHYSICS", time: "10–15 MIN", controls: "TAP · DRAG · ARROWS", component: <HashOrbitGame /> },
  { id: "09", analyticsName: "hash_rush_mining_convoy", hash: "play-hash-rush", title: "HASH RUSH: Mining Convoy", short: "Hash Rush", genre: "ACTION SURVIVAL", time: "10–15 MIN", controls: "WASD · SPACE · TOUCH", component: <HashRushGame /> },
] as const;

const descriptions: Record<string, string> = {
  "01": "Move freely through the lower combat zone, auto-fire, stack weapon upgrades and survive an endless run. Three lives are real; each level has three mini-bosses before the Core Fortress.",
  "02": "Match identical PEPEPOW miners through paths with no more than two turns. Clear each board to enter the next level in an endless run as the timer, character mix and hints gradually get tougher.",
  "03": "Build a PEPEPOW crystal defense with miners, plants and crystal barriers. Clear five waves and a Node Breaker to enter the next stage; stages continue forever and grow harder as you climb.",
  "04": "Mine HASH and raise Glowtail, an original luminous cave pet that grows, changes gear, wanders and reacts as it levels. Upgrade the fictional rig, unlock short expeditions and collect finds; progress saves on this device.",
  "05": "Explore five distinct PEPEPOW zones in an endless run. Recover relics, evade three ghost types, use Pulse Cores and choose an upgrade after every Node Gate.",
  "06": "Build the network. Break the enemy chain. Spend 3 AP to deploy, move, attack and control linked Nodes across six changing objectives, then shape a new build with roguelite upgrades.",
  "07": "Stack classic falling blocks in Classic Mode or stay at Level 1 in Relax Mode, where animated bombs clear a 3×3 blast area and the three columns above it. Play with keyboard, touch gestures or mobile controls.",
  "08": "Clear ten sectors of increasing difficulty. Plot short flights around red patrol drones, moving comets and gravity wells to collect every crystal and reach the exit gate. Shields return when you collect a crystal.",
  "09": "Escort the crystal convoy through four hostile sectors. Move to dodge threats, collect ore, choose route upgrades and use Frost Nova while attacks and emergency pulses fire automatically.",
};

export default function ArcadeSwitcher() {
  const [active, setActive] = useState(0);
  const game = games[active];

  const selectGame = useCallback((index: number, updateHash = true) => {
    setActive(index);
    if (updateHash) {
      history.replaceState(null, "", `#${games[index].hash}`);
      trackGameLaunch(games[index].analyticsName, window.location.hostname);
    }
    requestAnimationFrame(() => {
      (games[index].id === "08" || games[index].id === "09" ? document.querySelector(".hashorbit-shell") : document.getElementById("play"))?.scrollIntoView({ behavior: "smooth", block: "start" });
      document.getElementById(`arcade-tab-${games[index].id}`)?.scrollIntoView({ behavior: "smooth", block: "nearest", inline: "center" });
    });
  }, []);

  useEffect(() => {
    const syncHash = () => {
      const hash = window.location.hash.slice(1);
      const index = games.findIndex((entry) => entry.hash === hash);
      if (index >= 0) selectGame(index, false);
    };
    syncHash();
    window.addEventListener("hashchange", syncHash);
    return () => window.removeEventListener("hashchange", syncHash);
  }, [selectGame]);

  const next = useMemo(() => (active + 1) % games.length, [active]);
  const previous = useMemo(() => (active - 1 + games.length) % games.length, [active]);

  const handleTabKey = (event: React.KeyboardEvent<HTMLButtonElement>, index: number) => {
    let target = index;
    if (event.key === "ArrowRight") target = (index + 1) % games.length;
    else if (event.key === "ArrowLeft") target = (index - 1 + games.length) % games.length;
    else if (event.key === "Home") target = 0;
    else if (event.key === "End") target = games.length - 1;
    else return;

    event.preventDefault();
    selectGame(target);
    requestAnimationFrame(() => document.getElementById(`arcade-tab-${games[target].id}`)?.focus());
  };

  return (
    <section className="arcade-stage section" id="play" aria-label="PEPEPOW Arcade player">
      <div className="arcade-switcher">
        <div className="arcade-switcher-label"><span>NOW PLAYING</span><strong>{game.id} / {String(games.length).padStart(2, "0")}</strong></div>
        <div className="arcade-tabs" role="tablist" aria-label="Choose a game">
          {games.map((entry, index) => (
            <button
              key={entry.id}
              id={`arcade-tab-${entry.id}`}
              type="button"
              role="tab"
              aria-selected={active === index}
              aria-controls="arcade-game-panel"
              tabIndex={active === index ? 0 : -1}
              className={active === index ? "active" : ""}
              onClick={() => selectGame(index)}
              onKeyDown={(event) => handleTabKey(event, index)}
            >
              <b>{entry.id}</b><span>{entry.short}</span>
            </button>
          ))}
        </div>
      </div>

      <div className="arcade-heading">
        <div>
          <span className="section-kicker">GAME {game.id} · {game.genre}</span>
          <h2>{game.title}</h2>
        </div>
        <p>{descriptions[game.id]}</p>
      </div>

      <div className="arcade-meta" aria-label="Current game information">
        <span><small>TYPE</small><strong>{game.genre}</strong></span>
        <span><small>SESSION</small><strong>{game.time}</strong></span>
        <span><small>CONTROLS</small><strong>{game.controls}</strong></span>
        <span><small>BUILD</small><strong>PLAYABLE</strong></span>
      </div>

      <div
        className="arcade-game"
        id="arcade-game-panel"
        role="tabpanel"
        aria-labelledby={`arcade-tab-${game.id}`}
      >
        <span id={game.hash} className="arcade-anchor" aria-hidden="true" />
        {game.component}
      </div>

      <div className="arcade-pager" aria-label="Switch games">
        <button type="button" onClick={() => selectGame(previous)}>← <span>PREV</span><strong>{games[previous].short}</strong></button>
        <a href="#top">TOP ↑</a>
        <button type="button" onClick={() => selectGame(next)}><span>NEXT</span><strong>{games[next].short}</strong> →</button>
      </div>
    </section>
  );
}
