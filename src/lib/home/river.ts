/** Geometry for the revenue-to-spending river. Heights are CSS pixels. */

export const RIVER_WIDTH = 1000;

export interface Band {
  /** Exactly proportional to dollars. */
  thickness: number;
  /** Band centre where the two sides meet. */
  innerY: number;
  /** Band centre beside its label. */
  outerY: number;
  slotTop: number;
  slotHeight: number;
}

export interface RiverLayout {
  bands: Band[];
  height: number;
  /** Top of the whole budget where the two sides meet. */
  stackTop: number;
}

interface RiverLayoutOptions {
  /** Dollars represented by `stack` pixels. */
  total: number;
  /** Height of the whole budget where the two sides meet. */
  stack: number;
  /** Smallest row a label needs. */
  minSlot: number;
  /** Available height. The layout grows past it if the labels need more. */
  height: number;
  minGap?: number;
}

export function layoutRiver(
  amounts: number[],
  { total, stack, minSlot, height, minGap = 4 }: RiverLayoutOptions,
): RiverLayout {
  const thicknesses = amounts.map((a) => (total > 0 ? (a / total) * stack : 0));
  const slots = thicknesses.map((t) => Math.max(t, minSlot));
  const slotSum = slots.reduce((s, v) => s + v, 0);
  const gaps = Math.max(amounts.length - 1, 1);
  const gap = Math.max(minGap, (height - slotSum) / gaps);
  const used = slotSum + gap * (amounts.length - 1);
  const fullHeight = Math.max(height, used);

  const stackTop = (fullHeight - stack) / 2;
  let inner = stackTop;
  let outer = (fullHeight - used) / 2;
  const bands = thicknesses.map((thickness, i) => {
    const band: Band = {
      thickness,
      innerY: inner + thickness / 2,
      outerY: outer + slots[i] / 2,
      slotTop: outer,
      slotHeight: slots[i],
    };
    inner += thickness;
    outer += slots[i] + gap;
    return band;
  });
  return { bands, height: fullHeight, stackTop };
}

const n = (value: number) => Number(value.toFixed(2));

function curve(from: number, to: number): string {
  const w = RIVER_WIDTH;
  return `C${w * 0.52} ${n(from)} ${w * 0.42} ${n(to)} ${w} ${n(to)}`;
}

/** The band's true area: the hover target and the base wash. */
export function ribbonPath(band: Band): string {
  const half = Math.max(band.thickness, 1) / 2;
  const w = RIVER_WIDTH;
  return [
    `M0 ${n(band.innerY - half)}`,
    curve(band.innerY - half, band.outerY - half),
    `V${n(band.outerY + half)}`,
    `C${w * 0.42} ${n(band.outerY + half)} ${w * 0.52} ${n(band.innerY + half)} 0 ${n(band.innerY + half)}Z`,
  ].join("");
}

/**
 * Engraved hairlines. They sit on one grid across the whole stack, so each line
 * runs unbroken from one side of the river to the other and stands for the same
 * number of dollars. A band thinner than the grid still gets one line.
 */
export function linesPath(band: Band, stackTop: number, pitch = 3): string {
  const top = band.innerY - band.thickness / 2;
  const first = Math.ceil((top - stackTop) / pitch - 0.5);
  const last = Math.ceil((top + band.thickness - stackTop) / pitch - 0.5);
  const starts = Array.from(
    { length: last - first },
    (_, i) => stackTop + (first + i + 0.5) * pitch,
  );
  if (starts.length === 0) starts.push(band.innerY);
  return starts
    .map((y) => `M0 ${n(y)}${curve(y, band.outerY + y - band.innerY)}`)
    .join("");
}
