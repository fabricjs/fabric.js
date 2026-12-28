import { describe, expect, it } from 'vitest';
import { Circle } from '../Circle';
import { Ellipse } from '../Ellipse';
import { Rect } from '../Rect';
import { FabricText } from '../Text/Text';
import { FabricImage } from '../Image';
import { Shadow } from '../../Shadow';
import { Group } from '../Group';
import { getFabricWindow } from '../../env';
import { parseTransformAttribute } from '../../parser/parseTransformAttribute';
import { multiplyTransformMatrixArray } from '../../util/misc/matrix';

const MALICIOUS = 'x" /><script>alert(1)</script>';
const MALICIOUS2 = `x" onclick="alert('svg animatetransform onbegin')"`;
const ONCLICK_PAYLOAD = `onclick="alert('svg animatetransform onbegin')"`;

describe.each([MALICIOUS, MALICIOUS2])(
  'Object SVG export sanitization (%s)',
  (payload) => {
    it('sanitizes object id attributes', () => {
      const rect = new Rect({
        id: payload,
        width: 10,
        height: 10,
      });

      const svg = rect.toSVG();
      expect(svg).not.toContain('<script>');
      expect(svg).not.toContain(ONCLICK_PAYLOAD);
    });

    it('sanitizes object style attributes', () => {
      const rect = new Rect({
        width: 10,
        height: 10,
        fillRule: payload as unknown as 'nonzero',
        strokeLineCap: payload as unknown as 'round',
        strokeLineJoin: payload as unknown as 'round',
        strokeDashArray: [payload as unknown as number],
        paintFirst: payload as unknown as 'stroke',
        shadow: new Shadow({
          color: 'rgba(0, 0, 0, 0.5)',
          blur: 0,
          offsetX: 0,
          offsetY: 0,
        }),
      });
      rect.shadow!.id = payload;

      const svg = rect.toSVG();
      expect(svg).not.toContain('<script>');
      expect(svg).not.toContain(ONCLICK_PAYLOAD);
    });

    it('sanitizes circle radius output', () => {
      const circle = new Circle({
        radius: payload as unknown as number,
      });

      const svg = circle.toSVG();
      expect(svg).not.toContain('<script>');
      expect(svg).not.toContain(ONCLICK_PAYLOAD);
    });

    it('sanitizes ellipse radii output', () => {
      const ellipse = new Ellipse({
        rx: payload as unknown as number,
        ry: payload as unknown as number,
      });

      const svg = ellipse.toSVG();
      expect(svg).not.toContain('<script>');
      expect(svg).not.toContain(ONCLICK_PAYLOAD);
    });

    it('sanitizes text content and font attributes', () => {
      const text = new FabricText('<script>alert(1)</script>', {
        fontFamily: `Times New Roman ${payload}`,
      });

      const svg = text.toSVG();
      expect(svg).not.toContain('<script>');
      expect(svg).not.toContain(ONCLICK_PAYLOAD);
    });

    it('sanitizes text style overrides', () => {
      const text = new FabricText('x', {
        styles: {
          0: {
            0: {
              fill: `red ${payload}`,
              fontFamily: `Times ${payload}`,
              fontWeight: `bold ${payload}`,
              // @ts-expect-error -- invalid font style
              fontStyle: `italic ${payload}`,
              fontSize: payload as unknown as number,
            },
          },
        },
      });

      const svg = text.toSVG();
      expect(svg).not.toContain('<script>');
      expect(svg).not.toContain(ONCLICK_PAYLOAD);
    });

    it('sanitizes image src output', () => {
      const element = new Image(10, 10);
      element.src = `data:image/svg+xml,<svg>${payload}</svg>`;
      const image = new FabricImage(element, { width: 10, height: 10 });

      const svg = image.toSVG();
      expect(svg).not.toContain('<script>');
      expect(svg).not.toContain(ONCLICK_PAYLOAD);
    });
  },
);

