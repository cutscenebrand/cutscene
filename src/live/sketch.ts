/** A small drawing. Kept apart from the 3D, so flat pictures of products do not download it. */
export const sketch = (width: number, height: number, draw: (g: CanvasRenderingContext2D) => void, /** Its pixels will be read back. */ read = false) => {
  const canvas = document.createElement("canvas");
  canvas.width = width; canvas.height = height;
  draw(canvas.getContext("2d", { willReadFrequently: read })!);
  return canvas;
};
