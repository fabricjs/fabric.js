import { describe, expect, it } from 'vitest';
import { Circle } from '../Circle';
import { Ellipse } from '../Ellipse';
import { Rect } from '../Rect';
import { FabricText } from '../Text/Text';
import { FabricImage } from '../Image';
import { Shadow } from '../../Shadow';
import { Group } from '../Group';
import { loadSVGFromString } from '../../parser/loadSVGFromString';

const MALICIOUS = 'x" /><script>alert(1)</script>';
const MALICIOUS2 = `x" onclick="alert('svg animatetransform onbegin')"`;
const ONCLICK_PAYLOAD = `onclick="alert('svg animatetransform onbegin')"`;

describe('SVG shadow opacity', () => {
  it.each([0.3, 0])(
    'lifts shadow filter to wrapper <g> for opacity %s and preserves opacity on re-import',
    async (opacity) => {
      const shadow = new Shadow({
        color: 'rgba(0,0,0,0.4)',
        offsetX: 10,
        offsetY: 10,
        blur: 5,
      });
      const rect = new Rect({ width: 80, height: 60, opacity, shadow });
      const svg = rect.toSVG();
      const doc = new DOMParser().parseFromString(svg, 'image/svg+xml');
      const filter = doc.querySelector('filter')!;

      expect(doc.documentElement.getAttribute('style')).toBe(
        `filter: url(#${filter.id});`,
      );
      expect(filter.getAttribute('color-interpolation-filters')).toBe('sRGB');
      const rectEl = doc.querySelector('rect')!;
      expect(rectEl.getAttribute('style')).toContain(`opacity: ${opacity};`);
      expect(rectEl.getAttribute('style')).not.toContain('filter:');

      const {
        objects: [reimported],
      } = await loadSVGFromString(
        `<svg xmlns="http://www.w3.org/2000/svg">${svg}</svg>`,
      );
      expect(reimported!.opacity).toBe(opacity);
    },
  );

  it('omits zero-offset, zero-blur shadow filters on translucent objects', () => {
    const rect = new Rect({ opacity: 0.5, shadow: new Shadow() });
    const doc = new DOMParser().parseFromString(rect.toSVG(), 'image/svg+xml');

    expect(doc.querySelector('filter')).toBeNull();
    expect(doc.documentElement.getAttribute('style')).toBeNull();
    expect(doc.querySelector('rect')!.getAttribute('style')).toContain(
      'opacity: 0.5;',
    );
    expect(doc.querySelector('rect')!.getAttribute('style')).not.toContain(
      'filter:',
    );
  });

  it('keeps the original filter markup for opaque objects', () => {
    const shadow = new Shadow({
      color: 'rgba(0,0,0,0.456789)',
      offsetX: 10,
      offsetY: 10,
    });
    const rect = new Rect({ shadow, opacity: 1 });
    const svg = rect.toSVG();

    expect(svg).toContain(`opacity: 1;filter: url(#SVGID_${shadow.id});`);
    expect(svg).toContain('flood-opacity="0.456789"');
    expect(svg).not.toContain('color-interpolation-filters');
    expect(rect.set({ opacity: undefined }).toSVG()).toBe(svg);
  });

  it('lifts group shadow filter while keeping opacity on inner group and background', () => {
    const shadow = new Shadow({ offsetX: 12, offsetY: 12, blur: 4 });
    const group = new Group(
      [new Rect({ width: 40, height: 40, opacity: 0.5 })],
      {
        opacity: 0.4,
        angle: 90,
        backgroundColor: 'red',
        shadow,
      },
    );
    const doc = new DOMParser().parseFromString(group.toSVG(), 'image/svg+xml');
    const filter = doc.querySelector('filter')!;
    const outer = doc.documentElement;
    const inner = outer.querySelector(':scope > g')!;

    expect(outer.getAttribute('style')).toBe(`filter: url(#${filter.id});`);
    expect(filter.getAttribute('color-interpolation-filters')).toBe('sRGB');
    expect(inner.getAttribute('style')).toBe('opacity: 0.4;');
    expect(inner.querySelector('rect[for="group"]')).not.toBeNull();
  });

  it('keeps text opacity inside the filtered wrapper without duplicating filters', () => {
    const text = new FabricText('x', {
      opacity: 0.3,
      shadow: new Shadow({ offsetX: 5, offsetY: 5, blur: 2 }),
    });
    const doc = new DOMParser().parseFromString(text.toSVG(), 'image/svg+xml');
    const filter = doc.querySelector('filter')!;

    expect(doc.documentElement.getAttribute('style')).toBe(
      `filter: url(#${filter.id});`,
    );
    expect(doc.querySelector('text')!.getAttribute('style')).toContain(
      'opacity: 0.3;',
    );
    expect(doc.querySelector('text')!.getAttribute('style')).not.toContain(
      'filter:',
    );
  });

  it('preserves opacity when a custom getSvgFilter override is used without shadow', () => {
    class CustomFilterRect extends Rect {
      override getSvgFilter() {
        return 'filter: blur(1px);';
      }
    }
    const rect = new CustomFilterRect({ opacity: 0.4 });
    const doc = new DOMParser().parseFromString(rect.toSVG(), 'image/svg+xml');
    const style = doc.querySelector('rect')!.getAttribute('style');

    expect(style).toContain('opacity: 0.4;');
    expect(style).toContain('filter: blur(1px);');
  });
});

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
