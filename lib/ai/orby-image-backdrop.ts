/**
 * Repaints the generated picture's backdrop (white, cream or a pale colour
 * wash connected to the borders) in the board colour, so the drawing looks
 * made directly on the whiteboard. Flood fill from the edges: interior whites
 * (highlights inside the subject) are kept.
 */
export function removeBackdrop(context: Pick<CanvasRenderingContext2D, "getImageData" | "putImageData">, width: number, height: number, board: [number, number, number]) {
  const image = context.getImageData(0, 0, width, height);
  const data = image.data;
  // Reference backdrop colour: median of the border pixels.
  const samples: number[][] = [];
  for (let x = 0; x < width; x += Math.max(1, Math.floor(width / 60))) {
    for (const y of [0, height - 1]) { const i = (y * width + x) * 4; samples.push([data[i], data[i + 1], data[i + 2]]); }
  }
  for (let y = 0; y < height; y += Math.max(1, Math.floor(height / 45))) {
    for (const x of [0, width - 1]) { const i = (y * width + x) * 4; samples.push([data[i], data[i + 1], data[i + 2]]); }
  }
  const median = [0, 1, 2].map((channel) => samples.map((sample) => sample[channel]).sort((a, b) => a - b)[Math.floor(samples.length / 2)]);
  const isBackdrop = (i: number) => {
    const r = data[i], g = data[i + 1], b = data[i + 2];
    const light = r + g + b > 600 && Math.max(r, g, b) - Math.min(r, g, b) < 46;
    const nearRef = Math.abs(r - median[0]) + Math.abs(g - median[1]) + Math.abs(b - median[2]) < 54;
    return light || nearRef;
  };
  const visited = new Uint8Array(width * height);
  const stack: number[] = [];
  for (let x = 0; x < width; x += 1) stack.push(x, (height - 1) * width + x);
  for (let y = 0; y < height; y += 1) stack.push(y * width, y * width + width - 1);
  while (stack.length) {
    const p = stack.pop()!;
    if (visited[p]) continue;
    visited[p] = 1;
    const i = p * 4;
    if (!isBackdrop(i)) continue;
    data[i] = board[0]; data[i + 1] = board[1]; data[i + 2] = board[2];
    const x = p % width;
    if (x > 0) stack.push(p - 1);
    if (x < width - 1) stack.push(p + 1);
    if (p >= width) stack.push(p - width);
    if (p < width * (height - 1)) stack.push(p + width);
  }
  context.putImageData(image, 0, 0);
}
