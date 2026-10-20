export const SONG_START_SECONDS = 6;
export const SONG_FADE_OUT_MS = 700;
export const SONG_FADE_IN_MS = 900;
export const AUTO_SWITCH_COOLDOWN_MS = 1500;

export function wait(ms: number): Promise<void> {
  return new Promise((resolve) => window.setTimeout(resolve, ms));
}
