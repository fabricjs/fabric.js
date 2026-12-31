import { describe, expect, it } from 'vitest';
import { isJSDOM } from '../../../../vitest.extend';
import { FabricImage } from '../shapes/Image';
import { createCanvasElementFor } from '../util/misc/dom';
import { BlendImage } from './BlendImage';
import { Canvas2dFilterBackend } from './Canvas2dFilterBackend';
import { WebGLFilterBackend } from './WebGLFilterBackend';

const size = { width: 2, height: 1 };

const createSource = (...colors: string[]) => {
  const canvas = createCanvasElementFor(size);
  const ctx = canvas.getContext('2d')!;
  colors.forEach((color, x) => {
    ctx.fillStyle = color;
    ctx.fillRect(x, 0, 1, 1);
  });
  return canvas;
};

const original = [200, 100, 50, 255];

describe.each([
  ['2d', Canvas2dFilterBackend],
  ['webgl', WebGLFilterBackend],
] as const)('BlendImage with the %s backend', (name, Backend) => {
  // the second pixel of the blended image is transparent
  it.skipIf(name === 'webgl' && isJSDOM()).each([
    ['multiply', 0, original, original],
    ['multiply', 0.4, [136, 76, 46, 255], [200, 100, 50, 153]],
    ['multiply', 1, [40, 40, 40, 255], [0, 0, 0, 0]],
    ['mask', 0, original, original],
    ['mask', 0.4, original, [200, 100, 50, 153]],
    ['mask', 1, original, [0, 0, 0, 0]],
  ] as const)('%s with alpha %d', (mode, alpha, opaque, transparent) => {
    const image = new FabricImage(createSource('rgb(51,102,204)'));
    const filter = new BlendImage({ image, mode, alpha });
    const target = createCanvasElementFor(size);

    expect(filter.isNeutralState()).toBe(alpha === 0);

    new Backend().applyFilters(
      [filter],
      createSource('rgb(200,100,50)', 'rgb(200,100,50)'),
      size.width,
      size.height,
      target,
    );

    const { data } = target.getContext('2d')!.getImageData(0, 0, 2, 1);
    expect(Array.from(data)).toEqual([...opaque, ...transparent]);
  });
});
