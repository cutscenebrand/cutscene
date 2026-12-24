import { useMemo } from "react";
import * as THREE from "three";

/** Reads a title outline ("M..L..Q..C..Z", 100 units to the em) into letter shapes. */
export function toShapes(outline: string) {
  const path = new THREE.ShapePath();
  for (const [, letter, numbers] of outline.matchAll(/([MLQCZ])([^MLQCZ]*)/g)) {
    const n = numbers ? numbers.split(",").map(Number) : [];
    if (letter === "M") path.moveTo(n[0], n[1]);
    else if (letter === "L") path.lineTo(n[0], n[1]);
    else if (letter === "Q") path.quadraticCurveTo(n[0], n[1], n[2], n[3]);
    else if (letter === "C") path.bezierCurveTo(n[0], n[1], n[2], n[3], n[4], n[5]);
  }
  return path.toShapes();
}

export interface Word {
  geometry: THREE.BufferGeometry;
  width: number;
  height: number;
}

/** A word cut out of a thick slab, its bottom-left corner at the origin. */
export function buildWord(outline: string, curveSegments: number): Word {
  const geometry = new THREE.ExtrudeGeometry(toShapes(outline), {
    depth: 22, bevelEnabled: true, bevelThickness: 1.4, bevelSize: 0.9, bevelSegments: 2, curveSegments,
  });
  geometry.computeBoundingBox();
  const box = geometry.boundingBox!;
  geometry.translate(-box.min.x, -box.min.y, -box.max.z);
  return { geometry, width: box.max.x - box.min.x, height: box.max.y - box.min.y };
}

export interface Letter {
  geometry: THREE.BufferGeometry;
  /** Middle of the letter, measured from the start of the word. */
  x: number;
}

/** The same word as separate letters, so each can move on its own. Every letter turns around the middle of its foot. */
export function buildLetters(outline: string, curveSegments: number) {
  const letters = toShapes(outline).map((shape) => {
    const geometry = new THREE.ExtrudeGeometry(shape, { depth: 22, bevelEnabled: true, bevelThickness: 1.4, bevelSize: 0.9, bevelSegments: 2, curveSegments });
    geometry.computeBoundingBox();
    return { geometry, box: geometry.boundingBox! };
  }).sort((a, b) => a.box.min.x - b.box.min.x);
  const left = Math.min(...letters.map((l) => l.box.min.x)), right = Math.max(...letters.map((l) => l.box.max.x));
  const low = Math.min(...letters.map((l) => l.box.min.y)), high = Math.max(...letters.map((l) => l.box.max.y));
  return {
    width: right - left, height: high - low, low,
    letters: letters.map(({ geometry, box }): Letter => {
      const middle = (box.min.x + box.max.x) / 2, depth = box.max.z;
      geometry.translate(-middle, -low, -depth);
      return { geometry, x: middle - left };
    }),
  };
}

export const useLetters = (outlines: readonly string[], detail: number) =>
  useMemo(() => outlines.map((outline) => buildLetters(outline, detail)), [outlines, detail]);

export const useWords = (outlines: readonly string[], detail: number) =>
  useMemo(() => outlines.map((outline) => buildWord(outline, detail)), [outlines, detail]);
