import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { Canvas } from '../canvas/Canvas';
import type { Pattern } from '../Pattern';
import { Path } from '../shapes/Path';
import { createCanvasElement } from '../util/misc/dom';
import type { TSimplePathData } from '../util/path/typedefs';
import { PatternBrush } from './PatternBrush';

describe('PatternBrush', () => {
  let brush: PatternBrush;
  const points: TSimplePathData = [
    ['M', 10, 20],
    ['L', 110, 80],
  ];

  beforeEach(() => {
    const canvas = new Canvas();
    vi.spyOn(canvas, 'getRetinaScaling').mockReturnValue(1.5);
    brush = new PatternBrush(canvas);
  });

  afterEach(async () => {
    await brush.canvas.dispose();
  });

  it('keeps the dot spacing and origin through JSON and SVG at fractional pixel ratios', async () => {
    const path = brush.createPath(points);
    const restored = await Path.fromObject(path.toObject());
    const scale = 25 / 38;
    for (const { stroke } of [path, restored]) {
      expect(stroke).toMatchObject({
        source: { width: 38, height: 38 },
        offsetX: -10,
        offsetY: -20,
        patternTransform: [scale, 0, 0, scale, 0, 0],
      });
    }
    expect(restored.toSVG()).toContain(
      'width="38" height="38" patternTransform="matrix(0.6579 0 0 0.6579 0 0)"',
    );
  });

  it('keeps the pixel size of custom tiles', () => {
    const tile = createCanvasElement();
    tile.width = tile.height = 12;
    brush.getPatternSrc = () => tile;
    const custom = brush.createPath(points).stroke as Pattern;
    expect(custom.source).toBe(tile);
    expect(custom.patternTransform).toBeUndefined();
    brush.source = createCanvasElement();
    const explicit = brush.createPath(points).stroke as Pattern;
    expect(explicit.source).toBe(brush.source);
    expect(explicit.patternTransform).toBeUndefined();
  });
});
