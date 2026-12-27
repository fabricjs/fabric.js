import { describe, expect, it, vi } from 'vitest';
import { createCanvasElementFor } from '../util/misc/dom';
import { Canvas2dFilterBackend } from './Canvas2dFilterBackend';
import { Invert } from './Invert';

describe('Canvas2dFilterBackend', () => {
  it('preserves the original pixels with a single canvas read', () => {
    const source = createCanvasElementFor({ width: 1, height: 1 });
    source.getContext('2d')!.fillRect(0, 0, 1, 1);
    const target = createCanvasElementFor(source);
    const read = vi.spyOn(target.getContext('2d')!, 'getImageData');

    const state = new Canvas2dFilterBackend().applyFilters(
      [new Invert()],
      source,
      1,
      1,
      target,
    );

    expect(read).toHaveBeenCalledTimes(1);
    expect(Array.from(state!.originalImageData!.data)).toEqual([0, 0, 0, 255]);
    expect(Array.from(state!.imageData.data)).toEqual([255, 255, 255, 255]);
  });

  it('keeps the source pixels when filtering a canvas in place', () => {
    const canvas = createCanvasElementFor({ width: 1, height: 1 });
    const ctx = canvas.getContext('2d')!;
    ctx.fillRect(0, 0, 1, 1);

    new Canvas2dFilterBackend().applyFilters(
      [new Invert()],
      canvas,
      1,
      1,
      canvas,
    );

    expect(Array.from(ctx.getImageData(0, 0, 1, 1).data)).toEqual([
      255, 255, 255, 255,
    ]);
  });
});
