export interface PlacementBox {
  left: number;
  top: number;
  right: number;
  bottom: number;
}

/** Keep the two placement actions near their ghost without covering fixed HUD controls. */
export function floatingPlacementPosition(
  area: PlacementBox,
  protectedBoxes: readonly PlacementBox[],
  point: { x: number; y: number },
) {
  const width = 98; // Two 44px buttons and their 10px gap.
  const height = 44;
  const gap = 8;
  if (area.right - area.left < width || area.bottom - area.top < height) return null;
  const clamp = (n: number, low: number, high: number) => Math.max(low, Math.min(n, high));
  const preferredLeft = clamp(point.x - width / 2, area.left, area.right - width);
  const preferredTop = clamp(point.y + 18, area.top, area.bottom - height);
  const fits = (left: number, top: number) =>
    left >= area.left &&
    top >= area.top &&
    left + width <= area.right &&
    top + height <= area.bottom &&
    !protectedBoxes.some(
      (box) =>
        left < box.right + gap &&
        left + width > box.left - gap &&
        top < box.bottom + gap &&
        top + height > box.top - gap,
    );
  if (fits(preferredLeft, preferredTop)) return { x: preferredLeft + width / 2, y: preferredTop };

  // Every usable rectangular region has an edge at a safe-area boundary or
  // at a protected HUD edge. Test just those edges and the preferred position.
  const xs = [
    preferredLeft,
    area.left,
    area.right - width,
    ...protectedBoxes.flatMap((box) => [box.right + gap, box.left - width - gap]),
  ];
  const ys = [
    preferredTop,
    area.top,
    area.bottom - height,
    ...protectedBoxes.flatMap((box) => [box.bottom + gap, box.top - height - gap]),
  ];
  let best: { x: number; y: number; distance: number } | null = null;
  for (const left of xs)
    for (const top of ys) {
      if (!fits(left, top)) continue;
      const distance = (left - preferredLeft) ** 2 + (top - preferredTop) ** 2;
      if (!best || distance < best.distance) best = { x: left + width / 2, y: top, distance };
    }
  return best && { x: best.x, y: best.y };
}
