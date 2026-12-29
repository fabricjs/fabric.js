import { loadSVGFromString } from '../../../../fabric';
import { Group } from '../shapes/Group';
import { Gradient } from '../gradient/Gradient';
import { describe, it, expect } from 'vitest';
import { getFabricWindow } from '../env';
import { parseSVGDocument } from './parseSVGDocument';

function makeSVG(defs: string, body: string, size = 100) {
  return `<svg width="${size}" height="${size}" viewBox="0 0 ${size} ${size}" xmlns="http://www.w3.org/2000/svg">
  <defs>${defs}</defs>
  ${body}
</svg>`;
}

const CIRCLE_CLIP =
  '<clipPath id="c"><circle cx="50" cy="50" r="40"/></clipPath>';

describe('ElementsParser', () => {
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
