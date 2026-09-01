"use client";

type GtagWindow = Window & {
  gtag?: (...args: unknown[]) => void;
};

export function trackGameLaunch(gameName: string, destinationHost: string) {
  if (typeof window === "undefined") return;
  (window as GtagWindow).gtag?.("event", "game_launch", {
    game_name: gameName,
    destination_host: destinationHost,
  });
}
