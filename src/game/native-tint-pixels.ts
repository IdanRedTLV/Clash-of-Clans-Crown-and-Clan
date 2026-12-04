/** Clamp before filtering, then pack premultiplied, bottom-up bytes for a raw upload. */
export function nativeTintPixels(
  source: Pick<ImageData, 'data' | 'width' | 'height'>,
  multiply: readonly number[],
  add: readonly number[],
): Uint8Array {
  const { data, width, height } = source;
  const output = new Uint8Array(data.length);
  const stride = width * 4;
  const m0 = multiply[0],
    m1 = multiply[1],
    m2 = multiply[2];
  const a0 = add[0] * 255,
    a1 = add[1] * 255,
    a2 = add[2] * 255;
  for (let y = 0; y < height; y++) {
    const srcRow = y * stride;
    const dstRow = (height - 1 - y) * stride;
    for (let x = 0; x < stride; x += 4) {
      const from = srcRow + x;
      const alphaByte = data[from + 3];
      if (alphaByte === 0) continue;
      const to = dstRow + x;
      let c0 = data[from] * m0 + a0;
      if (c0 < 0) c0 = 0;
      else if (c0 > 255) c0 = 255;
      let c1 = data[from + 1] * m1 + a1;
      if (c1 < 0) c1 = 0;
      else if (c1 > 255) c1 = 255;
      let c2 = data[from + 2] * m2 + a2;
      if (c2 < 0) c2 = 0;
      else if (c2 > 255) c2 = 255;
      if (alphaByte === 255) {
        output[to] = Math.round(c0);
        output[to + 1] = Math.round(c1);
        output[to + 2] = Math.round(c2);
        output[to + 3] = 255;
      } else {
        const alpha = alphaByte / 255;
        output[to] = Math.round(c0 * alpha);
        output[to + 1] = Math.round(c1 * alpha);
        output[to + 2] = Math.round(c2 * alpha);
        output[to + 3] = alphaByte;
      }
    }
  }
  return output;
}
