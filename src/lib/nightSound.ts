/** Whether the visitor wants the opening's sound. */
const KEY = "cutscene_sound";
export const soundOn = () => { try { return localStorage.getItem(KEY) !== "off"; } catch { return true; } };
export const keepSound = (on: boolean) => { try { localStorage.setItem(KEY, on ? "on" : "off"); } catch { /* private window */ } };
