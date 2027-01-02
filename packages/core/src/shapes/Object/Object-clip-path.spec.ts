import { describe, test, expect } from 'vitest';
import { Canvas } from '../../canvas/Canvas';
import { StaticCanvas } from '../../canvas/StaticCanvas';
import { Rect } from '../Rect';
import { Color } from '../../color/Color';
import { Circle } from '../Circle';
import { Group } from '../Group';
import { loadSVGFromString } from '../../parser/loadSVGFromString';
import { Path } from '../Path';
import { Shadow } from '../../Shadow';
import { FabricText, Object, version } from '../../../../../fabric';

describe('Object - clipPath', () => {
  test('constructor & properties', () => {
    const cObj = new Object();

    expect(
      cObj.clipPath,
      'clipPath should not be defined out of the box',
    ).toBeUndefined();
  });

  test('toSVG keeps non-scaling miter joins inside an inverted mask', () => {
    const path = new Path('M -60 -10 L 60 0 L -60 10 Z', {
      scaleX: 0.5,
      stroke: 'blue',
      strokeWidth: 20,
      strokeMiterLimit: 8,
      strokeUniform: true,
      clipPath: new Circle({ radius: 12, fill: 'white', inverted: true }),
    });
    const svg = path.toSVG((markup) =>
      markup.replace(/^<circle /, '<circle data-clip="true" '),
    );
    const doc = new DOMParser().parseFromString(svg, 'image/svg+xml');
    const mask = doc.querySelector('mask')!;
    expect(doc.documentElement.getAttribute('mask')).toBe(`url(#${mask.id})`);
    expect(doc.querySelector('clipPath')).toBeNull();
    expect(mask.getAttribute('maskUnits')).toBe('userSpaceOnUse');
    expect(mask.getAttribute('maskContentUnits')).toBe('userSpaceOnUse');
    expect(mask.getAttribute('fill')).toBe('black');
    expect(mask.querySelector('filter')).toBeNull();
    expect(mask.querySelector('circle[data-clip]')?.hasAttribute('style')).toBe(
      false,
    );
    const backdrop = mask.querySelector('rect[fill="white"]')!;
    for (const el of [mask, backdrop]) {
      const x = Number(el.getAttribute('x'));
      const y = Number(el.getAttribute('y'));
      // The scaled edges rise 10px over 60px, so the join projects
      // more than 60px (120 local units) past the tip at x = 60.
      expect(x).toBeLessThanOrEqual(-80);
      expect(y).toBeLessThanOrEqual(-20);
      expect(x + Number(el.getAttribute('width'))).toBeGreaterThanOrEqual(180);
      expect(y + Number(el.getAttribute('height'))).toBeGreaterThanOrEqual(20);
    }
  });

  test('toSVG casts the shadow from the masked silhouette', () => {
    const rect = new Rect({
      width: 100,
      height: 60,
      shadow: new Shadow({ offsetX: 30, offsetY: 30, blur: 10 }),
      clipPath: new Circle({ radius: 12, inverted: true }),
    });
    const doc = new DOMParser().parseFromString(rect.toSVG(), 'image/svg+xml');
    const filter = doc.querySelector('filter')!;
    expect(doc.documentElement.getAttribute('style')).toContain(
      `filter: url(#${filter.id})`,
    );
    const shape = doc.querySelector('g[style] > g[mask] > rect[style]')!;
    expect(shape.getAttribute('style')).not.toContain('filter:');
  });

  test('toObject with clipPath', () => {
    const emptyObjectRepr = {
      version: version,
      type: 'FabricObject',
      originX: 'center',
      originY: 'center',
      left: 0,
      top: 0,
      width: 0,
      height: 0,
      fill: 'rgb(0,0,0)',
      stroke: null,
      strokeWidth: 1,
      strokeDashArray: null,
      strokeLineCap: 'butt',
      strokeDashOffset: 0,
      strokeLineJoin: 'miter',
      strokeMiterLimit: 4,
      scaleX: 1,
      scaleY: 1,
      angle: 0,
      flipX: false,
      flipY: false,
      opacity: 1,
      shadow: null,
      visible: true,
      backgroundColor: '',
      fillRule: 'nonzero',
      paintFirst: 'fill',
      globalCompositeOperation: 'source-over',
      skewX: 0,
      skewY: 0,
      strokeUniform: false,
    };

    const cObj = new Object();

    expect(cObj.toObject(), 'initial object representation').toEqual(
      emptyObjectRepr,
    );

    cObj.clipPath = new Object();

    expect(cObj.toObject(), 'object with clipPath representation').toEqual({
      ...emptyObjectRepr,
      clipPath: {
        ...emptyObjectRepr,
        inverted: cObj.clipPath.inverted,
        absolutePositioned: cObj.clipPath.absolutePositioned,
      },
    });

    cObj.clipPath.excludeFromExport = true;

    expect(
      cObj.toObject().clipPath,
      'clipPath should be undefined when excludeFromExport is true',
    ).toBeUndefined();
  });

  test('from object with clipPath', async () => {
    const rect = new Rect({ width: 100, height: 100 });

    rect.clipPath = new Circle({ radius: 50 });

    const toObject = rect.toObject();
    const newRect = await Rect.fromObject(toObject);

    expect(newRect.clipPath, 'clipPath is enlived').toBeInstanceOf(Circle);
    expect(newRect.clipPath, 'radius is restored correctly').toHaveProperty(
      'radius',
      50,
    );
  });

  test('from object with clipPath inverted, absolutePositioned', async () => {
    const rect = new Rect({ width: 100, height: 100 });

    rect.clipPath = new Circle({
      radius: 50,
      inverted: true,
      absolutePositioned: true,
    });

    const toObject = rect.toObject();
    const newRect = await Rect.fromObject(toObject);

    expect(newRect.clipPath, 'clipPath is enlived').toBeInstanceOf(Circle);
    expect(newRect.clipPath, 'radius is restored correctly').toHaveProperty(
      'radius',
      50,
    );
    expect(newRect.clipPath!.inverted, 'inverted is restored correctly').toBe(
      true,
    );
    expect(
      newRect.clipPath!.absolutePositioned,
      'absolutePositioned is restored correctly',
    ).toBe(true);
  });

  test('from object with clipPath, nested', async () => {
    const rect = new Rect({ width: 100, height: 100 });

    rect.clipPath = new Circle({ radius: 50 });
    rect.clipPath.clipPath = new FabricText('clipPath');

    const toObject = rect.toObject();
    const newRect = await Rect.fromObject(toObject);

    expect(newRect.clipPath, 'clipPath is enlived').toBeInstanceOf(Circle);
    expect(newRect.clipPath, 'radius is restored correctly').toHaveProperty(
      'radius',
      50,
    );
    expect(
      newRect.clipPath!.clipPath,
      'nested clipPath is enlived',
    ).toBeInstanceOf(FabricText);
    expect(
      newRect.clipPath!.clipPath,
      'instance is restored correctly',
    ).toHaveProperty('text', 'clipPath');
  });

  test('from object with clipPath, nested inverted, absolutePositioned', async () => {
    const rect = new Rect({ width: 100, height: 100 });

    rect.clipPath = new Circle({ radius: 50 });
    rect.clipPath.clipPath = new FabricText('clipPath', {
      inverted: true,
      absolutePositioned: true,
    });

    const toObject = rect.toObject();
    const newRect = await Rect.fromObject(toObject);

    expect(newRect.clipPath, 'clipPath is enlived').toBeInstanceOf(Circle);
    expect(newRect.clipPath, 'radius is restored correctly').toHaveProperty(
      'radius',
      50,
    );
    expect(
      newRect.clipPath!.clipPath,
      'nested clipPath is enlived',
    ).toBeInstanceOf(FabricText);
    expect(
      newRect.clipPath!.clipPath,
      'instance is restored correctly',
    ).toHaveProperty('text', 'clipPath');
    expect(
      newRect.clipPath!.clipPath!.inverted,
      'instance inverted is restored correctly',
    ).toBe(true);
    expect(
      newRect.clipPath!.clipPath!.absolutePositioned,
      'instance absolutePositioned is restored correctly',
    ).toBe(true);
  });

  test('_setClippingProperties fix the context props', () => {
    const canvas = new Canvas();
    const rect = new Rect({ width: 100, height: 100 });

    canvas.contextContainer.fillStyle = 'red';
    canvas.contextContainer.strokeStyle = 'blue';
    canvas.contextContainer.globalAlpha = 0.3;

    rect._setClippingProperties(canvas.contextContainer);

    expect(canvas.contextContainer.fillStyle, 'fillStyle is reset').toBe(
      '#000000',
    );
    expect(
      new Color(canvas.contextContainer.strokeStyle).getAlpha(),
      'stroke style is reset',
    ).toBe(0);
    expect(canvas.contextContainer.globalAlpha, 'globalAlpha is reset').toBe(1);
  });

  const pixelAt = (canvas: StaticCanvas, x: number, y: number) =>
    Array.from(canvas.getContext().getImageData(x, y, 1, 1).data);

  const createCanvas = () =>
    new StaticCanvas(undefined, {
      width: 100,
      height: 100,
      enableRetinaScaling: false,
    });

  const center = { left: 50, top: 50, strokeWidth: 0 };
  const targetOptions = { ...center, width: 100, height: 100, fill: 'red' };
  const childOptions = { width: 30, height: 30, strokeWidth: 0 };

  test('a group used as a clipPath keeps its own render cache', () => {
    const canvas = createCanvas();
    const group = new Group([new Rect(targetOptions)], {
      absolutePositioned: true,
    });
    const target = new Rect({
      ...center,
      width: 20,
      height: 20,
      fill: 'blue',
      clipPath: group,
    });

    canvas.add(group, target);
    canvas.renderAll();
    // The second render reuses the group cache after drawing the mask.
    canvas.renderAll();

    expect(pixelAt(canvas, 25, 50)).toEqual([255, 0, 0, 255]);
    expect(pixelAt(canvas, 50, 50)).toEqual([0, 0, 255, 255]);
  });

  test('group clipPath ignores child opacity, translucent fill, backgroundColor, and hidden children', () => {
    const canvas = createCanvas();
    const translucent = new Rect({
      ...childOptions,
      left: 25,
      top: 25,
      fill: 'rgba(0, 0, 255, 0.1)',
      opacity: 0.2,
      stroke: 'green',
    });
    const nestedChild = new Rect({
      ...childOptions,
      left: 75,
      top: 25,
      fill: 'transparent',
      opacity: 0,
    });
    const nestedGroup = new Group([nestedChild]);
    const hidden = new Rect({
      ...childOptions,
      left: 50,
      top: 75,
      visible: false,
    });
    const clipGroup = new Group([translucent, nestedGroup, hidden], {
      backgroundColor: '#00ff00',
      absolutePositioned: true,
    });
    canvas.add(new Rect({ ...targetOptions, clipPath: clipGroup }));
    canvas.renderAll();

    expect(pixelAt(canvas, 25, 25)).toEqual([255, 0, 0, 255]);
    expect(pixelAt(canvas, 75, 25)).toEqual([255, 0, 0, 255]);
    expect(pixelAt(canvas, 50, 75)).toEqual([0, 0, 0, 0]);
    expect(pixelAt(canvas, 50, 25)).toEqual([0, 0, 0, 0]);
    expect(translucent.fill).toBe('rgba(0, 0, 255, 0.1)');
    expect(translucent.stroke).toBe('green');
    expect(clipGroup._transformDone).toBeFalsy();
    expect(nestedGroup._transformDone).toBeFalsy();
  });

  test('multi-child SVG clipPath ignores opacity and fill-opacity (#5458)', async () => {
    const canvas = createCanvas();
    const { objects } = await loadSVGFromString(
      `<svg xmlns="http://www.w3.org/2000/svg" width="100" height="100" viewBox="0 0 100 100">
        <defs>
          <clipPath id="c">
            <rect x="10" y="10" width="30" height="30" fill-opacity="0.1"/>
            <circle cx="75" cy="75" r="15" opacity="0.3"/>
          </clipPath>
        </defs>
        <rect x="0" y="0" width="100" height="100" fill="#ff0000" clip-path="url(#c)"/>
      </svg>`,
    );
    canvas.add(
      ...objects.filter((obj): obj is NonNullable<typeof obj> => !!obj),
    );
    canvas.renderAll();

    expect(pixelAt(canvas, 25, 25)).toEqual([255, 0, 0, 255]);
    expect(pixelAt(canvas, 75, 75)).toEqual([255, 0, 0, 255]);
    expect(pixelAt(canvas, 75, 25)).toEqual([0, 0, 0, 0]);
  });

  test('child clipPath inside a group clipPath does not clip siblings', () => {
    const canvas = createCanvas();
    const clippedChild = new Rect({
      left: 25,
      top: 50,
      width: 40,
      height: 40,
      opacity: 0.3,
      strokeWidth: 0,
      clipPath: new Rect({
        width: 20,
        height: 20,
        opacity: 0.2,
        strokeWidth: 0,
      }),
    });
    const sibling = new Rect({
      ...childOptions,
      left: 75,
      top: 50,
      opacity: 0.3,
    });
    const target = new Rect({
      ...targetOptions,
      clipPath: new Group([sibling, clippedChild], {
        absolutePositioned: true,
      }),
    });

    canvas.add(target);
    canvas.renderAll();

    expect(pixelAt(canvas, 25, 50)).toEqual([255, 0, 0, 255]);
    expect(pixelAt(canvas, 10, 35)).toEqual([0, 0, 0, 0]);
    expect(pixelAt(canvas, 75, 50)).toEqual([255, 0, 0, 255]);
  });
});
