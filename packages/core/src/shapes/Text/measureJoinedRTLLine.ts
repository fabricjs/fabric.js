const MAX_RUN_LENGTH = 256;

/**
 * Caret stops of a single shaped run, in canvas coordinates. A range on the
 * full text follows ligatures and the joining forms used by the browser.
 */
function measureRun(
  range: Range,
  text: Text,
  chars: string[],
  value: string,
  width: number,
): number[] | undefined {
  text.data = value;
  const caret = (offset: number) => {
    range.setStart(text, offset);
    range.collapse(true);
    return range.getBoundingClientRect();
  };
  const start = caret(0),
    end = caret(value.length);
  // The DOM range is in screen coordinates. Project onto the run's baseline
  // to remove any zoom or CSS transform on the document.
  const dx = end.x - start.x,
    dy = end.y - start.y;
  const lengthSquared = dx * dx + dy * dy;
  if (!lengthSquared) {
    return;
  }
  const stops = [0];
  let offset = 0;
  for (let i = 0; i < chars.length - 1; i++) {
    offset += chars[i].length;
    const bounds = caret(offset);
    const distance =
      (width * ((bounds.x - start.x) * dx + (bounds.y - start.y) * dy)) /
      lengthSquared;
    if (distance < stops[i] || distance > width) {
      return;
    }
    stops.push(distance);
  }
  stops.push(width);
  return stops;
}

export function measureJoinedRTLLine(
  ctx: CanvasRenderingContext2D,
  line: string[],
  font: string,
): number[] | undefined {
  const doc = ctx.canvas.ownerDocument;
  const range = doc?.createRange?.();
  if (
    !doc?.body ||
    !range ||
    typeof range.getBoundingClientRect !== 'function'
  ) {
    return;
  }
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
  // Querying every caret on a long DOM text node is quadratic. Shape long
  // lines a word at a time, keeping joined letters together.
  const runs: string[][] = [[]];
  for (const char of line) {
    if (line.length > MAX_RUN_LENGTH && char === ' ') {
      runs.push([]);
    } else {
      const run = runs[runs.length - 1];
      run.push(char);
      if (run.length > MAX_RUN_LENGTH) {
        return;
      }
    }
  }
  const host = doc.createElement('span');
  host.style.cssText =
    'all:initial;position:fixed;left:0;top:0;visibility:hidden;pointer-events:none;';
  host.setAttribute('aria-hidden', 'true');
  // The measuring text should not inherit the page's span rules or appear
  // as editable canvas content in the surrounding document.
  const span = host
    .attachShadow({ mode: 'closed' })
    .appendChild(doc.createElement('span'));
  span.style.cssText =
    'display:inline-block;white-space:pre;direction:rtl;unicode-bidi:isolate;';
  span.style.font = font;
  const text = span.appendChild(doc.createTextNode(''));
  doc.body.appendChild(host);
  ctx.save();
  try {
    ctx.font = font;
    ctx.direction = 'rtl';
    const fullWidth = ctx.measureText(value).width;
    const spaceWidth = ctx.measureText(' ').width;
    const cache = new Map<string, number[]>();
    const positions = [0];
    let width = 0;
    for (const [i, run] of runs.entries()) {
      if (i > 0) {
        width += spaceWidth;
        positions.push(width);
      }
      if (!run.length) {
        continue;
      }
      const key = run.join('\0');
      let stops = cache.get(key);
      if (!stops) {
        const word = run.join('');
        stops = measureRun(range, text, run, word, ctx.measureText(word).width);
        if (!stops) {
          return;
        }
        cache.set(key, stops);
      }
      for (let j = 1; j < stops.length; j++) {
        positions.push(width + stops[j]);
      }
      width += stops[stops.length - 1];
    }
    // Some fonts shape across spaces. Keep the existing layout if separating
    // their words changed the advance of the visible line.
    if (Math.abs(width - fullWidth) > 1) {
      return;
    }
    positions[positions.length - 1] = fullWidth;
    return positions;
  } finally {
    ctx.restore();
    host.remove();
  }
}
