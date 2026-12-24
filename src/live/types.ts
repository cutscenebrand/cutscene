import type * as THREE from "three";

/** What an object knows about its box on the page in this frame. */
export interface Pose {
  /** 0 to 1: a mouse is over it, or on phones it is passing the middle of the screen. */
  hover: number;
  /** Pointer inside the box, -1 to 1, y up. */
  px: number;
  py: number;
  /** How fast the box is moving on screen, in boxes per second. */
  vx: number;
  vy: number;
  /** A hand passing by: sideways push, signed. */
  hand: number;
  time: number;
  dt: number;
  /** Seconds since it first showed. */
  age: number;
}

export interface LiveObject {
  root: THREE.Object3D;
  /** What it stands on, which stays behind when it is lifted off. */
  stage?: THREE.Object3D;
  /** Size the box has to show, in scene units. */
  width: number;
  height: number;
  /** Returns true while something is still moving. */
  move(pose: Pose): boolean;
  dispose(): void;
  /** For large scenes: their own scene and camera, and the visitor's hand. */
  scene?: THREE.Scene;
  aim?(camera: THREE.PerspectiveCamera, aspect: number): void;
  /** "grab": it follows the finger and the page must stay still. "tap": it only answers a tap, scrolling goes on. */
  press?(ray: THREE.Raycaster): "grab" | "tap" | false;
  drag?(ray: THREE.Raycaster): void;
  release?(tapped: boolean): void;
}

export interface Kit {
  environment: THREE.Texture;
  anisotropy: number;
  mobile: boolean;
}

export const BLUE = "#3a86ff", DARK = "#1b272d", SKY = "#bce0f6", MIST = "#eceef0", WHITE = "#ffffff";
