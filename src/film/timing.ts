/** The opening's length in scenes: the street, the foyer, the hall, the screen all around, the whole name, the white. */
export const DOORS = 1, PORTAL = 3.3, CUT = 4.12, NAME = 5.05, WHITE = 5.72, FILM_END = 5.93;

/** A piece in the foyer makes its entrance while the visitor is between these distances from it, in metres. */
export const COMES = 7.6, STANDS = 4.6;

/** One steady walk, a little slower among the pieces, in front of the screen and while the name is read. */
export const speedAt = (at: number) => 0.32 * (at < 0.25 ? 0.6 + at * 2.4 : at > DOORS + 0.2 && at < PORTAL ? 0.88 : at > PORTAL && at < CUT ? 0.8 : at > NAME - 0.1 && at < NAME + 0.3 ? 0.85 : 1.05);

/** The picture follows this far behind the walk, in seconds, measured in the browser. */
const BEHIND = 0.16, STEP = 0.01, passed = [BEHIND];
for (let at = 0; at < FILM_END; at += STEP) passed.push(passed[passed.length - 1] + STEP / speedAt(at + STEP / 2));
/** When a moment of the opening is seen, in seconds of its own sound. scripts/cinema/sound.ts sets every sound by this. */
export const secondsAt = (at: number) => { const i = Math.max(0, Math.min(passed.length - 1.001, at / STEP)), n = Math.floor(i); return passed[n] + (passed[n + 1] - passed[n]) * (i - n); };
/** Where the sound has to be while the walk is at `at`: what is heard then belongs to what is seen then, not to what the picture has yet to reach. */
export const soundAt = (at: number) => secondsAt(at) - BEHIND;
