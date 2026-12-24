import type { Lens } from "../film/Cinema";
import type { Site, V3 } from "./site";

export interface Shot {
  eye: V3;
  aim: V3;
  /** Tilts the horizon, in radians. */
  roll?: number;
}

/** A film's place: what it is built of, where its products hang and how the camera moves through it. */
export interface WorldSet {
  /** The film's name, as letter outlines. */
  title: readonly string[];
  /** Called before anything is measured: the place may spread out for a tall window. */
  fit?(narrow: boolean): void;
  /** Colour of the air, and from where to where it swallows things. */
  air: { color: string; near: number; far: number };
  light: {
    /** Light from above, light from below, strength. */
    fill: [above: string, below: string, power: number];
    /** The lamp on the product in front: colour, strength, and where it stands from the product. */
    key: [color: string, power: number, from: V3];
  };
  /** Open air: one sun over the whole place instead of a lamp on each piece. Colour, strength, and where it stands. */
  sun?: [color: string, power: number, from: V3];
  /** Colour that catches the edges of the cloth. */
  rim: string;
  lens?: Partial<Lens>;
  build(site: Site): void;
  /** Where product `i` hangs, from 1. The point is where its hook sits. */
  spot(i: number, n: number, narrow: boolean): { at: V3; turn?: number; size?: number; flip?: boolean };
  /** What the camera sees at stop `i`: 0 is the title, 1 to n the products, n + 1 the way out, and past it the world's `after` stops, which are indoors. */
  shot(i: number, n: number, narrow: boolean): Shot;
  /** Bends the way from stop `i` to the next one through this point. */
  via?(i: number, n: number, narrow: boolean): V3 | undefined;
  /** How far behind its place the camera starts on a phone, 0.12 if not said. 0 in rooms with a wall right behind it. */
  pull?: number;
  /** How much the camera breathes, 1 is a calm hand. */
  hand?: number;
  /** How hard the air pulls at the cloth. */
  wind?: number;
  /** Colours of the hanger: its wood and its wire. */
  hanger?: [wood: string, wire: string];
  /** What the hanger's hook holds on to: a chain, a thread, a rope. Drawn around the hook point. */
  holder?(site: Site, i: number): void;
}
