import { beforeAll, expect, it, describe, vi } from 'vitest';
import { FabricImage } from '../shapes/Image';
import { Path } from '../shapes/Path';
import { FabricText } from '../shapes/Text/Text';
import { Rect } from '../shapes/Rect';
import { Pattern } from './Pattern';
import { getFabricDocument } from '../env';
import { StaticCanvas } from '../canvas/StaticCanvas';
import type { SerializedPatternOptions } from './types';
import GrayFloralImage from '../../../../test/fixtures/greyfloral.png';
import { isJSDOM } from '../../../../vitest.extend';

describe('Pattern', () => {
  const IMG_SRC = isJSDOM() ? 'greyfloral.png' : GrayFloralImage;

  async function setSrc(img: HTMLImageElement, src: string) {
    return new Promise((resolve) => {
      img.onload = resolve;
      img.src = src;
    });
  }

  let img: HTMLImageElement;

  beforeAll(async () => {
    img = getFabricDocument().createElement('img');
    await setSrc(img, IMG_SRC);
  });

  function createPattern() {
    return new Pattern({
      source: img,
    });
  }

  it('constructor initializes correctly', () => {
    const pattern = createPattern();
    expect(pattern).toBeInstanceOf(Pattern);
  });

  it('has correct default properties', () => {
    const pattern = createPattern();
    expect(pattern.source).toBe(img);
    expect(pattern.repeat).toBe('repeat');
    expect(pattern.offsetX).toBe(0);
    expect(pattern.offsetY).toBe(0);
    expect(pattern.crossOrigin).toBe('');
  });

  it('converts to object correctly', () => {
    const pattern = createPattern();

    expect(pattern.toObject).toBeTypeOf('function');

    const object = pattern.toObject();

    expect(object.source.indexOf('fixtures/greyfloral.png')).toBeGreaterThan(
      -1,
    );
    expect(object.repeat).toBe('repeat');
    expect(object.offsetX).toBe(0);
    expect(object.offsetY).toBe(0);
    expect(object.patternTransform).toBeNull();
  });

  it('includes custom props in toObject', () => {
    const pattern = createPattern();
    pattern.patternTransform = [1, 0, 0, 2, 0, 0];
    Object.assign(pattern, { id: 'myId' });
    const object = pattern.toObject(['id']);
    expect(object.id).toBe('myId');
    expect(object.patternTransform).toEqual(pattern.patternTransform);
  });

  it('includes crossOrigin in toObject', () => {
    const pattern = new Pattern({
      source: img,
      crossOrigin: 'anonymous',
    });
    const object = pattern.toObject();
    expect(object.crossOrigin).toBe('anonymous');
  });

  it('preserves crossOrigin when creating from object', async () => {
    const patternEnlived = await Pattern.fromObject({
      source: IMG_SRC,
      crossOrigin: 'anonymous',
      type: 'pattern',
    });

    const object = patternEnlived.toObject() as SerializedPatternOptions;
    const patternAgain = await Pattern.fromObject(object);

    expect(patternAgain.crossOrigin).toBe('anonymous');
  });

  it('produces pattern with toLive', () => {
    const pattern = createPattern();
    const canvas = new StaticCanvas(undefined, { enableRetinaScaling: false });
    const patternHTML = canvas.contextContainer.createPattern(img, 'repeat');

    expect(pattern.toLive).toBeTypeOf('function');

    const created = pattern.toLive(canvas.contextContainer);
    expect(created!.toString()).toBe(patternHTML!.toString());

    const ctx = canvas.getContext();
    const size = { width: 100, height: 80 };
    pattern.patternTransform = [1, 2, 3, 4, 5, 6];
    ctx.translate(10, 20);
    const setTransform = vi.fn();
    vi.spyOn(pattern, 'toLive').mockReturnValue({ setTransform });
    pattern.toLiveTransformed(ctx, size, { x: 2, y: 0.5 });
    const { a, b, c, d, e, f } = setTransform.mock.calls[0][0];
    expect([a, b, c, d, e, f]).toEqual([2, 1, 6, 2, -90, -17]);
    pattern.repeat = 'repeat-x';
    expect(pattern.toLiveTransformed(ctx, size)).toBeNull();
    pattern.source = getFabricDocument().createElement('img');
    expect(pattern.toLiveTransformed(ctx, size)).toBeUndefined();
  });

  it('serializes and deserializes correctly with image source', async () => {
    const pattern = createPattern();
    const obj = pattern.toObject() as SerializedPatternOptions;

    // node-canvas doesn't give <img> "src"
    const patternDeserialized = await Pattern.fromObject(obj);

    expect(typeof patternDeserialized.source).toBe('object');
    expect(patternDeserialized.repeat).toBe('repeat');
  });

  it.each([
    ['repeat', 150, 124],
    ['repeat-y', 502, 124],
    ['repeat-x', 150, 502],
    ['no-repeat', 502, 502],
  ] as const)('converts to SVG with %s', (repeat, width, height) => {
    const pattern = new Pattern({ source: img, repeat });
    expect(pattern.toSVG({ width: 500, height: 500 })).toEqualSVG(
      `<pattern id="SVGID_0" patternUnits="userSpaceOnUse" width="${width}" height="${height}" patternTransform="matrix(1 0 0 1 -250 -250)">\n` +
        `<image x="0" y="0" width="150" height="124" xlink:href="${img.src}"></image>\n</pattern>\n`,
    );
  });

  it('applies offsets before the tile transform and limits repeats in tile space', () => {
    const pattern = new Pattern({
      source: img,
      repeat: 'no-repeat',
      offsetX: 43,
      offsetY: -59,
      patternTransform: [2, 0, 0, 2, 7, 9],
    });
    const rect = new Rect({ width: 500, height: 500, fill: pattern });
    const before = pattern.toObject();
    expect(rect.toSVG()).toContain(
      'width="227" height="277" patternTransform="matrix(2 0 0 2 -200 -300)"',
    );
    expect(pattern.toObject()).toEqual(before);
    pattern.patternTransform = [0, 2, -1, 0, 7, 9];
    expect(rect.toSVG()).toContain('width="277" height="576"');
    pattern.patternTransform = [0, 0, 0, 1, 0, 0];
    expect(rect.toSVG()).toContain('width="0" height="0"/>');
  });

  it('keeps shared pattern references local to each object across exports', () => {
    const pattern = new Pattern({ source: img, repeat: 'no-repeat' });
    const before = pattern.toObject(['id']);
    const path = new Path('M 10 20 h 80 v 60 h -80 z', {
      fill: pattern,
      stroke: pattern,
    });
    const image = new FabricImage(img, { stroke: pattern, strokeWidth: 12 });
    const text = new FabricText('A', { fill: pattern });
    const ids = [path, image, text].map((object) => {
      const svg = object.toSVG();
      const id = svg.match(/<pattern id="([^"]+)"/)![1];
      expect(svg.match(/<pattern /g)).toHaveLength(1);
      expect(new Set(svg.match(/url\(#[^)]+\)/g))).toEqual(
        new Set([`url(#${id})`]),
      );
      expect(object.toSVG()).toBe(svg);
      return id;
    });
    expect(new Set(ids).size).toBe(3);
    expect(path.toSVG()).toContain('patternTransform="matrix(1 0 0 1 10 20)"');
    expect(image.toSVG()).toContain('width="158" height="132"');
    expect(pattern.toObject(['id'])).toEqual(before);
  });

  it('initializes pattern from object correctly', async () => {
    const rectObj = {
      fill: {
        type: 'Pattern',
        source:
          'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z/C/HgAGgwJ/lK3Q6wAAAABJRU5ErkJggg==',
      },
    };

    const obj = await Rect.fromObject(rectObj);
    expect(obj.fill instanceof Pattern).toBeTruthy();
  });

  describe('attribute injection', () => {
    it('escapes the source and rejects invalid transforms', () => {
      const source = getFabricDocument().createElement('img');
      source.width = 10;
      source.height = 10;
      vi.spyOn(source, 'src', 'get').mockReturnValue('"><svg onload=alert(1)>');
      const pattern = new Pattern({ source });
      const size = { width: 100, height: 100 };
      expect(pattern.toSVG(size)).toContain(
        'xlink:href="&quot;&gt;&lt;svg onload=alert(1)&gt;"',
      );
      const invalid = source.src as unknown as number;
      pattern.patternTransform = [1, 0, 0, 1, invalid, 0];
      expect(pattern.toSVG(size)).not.toContain('<svg');
    });
  });
});
