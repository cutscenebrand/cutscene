import title from "../titles/breaking-bad";
import type { WorldSet } from "../types";

/** One plain colour behind a product on its own page, the same for every film. */
const SKY = "#bce0f6";

export default {
  title,
  air: { color: SKY, near: 60, far: 90 },
  light: { fill: ["#ffffff", "#d9ecf8", 1.7], key: ["#ffffff", 3.6, [-3.4, 5.5, 6.5]] },
  rim: "#ffffff", wind: 0.1, hand: 0.25,
  lens: { blur: 0, bloom: 0.2, vignette: 0, contact: 0 },
  spot: () => ({ at: [0, 5.2, 0] }),
  shot: (_i, _n, narrow) => ({ eye: [0, 3.5, narrow ? 9.8 : 7.6], aim: [0, 3.4, 0] }),
  build() {},
} satisfies WorldSet;
