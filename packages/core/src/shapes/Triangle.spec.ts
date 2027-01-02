import { describe, expect, it } from 'vitest';
import { Group } from './Group';
import { Triangle } from './Triangle';

describe('Triangle', () => {
  it('keeps the miter joins inside the centered cache', () => {
    const triangle = new Triangle({
      width: 100,
      height: 100,
      stroke: 'red',
      strokeWidth: 100,
    });

    // The top miter extends 50 * sqrt(5) above the apex. The base
    // corners extend 25 * (1 + sqrt(5)) to either side.
    const dims = triangle._getCacheCanvasDimensions();
    expect(dims.height / 2).toBeGreaterThanOrEqual(50 + 50 * Math.sqrt(5));
    expect(dims.width / 2).toBeGreaterThanOrEqual(50 + 25 * (1 + Math.sqrt(5)));

    triangle.set({ scaleX: 2, strokeUniform: true });
    const scaled = triangle._getCacheCanvasDimensions();
    expect(scaled.width / 2).toBeGreaterThanOrEqual(
      100 + 50 * (1 + Math.SQRT2),
    );

    triangle.set({ strokeMiterLimit: 1 });
    const limited = triangle._getCacheCanvasDimensions();
    triangle.set({ strokeLineJoin: 'bevel' });
    expect(limited).toEqual(triangle._getCacheCanvasDimensions());
  });

  it('keeps the background inside the cache when a group scales a uniform stroke', () => {
    const triangle = new Triangle({
      width: 100,
      height: 100,
      stroke: 'red',
      strokeWidth: 100,
      strokeUniform: true,
      backgroundColor: 'blue',
    });
    const group = new Group([triangle], {
      objectCaching: false,
      scaleX: 3,
      scaleY: 3,
    });

    const dims = triangle._getCacheCanvasDimensions();
    expect(dims.width).toBeGreaterThanOrEqual(600);
    expect(dims.height).toBeGreaterThanOrEqual(600);
    group.dispose();
  });
});
