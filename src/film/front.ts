export interface Front { /** Pixels a metre takes on the building's front. */ k: number; /** Where the middle of its door meets the street, in pixels. */ x: number; y: number }
/** Where the whole front of the cinema fits in a window of this size. Worked out in index.html, which needs it before the site's code is here. */
export const frontOf = (width: number, height: number, tall: boolean): Front => (window as any).__front(width, height, tall);
/** The first picture, laid so that it lies exactly under the scene. */
export const frontStill = (tall: boolean): { left: string; top: string; width: string; maxWidth: string; position: "absolute" } => (window as any).__still(tall);
