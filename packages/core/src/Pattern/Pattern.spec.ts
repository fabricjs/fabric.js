import { beforeAll, expect, it, describe, vi } from 'vitest';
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
  });

  it('serializes and deserializes correctly with image source', async () => {
    const pattern = createPattern();
    const obj = pattern.toObject() as SerializedPatternOptions;

    // node-canvas doesn't give <img> "src"
    const patternDeserialized = await Pattern.fromObject(obj);

    expect(typeof patternDeserialized.source).toBe('object');
    expect(patternDeserialized.repeat).toBe('repeat');
  });

  it('converts to SVG with default repeat', () => {
    const pattern = createPattern();
    const rect = new Rect({ width: 500, height: 500 });
    const expectedSVG =
      '<pattern id="SVGID_0" patternUnits="userSpaceOnUse" patternContentUnits="userSpaceOnUse" x="0" y="0" width="150" height="124" viewBox="0 0 150 124" patternTransform="matrix(1 0 0 1 -250 -250)">\n<image x="0" y="0" width="150" height="124" xlink:href="' +
      img.src +
      '"></image>\n</pattern>\n';

    expect(pattern.toSVG).toBeTypeOf('function');
    expect(pattern.toSVG(rect)).toEqualSVG(expectedSVG);
  });

  it('converts to SVG with repeat-y', () => {
    const pattern = createPattern();
    pattern.repeat = 'repeat-y';
    const rect = new Rect({ width: 500, height: 500 });
    const expectedSVG =
      '<pattern id="SVGID_0" patternUnits="userSpaceOnUse" patternContentUnits="userSpaceOnUse" x="-1" y="0" width="502" height="124" viewBox="-1 0 502 124" patternTransform="matrix(1 0 0 1 -250 -250)">\n<image x="0" y="0" width="150" height="124" xlink:href="' +
      img.src +
      '"></image>\n</pattern>\n';

    expect(pattern.toSVG(rect)).toEqualSVG(expectedSVG);
  });

  it('converts to SVG with repeat-x', () => {
    const pattern = createPattern();
    pattern.repeat = 'repeat-x';
    const rect = new Rect({ width: 500, height: 500 });
    const expectedSVG =
      '<pattern id="SVGID_0" patternUnits="userSpaceOnUse" patternContentUnits="userSpaceOnUse" x="0" y="-1" width="150" height="502" viewBox="0 -1 150 502" patternTransform="matrix(1 0 0 1 -250 -250)">\n<image x="0" y="0" width="150" height="124" xlink:href="' +
      img.src +
      '"></image>\n</pattern>\n';

    expect(pattern.toSVG(rect)).toEqualSVG(expectedSVG);
  });

  it('converts to SVG with no-repeat', () => {
    const pattern = createPattern();
    pattern.repeat = 'no-repeat';
    const rect = new Rect({ width: 500, height: 500 });
    const expectedSVG =
      '<pattern id="SVGID_0" patternUnits="userSpaceOnUse" patternContentUnits="userSpaceOnUse" x="-1" y="-1" width="502" height="502" viewBox="-1 -1 502 502" patternTransform="matrix(1 0 0 1 -250 -250)">\n<image x="0" y="0" width="150" height="124" xlink:href="' +
      img.src +
      '"></image>\n</pattern>\n';

    expect(pattern.toSVG(rect)).toEqualSVG(expectedSVG);
  });

  it('converts to SVG with no-repeat and offset', () => {
    const pattern = createPattern();
    pattern.repeat = 'no-repeat';
    pattern.offsetX = 50;
    pattern.offsetY = -50;
    const rect = new Rect({ width: 500, height: 500 });
    const expectedSVG =
      '<pattern id="SVGID_0" patternUnits="userSpaceOnUse" patternContentUnits="userSpaceOnUse" x="-51" y="-1" width="502" height="552" viewBox="-51 -1 502 552" patternTransform="matrix(1 0 0 1 -200 -300)">\n<image x="0" y="0" width="150" height="124" xlink:href="' +
      img.src +
      '"></image>\n</pattern>\n';

    expect(pattern.toSVG(rect)).toEqualSVG(expectedSVG);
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

  it('exports the tile transform without changing the live pattern', () => {
    const pattern = createPattern();
    pattern.offsetX = 12;
    pattern.offsetY = -8;
    pattern.patternTransform = [2, 0.5, -0.25, 3, 7, 9];
    const transform = pattern.patternTransform;
    const before = pattern.toObject();
    const svg = pattern.toSVG({ width: 200, height: 100 });
    expect(svg).toContain('patternUnits="userSpaceOnUse"');
    expect(svg).toContain('patternTransform="matrix(2 0.5 -0.25 3 -81 -49)"');
    expect(pattern.patternTransform).toBe(transform);
    expect(pattern.toObject()).toEqual(before);
  });

  it('exports distinct definitions for shared fill and stroke occurrences', () => {
    const pattern = createPattern();
    const before = pattern.toObject();
    const id = pattern.id;
    const objects = [
      new Rect({ width: 200, height: 100, fill: pattern, stroke: pattern }),
      new Rect({ width: 80, height: 40, fill: pattern }),
    ];
    const markup = objects.map((object) => object.toSVG()).join('');
    const ids = [...markup.matchAll(/<pattern id="([^"]+)"/g)].map(
      (match) => match[1],
    );
    expect(ids).toHaveLength(3);
    expect(new Set(ids).size).toBe(3);
    for (const exportedId of ids) {
      expect(markup).toContain(`url(#${exportedId})`);
    }
    expect(pattern.id).toBe(id);
    expect(pattern.toObject()).toEqual(before);
    expect(objects.every((object) => object.fill === pattern)).toBe(true);
    expect(objects[0].stroke).toBe(pattern);
  });

  describe('attribute injection', () => {
    it('escapes correctly the src', () => {
      const source = getFabricDocument().createElement('img');
      source.width = 10;
      source.height = 10;
      vi.spyOn(source, 'src', 'get').mockReturnValue('"><svg onload=alert(1)>');
      const pattern = new Pattern({
        source,
      });
      const svg = pattern.toSVG({ width: 100, height: 100 });
      expect(svg).toContain(
        'xlink:href="&quot;&gt;&lt;svg onload=alert(1)&gt;"',
      );
      pattern.patternTransform = [
        '"><svg onload=alert(1)>' as unknown as number,
        0,
        0,
        1,
        0,
        0,
      ];
      expect(pattern.toSVG({ width: 100, height: 100 })).not.toContain('<svg');
    });
  });
});