describe('Object SVG style declaration sanitization', () => {
  it('drops unsafe inline style values from object svg styles', () => {
    const rect = new Rect({
      width: 10,
      height: 10,
      fillRule: 'evenodd; filter:url(javascript:alert(1))' as never,
      strokeLineCap: 'round; opacity:0' as never,
      strokeLineJoin: 'bevel; fill:url(#x)' as never,
      strokeDashArray: ['4', '2; fill:url(#x)'] as never,
      strokeDashOffset: '1; opacity:0' as never,
      strokeMiterLimit: '4; opacity:0' as never,
      opacity: '1; visibility:hidden' as never,
    });

    const svgStyles = rect.getSvgStyles();
    expect(svgStyles).not.toContain('fill-rule:');
    expect(svgStyles).not.toContain('stroke-linecap:');
    expect(svgStyles).not.toContain('stroke-linejoin:');
    expect(svgStyles).not.toContain('stroke-dasharray:');
    expect(svgStyles).not.toContain('stroke-dashoffset:');
    expect(svgStyles).not.toContain('stroke-miterlimit:');
    expect(svgStyles).not.toContain('opacity:');
    expect(svgStyles).not.toContain('javascript:');
    expect(svgStyles).not.toContain('filter:url');
  });
});

describe('Object SVG export of a shadow with a clipPath', () => {
  const options = () => ({
    left: 100,
    top: 80,
    angle: 30,
    scaleX: 2,
    stroke: 'red',
    shadow: new Shadow({ color: 'black', offsetX: 10, offsetY: 10 }),
  });

  it.each([
    ['Rect', () => new Rect({ ...options(), width: 50, height: 50 })],
    ['Text', () => new FabricText('text', options())],
    ['Group', () => new Group([new Rect({ width: 50 })], options())],
    [
      'Image',
      () =>
        new FabricImage(new Image(), { ...options(), width: 50, height: 50 }),
    ],
  ])('does not clip the shadow of a %s', (_, create) => {
    for (const absolutePositioned of [false, true]) {
      const object = create();
      object.clipPath = new Circle({ radius: 20, absolutePositioned });
      const root = new (getFabricWindow().DOMParser)().parseFromString(
        `<svg xmlns:xlink="http://www.w3.org/1999/xlink">${object.toSVG()}</svg>`,
        'text/xml',
      ).documentElement;
      const transformOf = (element: Element | null) => {
        const transforms = [];
        for (; element && element !== root; element = element.parentElement) {
          transforms.unshift(
            parseTransformAttribute(element.getAttribute('transform') ?? ''),
          );
        }
        return multiplyTransformMatrixArray(transforms);
      };

      const shadows = root.querySelectorAll('[style*="filter:"]');
      expect(shadows).toHaveLength(1);
      const clipped = shadows[0].querySelector('[clip-path]')!;
      expect(clipped).toBeTruthy();
      // the shadow offset is relative to the plane of the object
      const objectTransform = object.calcOwnMatrix();
      const clipTransform = absolutePositioned
        ? [1, 0, 0, 1, 0, 0]
        : objectTransform;
      transformOf(shadows[0]).forEach((value, i) =>
        expect(value).toBeCloseTo(objectTransform[i], 2),
      );
      transformOf(clipped).forEach((value, i) =>
        expect(value).toBeCloseTo(clipTransform[i], 2),
      );
    }
  });

  it.each([
    ['an empty shadow', { shadow: new Shadow() }],
    ['a flat object', { height: 0 }],
    ['an inverted clipPath', { clipPath: new Circle({ inverted: true }) }],
  ])('does not move the shadow to a parent with %s', (_, override) => {
    const clipPath = new Circle({ radius: 20 });
    const rect = new Rect({ ...options(), width: 50, height: 50, clipPath });
    expect(rect.set(override).toSVG()).not.toMatch(/^<g [^>]*filter:/);
  });
});
