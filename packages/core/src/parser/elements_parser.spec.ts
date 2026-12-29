import {
  FabricImage,
  getFabricWindow,
  loadSVGFromString,
  parseSVGDocument,
  Pattern,
  Rect,
} from '../../../../fabric';
import { config } from '../config';
import type { FabricObject } from '../shapes/Object/FabricObject';
import { Group } from '../shapes/Group';
import { Gradient } from '../gradient/Gradient';
import { createCanvasElementFor } from '../util/misc/dom';
import { assert, describe, it, expect, vi } from 'vitest';

function makeSVG(defs: string, body: string, size = 100) {
  return `<svg width="${size}" height="${size}" viewBox="0 0 ${size} ${size}" xmlns="http://www.w3.org/2000/svg">
  <defs>${defs}</defs>
  ${body}
</svg>`;
}

const CIRCLE_CLIP =
  '<clipPath id="c"><circle cx="50" cy="50" r="40"/></clipPath>';

describe('ElementsParser', () => {
  describe('pattern paint servers', () => {
    function tile(paint: unknown) {
      assert(paint instanceof Pattern && paint.isCanvasSource());
      return paint.source;
    }

    function render(object: FabricObject) {
      const canvas = createCanvasElementFor({ width: 200, height: 120 });
      object.render(canvas.getContext('2d')!);
      return canvas;
    }

    function pixel(canvas: HTMLCanvasElement, x: number, y: number) {
      return Array.from(canvas.getContext('2d')!.getImageData(x, y, 1, 1).data);
    }

    it('anchors user-space lengths before transforming each target', async () => {
      const { objects } = await loadSVGFromString(
        makeSVG(
          `<pattern id="p" patternUnits="userSpaceOnUse" x="5%" y="2" width="20%" height="9pt">
          <rect width="8" height="6" fill="red"/>
        </pattern>`,
          `<rect x="18" y="11" width="60" height="36" transform="scale(2)" fill="url('#p')"/>
         <path d="M36 13h40v25h-40z" fill='url("#p")'/>`,
        ),
      );
      const [rect, path] = objects;
      expect(rect!.fill).toMatchObject({ offsetX: -13, offsetY: -9 });
      expect(path!.fill).toMatchObject({ offsetX: -31, offsetY: -11 });
      const scaled = render(rect!);
      expect(pixel(scaled, 54, 32)).toEqual([255, 0, 0, 255]);
      expect(pixel(scaled, 42, 32)[3]).toBe(0);
      expect(pixel(render(path!), 47, 16)).toEqual([255, 0, 0, 255]);
    });

    it('sizes the default tile and objectBoundingBox content per target', async () => {
      const { objects } = await loadSVGFromString(
        makeSVG(
          `<pattern id="p" x=".1" y="25%" width="50%" height=".5" patternContentUnits="objectBoundingBox">
          <rect width=".2" height=".25" fill="blue"/>
        </pattern>
        <pattern id="units" href="#p" x="0px" y=".1px" width=".5px" height=".375pt"/>`,
          `<rect x="11" y="5" width="100" height="40" fill="url(#p)"/>
         <rect x="30" y="16" width="50" height="80" fill="url(#p)" stroke="url(#units)"/>`,
        ),
      );
      const [a, b] = objects.map((obj) => obj!.fill);
      expect(a).toMatchObject({ offsetX: 10, offsetY: 10 });
      expect(b).toMatchObject({ offsetX: 5, offsetY: 20 });
      expect(tile(a)).toMatchObject({ width: 50, height: 20 });
      expect(tile(b)).toMatchObject({ width: 25, height: 40 });
      expect(pixel(tile(a), 15, 5)).toEqual([0, 0, 255, 255]);
      expect(pixel(tile(b), 15, 5)[3]).toBe(0);
      expect(pixel(tile(b), 5, 15)[3]).toBe(255);
      const stroke = objects[1]!.stroke;
      expect(stroke).toMatchObject({ offsetX: 0, offsetY: 8 });
      expect(tile(stroke)).toMatchObject({ width: 25, height: 40 });
    });

    it('inherits templates and maps the viewBox instead of patternContentUnits', async () => {
      const { objects } = await loadSVGFromString(
        makeSVG(
          `<pattern id="base" width=".5" height=".5" viewBox="10 20 10 10"
            patternContentUnits="objectBoundingBox" preserveAspectRatio="xMaxYMid meet">
          <rect x="10" y="20" width="10" height="10" fill="red"/>
        </pattern>
        <pattern id="mid" xmlns:xlink="http://www.w3.org/1999/xlink" xlink:href="#base"/>
        <pattern id="wide" href="#mid" width="2" height="1" patternUnits="userSpaceOnUse"
          patternTransform="scale(20)" preserveAspectRatio="none"/>
        <pattern id="override" href="#mid"><circle cx="15" cy="25" r="4" fill="blue"/></pattern>`,
          `<rect width="80" height="40" fill="url(#mid)" stroke="url(#wide)"/>
         <rect width="80" height="40" fill="url(#override)"/>`,
        ),
      );
      const [a, b] = objects;
      expect(pixel(tile(a!.fill), 5, 10)[3]).toBe(0);
      expect(pixel(tile(a!.fill), 30, 10)).toEqual([255, 0, 0, 255]);
      expect(tile(a!.stroke)).toMatchObject({ width: 40, height: 20 });
      expect(pixel(tile(a!.stroke), 5, 10)).toEqual([255, 0, 0, 255]);
      expect(pixel(tile(b!.fill), 30, 10)).toEqual([0, 0, 255, 255]);
    });

    it('transforms fill and stroke origins and applies each opacity once to overlapping content', async () => {
      const { objects } = await loadSVGFromString(
        makeSVG(
          `<pattern id="p" patternUnits="userSpaceOnUse" x="2" y="1" width="10" height="8"
            patternTransform="translate(8 3) rotate(90) scale(2)">
          <rect width="4" height="2"/><rect width="4" height="2"/>
          <rect x="6" y="4" width="3" height="3" stroke="blue" stroke-width="2" opacity=".5"/>
        </pattern>`,
          `<rect x="12" y="10" width="44" height="40" fill="url(#p)" fill-opacity="0.5"
           stroke="url(#p)" stroke-width="6" style="stroke-opacity: 25%"/>`,
        ),
      );
      const rect = objects[0]!;
      // The child's overlapping fill and stroke share one opacity, then the paint opacity.
      expect(pixel(tile(rect.fill), 12, 11)[3]).toBeCloseTo(64, -1);
      const canvas = render(rect);
      expect(pixel(canvas, 20, 31)[3]).toBeCloseTo(128, -1);
      expect(pixel(canvas, 20, 8)[3]).toBeCloseTo(64, -1);
      expect(pixel(canvas, 20, 10)[3]).toBeCloseTo(160, -1);
      expect(pixel(canvas, 26, 31)[3]).toBe(0);
      expect(pixel(canvas, 26, 10)[3]).toBe(0);
      rect.set('opacity', 0.5);
      expect(pixel(render(rect), 20, 10)[3]).toBeCloseTo(80, -1);
    });

    it('reuses a pattern with CSS, use, gradients and clip paths and revives only the original targets', async () => {
      const svg = makeSVG(
        `<style>.paint { fill: url(#g) }</style>
         <linearGradient id="g"><stop stop-color="red"/><stop offset="1" stop-color="blue"/></linearGradient>
         <clipPath id="clip"><rect width="10" height="20"/></clipPath>
         <path id="shape" d="M0 0h20v20H0z" class="paint"/>
         <pattern id="p" patternUnits="userSpaceOnUse" x="3" width="24" height="24">
           <g transform="translate(2 2)"><use href="#shape" clip-path="url(#clip)"/></g>
         </pattern>`,
        `<rect width="70" height="50" fill="url(#p)"/>
         <rect x="10" y="50" width="40" height="30" fill="url(#p)"/>`,
      );
      const doc = new (getFabricWindow().DOMParser)().parseFromString(
        svg,
        'text/xml',
      );
      const targets = doc.querySelectorAll('svg > rect');
      const revived = new Map<FabricObject, Element>();
      const { objects, elements, allElements } = await parseSVGDocument(
        doc,
        (el, obj) => revived.set(obj, el),
      );
      expect(objects).toHaveLength(2);
      expect(revived.size).toBe(2);
      objects.forEach((obj, i) => {
        expect(elements[i]).toBe(targets[i]);
        expect(allElements.includes(targets[i])).toBe(true);
        expect(revived.get(obj!)).toBe(targets[i]);
        const source = tile(obj!.fill);
        expect(pixel(source, 5, 5)[0]).toBeGreaterThan(160);
        expect(pixel(source, 5, 5)[2]).toBeGreaterThan(20);
        expect(pixel(source, 15, 5)[3]).toBe(0);
      });
      expect(doc.getElementById('p')!.getAttribute('x')).toBe('3');
      expect(doc.getElementById('clip')!.parentElement).toBe(
        doc.querySelector('defs'),
      );
    });

    it('renders nested grid patterns (#7240) and skips nested definitions as artwork', async () => {
      const { objects } = await loadSVGFromString(
        makeSVG(
          `<pattern id="grid" width="25" height="25" patternUnits="userSpaceOnUse">
          <pattern id="small" width="5" height="5" patternUnits="userSpaceOnUse">
            <path d="M5 0L0 0 0 5" fill="none" stroke="blue" stroke-width="2"/>
          </pattern>
          <rect width="25" height="25" fill="url(#small)"/>
          <path d="M25 0L0 0 0 25" fill="none" stroke="red" stroke-width="2"/>
        </pattern>`,
          '<rect width="75" height="75" fill="url(#grid)"/>',
        ),
      );
      expect(objects).toHaveLength(1);
      const source = tile(objects[0]!.fill);
      expect(pixel(source, 0, 7)).toEqual([255, 0, 0, 255]);
      expect(pixel(source, 10, 7)).toEqual([0, 0, 255, 255]);
      expect(pixel(source, 12, 7)[3]).toBe(0);
      const canvas = render(objects[0]!);
      expect(pixel(canvas, 10, 7)).toEqual([0, 0, 255, 255]);
      expect(pixel(canvas, 11, 7)[3]).toBe(0);
    });

    it('breaks template, self and indirect paint cycles without dropping siblings', async () => {
      const { objects } = await loadSVGFromString(
        makeSVG(
          `<pattern id="a" href="#b" width="1" height="1">
           <rect width="20" height="20" fill="url(#a)"/>
           <rect width="20" height="20" fill="url(#b)"/>
         </pattern>
         <pattern id="b" href="#a" width="1" height="1">
           <rect width="20" height="20" fill="url(#a)"/>
           <rect width="5" height="5" fill="red"/>
         </pattern>`,
          '<rect width="20" height="20" fill="url(#a)" stroke="url(#missing)"/>',
        ),
      );
      expect(objects[0]!.stroke).toBe('url(#missing)');
      const source = tile(objects[0]!.fill);
      expect(pixel(source, 2, 2)).toEqual([255, 0, 0, 255]);
      expect(pixel(source, 12, 12)[3]).toBe(0);
    });

    function exportImageTile(repeat: Pattern['repeat'], offsetY: number) {
      const source = createCanvasElementFor({ width: 8, height: 6 });
      source.getContext('2d')!.fillRect(0, 0, 4, 3);
      const rect = new Rect({
        width: 28,
        height: 20,
        left: 14,
        top: 10,
        fill: new Pattern({ source, repeat, offsetX: 4, offsetY }),
      });
      const svg = `<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink">
        ${rect.toSVG()}
      </svg>`;
      return { source, rect, svg };
    }

    it.each([
      ['repeat', 255, 255, 255],
      ['repeat-x', 255, 0, 0],
      ['repeat-y', 0, 255, 0],
      ['no-repeat', 0, 0, 0],
    ] as const)(
      'round-trips the painted area of %s through SVG',
      async (repeat, right, below, diagonal) => {
        const { svg } = exportImageTile(repeat, 2);
        const { objects } = await loadSVGFromString(svg);
        const canvas = render(objects[0]!);
        // SVG encodes disabled axes with transparent padding around the 8x6 image.
        const alpha = (x: number, y: number) => pixel(canvas, x, y)[3];
        expect(alpha(5, 3)).toBe(255);
        expect(alpha(13, 3)).toBe(right);
        expect(alpha(5, 9)).toBe(below);
        expect(alpha(13, 9)).toBe(diagonal);
      },
    );

    it('loads exported image tiles with the SVG resource policy and skips denied images', async () => {
      const { source, rect, svg } = exportImageTile('repeat', -3);
      const resourceValidator = vi.fn(async () => true);
      const options = {
        signal: new AbortController().signal,
        crossOrigin: 'anonymous' as const,
        resourceValidator,
      };
      const load = vi.spyOn(FabricImage, 'fromURL');
      const { objects } = await loadSVGFromString(svg, undefined, options);
      expect(load).toHaveBeenCalledWith(
        source.toDataURL(),
        expect.objectContaining(options),
        expect.anything(),
      );
      load.mockRestore();
      expect(resourceValidator).toHaveBeenCalledWith(source.toDataURL());
      // SVG export can encode the offsets in patternTransform.
      const paintedTile = (object: FabricObject) =>
        render(object).getContext('2d')!.getImageData(0, 0, 8, 6).data;
      expect(paintedTile(objects[0]!)).toEqual(paintedTile(rect));
      const imported = tile(objects[0]!.fill);
      expect(imported).toMatchObject({ width: 8, height: 6 });
      expect(pixel(imported, 2, 2)[3]).toBe(255);
      expect(pixel(imported, 6, 2)[3]).toBe(0);
      resourceValidator.mockResolvedValue(false);
      const denied = await loadSVGFromString(svg, undefined, options);
      expect(pixel(tile(denied.objects[0]!.fill), 2, 2)[3]).toBe(0);
    });

    it('does not create a paint for invalid dimensions or an empty bounding box', async () => {
      const widths = ['0', '-5', 'invalid', '1e999'];
      const { objects } = await loadSVGFromString(
        makeSVG(
          widths
            .map(
              (width, i) => `<pattern id="p${i}" width="${width}" height="1"/>`,
            )
            .join('') + '<pattern id="box" width=".5" height=".5"/>',
          widths
            .map((_, i) => `<rect width="40" height="40" fill="url(#p${i})"/>`)
            .join('') + '<line x2="40" stroke="url(#box)"/>',
        ),
      );
      expect(objects.slice(0, -1).map((obj) => obj!.fill)).toEqual(
        widths.map(() => null),
      );
      expect(objects.at(-1)!.stroke).toBeNull();
    });

    it('preserves fractional and oversized periods independently of raster resolution', async () => {
      const { objects } = await loadSVGFromString(
        makeSVG(
          `<pattern id="fine" width="12.5" height="3" patternUnits="userSpaceOnUse">
           <rect width="5" height="3" fill="red"/>
         </pattern>
         <pattern id="large" width="100000" height="200000" patternUnits="userSpaceOnUse">
           <rect width="100000" height="200000"/>
         </pattern>`,
          '<rect width="190" height="20" fill="url(#fine)" stroke="url(#large)"/>',
        ),
      );
      const canvas = render(objects[0]!);
      expect(pixel(canvas, 177, 10)[0]).toBe(255);
      expect(pixel(canvas, 183, 10)[3]).toBe(0);
      const stroke = objects[0]!.stroke as Pattern;
      const { width, height } = tile(stroke);
      expect(Math.max(width, height)).toBeLessThanOrEqual(
        config.maxCacheSideLimit,
      );
      expect(width * height).toBeLessThanOrEqual(config.perfLimitSizeTotal);
      expect(width * stroke.patternTransform![0]).toBeCloseTo(100000);
      expect(height * stroke.patternTransform![3]).toBeCloseTo(200000);
    });
  });

  describe('nested SVG viewports', () => {
    it('clips to the viewport, not the fitted viewBox, and applies offsets once', async () => {
      const {
        objects: [nested, root],
      } = await loadSVGFromString(`
        <svg xmlns="http://www.w3.org/2000/svg" x="5" y="10" width="100" height="100">
          <svg x="10" y="15" width="60" height="40" viewBox="0 0 20 20">
            <rect width="40" height="40"/>
          </svg>
          <rect width="120" height="100"/>
        </svg>`);
      expect(nested!.calcTransformMatrix()).toEqual([2, 0, 0, 2, 60, 55]);
      expect(nested!.clipPath!.getBoundingRect()).toEqual({
        left: -25,
        top: -20,
        width: 30,
        height: 20,
      });
      expect(root!.calcTransformMatrix()).toEqual([1, 0, 0, 1, 60, 50]);
      expect(root!.clipPath).toBeUndefined();
    });

    it('intersects viewports using percentages and defaults in the nearest SVG user space', async () => {
      const {
        objects: [rect],
      } = await loadSVGFromString(`
        <svg xmlns="http://www.w3.org/2000/svg" width="400" height="200" viewBox="0 0 200 100">
          <svg x="10%" width="50%">
            <g>
              <svg x="25%" y="50%" height="75%">
                <rect width="200" height="200"/>
              </svg>
            </g>
          </svg>
        </svg>`);
      const inner = rect!.clipPath!;
      expect(rect!.calcTransformMatrix()).toEqual([2, 0, 0, 2, 290, 300]);
      expect(inner.getBoundingRect()).toEqual({
        left: -100,
        top: -100,
        width: 100,
        height: 75,
      });
      expect(inner.clipPath!.getBoundingRect()).toEqual({
        left: -75,
        top: -87.5,
        width: 100,
        height: 100,
      });
    });

    it('respects visible overflow from attributes, CSS and inline styles without inheriting it', async () => {
      const { objects } = await loadSVGFromString(
        makeSVG(
          '<style>.show { overflow: visible } .hide { overflow: hidden }</style>',
          `<svg width="10" height="10" overflow="visible">
           <rect width="20" height="20"/>
           <svg><rect width="20" height="20"/></svg>
         </svg>
         <svg class="show" overflow="hidden"><rect width="120" height="120"/></svg>
         <svg class="hide" style="overflow: visible"><rect width="120" height="120"/></svg>`,
        ),
      );
      expect(objects.map((obj) => !!obj!.clipPath)).toEqual([
        false,
        true,
        false,
        false,
      ]);
    });

    it('hides explicitly empty viewports and preserves unresolved dimensions', async () => {
      const { objects } = await loadSVGFromString(`
        <svg xmlns="http://www.w3.org/2000/svg">
          <svg width="0" height="20" style="display:inline"><rect width="10" height="10"/></svg>
          <svg width="20" height="0%"><rect width="10" height="10"/></svg>
          <svg width="0" height="20" overflow="visible"><rect width="10" height="10"/></svg>
          <svg><rect width="10" height="10"/></svg>
        </svg>`);
      expect(objects.map((obj) => obj!.visible)).toEqual([
        false,
        false,
        true,
        true,
      ]);
    });

    it('keeps explicit clips and isolates viewport clips across objects and parses', async () => {
      const doc = new (getFabricWindow().DOMParser)().parseFromString(
        makeSVG(
          CIRCLE_CLIP,
          `<svg x="10" width="50" height="50" viewBox="0 0 100 100" clip-path="url(#c)">
           <rect width="200" height="200"/>
           <rect width="100" height="100"/>
         </svg>`,
        ),
        'text/xml',
      );
      const {
        objects: [first, second],
      } = await parseSVGDocument(doc);
      const {
        objects: [again],
      } = await parseSVGDocument(doc);
      expect(first!.clipPath).toMatchObject({
        radius: 40,
        left: -50,
        top: -50,
      });
      expect(first!.clipPath!.clipPath!.getBoundingRect()).toEqual({
        left: -50,
        top: -50,
        width: 100,
        height: 100,
      });
      expect(second!.clipPath!.clipPath).not.toBe(first!.clipPath!.clipPath);
      expect(again!.toObject()).toEqual(first!.toObject());
      expect(doc.querySelectorAll('clipPath')).toHaveLength(1);
    });
  });

  describe('clipPath handling', () => {
    // Regression test for https://github.com/fabricjs/fabric.js/issues/10659
    it('should not infinite-loop when the same clipPath is used at two nesting levels', async () => {
      const svg = makeSVG(
        '<clipPath id="c"><circle cx="0" cy="0" r="50"/></clipPath>',
        `<g clip-path="url(#c)">
          <g clip-path="url(#c)">
            <rect width="50" height="50" fill="red"/>
          </g>
        </g>`,
      );
      const { objects } = await loadSVGFromString(svg);
      expect(objects).toHaveLength(1);
      expect(objects[0]!.clipPath).toBeDefined();
      expect(typeof objects[0]!.clipPath).not.toBe('string');
    });

    it('should not infinite-loop with triple-nested same clipPath', async () => {
      const svg = makeSVG(
        CIRCLE_CLIP,
        `<g clip-path="url(#c)">
          <g clip-path="url(#c)">
            <g clip-path="url(#c)">
              <rect width="80" height="80" fill="blue"/>
            </g>
          </g>
        </g>`,
      );
      const { objects } = await loadSVGFromString(svg);
      expect(objects).toHaveLength(1);
      expect(objects[0]!.clipPath).toBeDefined();
      expect(typeof objects[0]!.clipPath).not.toBe('string');
    });

    it('should resolve different clipPaths at different nesting levels independently', async () => {
      const svg = makeSVG(
        `<clipPath id="outer"><circle cx="50" cy="50" r="40"/></clipPath>
         <clipPath id="inner"><rect x="10" y="10" width="80" height="80"/></clipPath>`,
        `<g clip-path="url(#outer)">
          <g clip-path="url(#inner)">
            <rect width="60" height="60" fill="green"/>
          </g>
        </g>`,
      );
      const { objects } = await loadSVGFromString(svg);
      expect(objects).toHaveLength(1);
      expect(objects[0]!.clipPath).toBeDefined();
      expect(typeof objects[0]!.clipPath).not.toBe('string');
    });

    it('should resolve a multi-shape clipPath as a Group', async () => {
      const svg = makeSVG(
        `<clipPath id="multi">
          <circle cx="50" cy="50" r="40"/>
          <rect x="100" y="0" width="50" height="50"/>
        </clipPath>`,
        `<g clip-path="url(#multi)">
          <g clip-path="url(#multi)">
            <rect width="200" height="200" fill="purple"/>
          </g>
        </g>`,
        200,
      );
      const { objects } = await loadSVGFromString(svg);
      expect(objects).toHaveLength(1);
      expect(objects[0]!.clipPath).toBeDefined();
      expect(objects[0]!.clipPath).toBeInstanceOf(Group);
    });

    it('should delete clipPath property when it references a non-existent id', async () => {
      const svg = makeSVG(
        '',
        `<g clip-path="url(#nonExistent)">
          <rect width="50" height="50" fill="orange"/>
        </g>`,
      );
      const { objects } = await loadSVGFromString(svg);
      expect(objects).toHaveLength(1);
      expect(objects[0]!.clipPath).toBeUndefined();
    });

    it('should resolve clipPath applied directly on an element (not a group)', async () => {
      const svg = makeSVG(
        CIRCLE_CLIP,
        '<rect clip-path="url(#c)" width="100" height="100" fill="yellow"/>',
      );
      const { objects } = await loadSVGFromString(svg);
      expect(objects).toHaveLength(1);
      expect(objects[0]!.clipPath).toBeDefined();
      expect(typeof objects[0]!.clipPath).not.toBe('string');
    });

    it('should handle same clipPath on a group and on direct child elements', async () => {
      const svg = makeSVG(
        CIRCLE_CLIP,
        `<g clip-path="url(#c)">
          <rect clip-path="url(#c)" width="100" height="100" fill="red"/>
          <circle clip-path="url(#c)" cx="50" cy="50" r="30" fill="blue"/>
        </g>`,
      );
      const { objects } = await loadSVGFromString(svg);
      for (const obj of objects) {
        expect(obj!.clipPath).toBeDefined();
        expect(typeof obj!.clipPath).not.toBe('string');
      }
    });

    it('should resolve clipPath when transforms are present on groups', async () => {
      const svg = makeSVG(
        CIRCLE_CLIP,
        `<g clip-path="url(#c)" transform="scale(0.8)">
          <g clip-path="url(#c)" transform="translate(10,10)">
            <rect width="100" height="100" fill="red"/>
          </g>
        </g>`,
      );
      const { objects } = await loadSVGFromString(svg);
      expect(objects).toHaveLength(1);
      expect(objects[0]!.clipPath).toBeDefined();
      expect(typeof objects[0]!.clipPath).not.toBe('string');
    });
  });

  describe('image handling', () => {
    // Regression test for https://github.com/fabricjs/fabric.js/issues/11160
    it('should skip an image that fails to load and keep the other objects', async () => {
      const svg = makeSVG(
        '<linearGradient id="g"><stop offset="0" stop-color="red"/><stop offset="1" stop-color="blue"/></linearGradient>',
        `<image href="data:image/png;base64,AAAA" width="10" height="10"/>
        <rect width="40" height="40" fill="url(#g)"/>`,
      );
      const { objects } = await loadSVGFromString(svg);
      expect(objects).toHaveLength(2);
      expect(objects[0]).toBeNull();
      expect(objects[1]!.fill).toBeInstanceOf(Gradient);
    });
  });
});
