const TATWEEL = '\u0640';
// Tolerance for subpixel rounding in the three Canvas measurements.
const EPSILON = 0.05;

function measureWord(ctx: CanvasRenderingContext2D, chars: string[]) {
  const word = chars.join('');
  const width = (text: string) => ctx.measureText(text).width;
  const total = width(word);
  const extension = width(TATWEEL);
  const stops = [0];
  let offset = 0;
  for (let i = 1; i < chars.length; i++) {
    offset += chars[i - 1].length;
    const before = word.slice(0, offset);
    const after = word.slice(offset);
    // Splitting at a joined boundary changes the shapes on both sides.
    // Tatweel keeps the letters connected. Subtract its own advance.
    const joined = width(before + TATWEEL) - extension;
    const rest = width(TATWEEL + after) - extension;
    if (Math.abs(joined + rest - total) < EPSILON) {
      stops.push(joined);
      continue;
    }
    const plain = width(before);
    const remaining = width(after);
    // At a break, the suffix keeps its original shape. Subtract it from
    // the full advance so any kerning is included in the first half.
    stops.push(
      Math.abs(joined - plain) < EPSILON ||
        Math.abs(plain + remaining - total) < EPSILON
        ? total - remaining
        : NaN,
    );
  }
  stops.push(total);
  // A ligature can span several graphemes. Divide its advance between
  // them if the canvas cannot measure a split without changing its width.
  let first = 0;
  for (let i = 1; i < stops.length; i++) {
    if (!Number.isFinite(stops[i])) {
      continue;
    }
    if (stops[i] < stops[first]) {
      return;
    }
    for (let j = first + 1; j < i; j++) {
      stops[j] =
        stops[first] + ((stops[i] - stops[first]) * (j - first)) / (i - first);
    }
    first = i;
  }
  return stops;
}

export function measureJoinedRTLLine(
  ctx: CanvasRenderingContext2D,
  line: string[],
  font: string,
): number[] | undefined {
  const value = line.join('');
  // Positive grapheme advances cannot represent reordered numeric or Latin runs.
  if (
    !/^[\p{Script_Extensions=Arabic}\p{Mark}\p{Punctuation} \u200C\u200D]+$/u.test(
      value,
    ) ||
    /\p{Number}/u.test(value)
  ) {
    return;
  }
  ctx.save();
  try {
    ctx.font = font;
    ctx.direction = 'rtl';
    const fullWidth = ctx.measureText(value).width;
    const cache = new Map<string, number[]>();
    const positions = [0];
    let advance = 0;
    let from = 0;
    while (from < line.length) {
      let end = from + 1;
      if (line[from] !== ' ') {
        while (end < line.length && line[end] !== ' ') {
          end++;
        }
      }
      // Measuring every prefix and suffix is quadratic in the word length.
      if (end - from > 256) {
        return;
      }
      const chars = line.slice(from, end);
      const key = chars.join('\0');
      let stops = cache.get(key);
      if (!stops) {
        stops = measureWord(ctx, chars);
        if (!stops) {
          return;
        }
        cache.set(key, stops);
      }
      for (let j = 1; j < stops.length; j++) {
        positions.push(advance + stops[j]);
      }
      advance = positions[positions.length - 1];
      from = end;
    }
    // Some fonts shape across spaces. Keep the existing layout if separating
    // their words changed the advance of the visible line.
    if (
      Math.abs(advance - fullWidth) > 1 ||
      fullWidth < positions[positions.length - 2]
    ) {
      return;
    }
    positions[positions.length - 1] = fullWidth;
    return positions;
  } finally {
    ctx.restore();
  }
}
