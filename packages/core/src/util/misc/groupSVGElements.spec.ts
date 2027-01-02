import { describe, expect, it } from 'vitest';
import { Group, loadSVGFromString, Polygon, Rect } from '../../../../../fabric';
import { groupSVGElements } from './groupSVGElements';

const SVG_WITH_1_ELEMENT =
  '<?xml version="1.0"?>\
    <!DOCTYPE svg PUBLIC "-//W3C//DTD SVG 1.1//EN" "http://www.w3.org/Graphics/SVG/1.1/DTD/svg11.dtd">\
    <svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink">\
      <polygon fill="red" stroke="blue" stroke-width="10" points="350, 75 379,161 469,161\
        397,215 423,301 350,250 277,301 303,215 231,161 321,161" />\
    </svg>';

const SVG_WITH_2_ELEMENTS =
  '<?xml version="1.0"?>\
    <!DOCTYPE svg PUBLIC "-//W3C//DTD SVG 1.1//EN" "http://www.w3.org/Graphics/SVG/1.1/DTD/svg11.dtd">\
    <svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink">\
      <polygon fill="red" stroke="blue" stroke-width="10" points="350, 75 379,161 469,161\
        397,215 423,301 350,250 277,301 303,215 231,161 321,161" />\
      <polygon fill="red" stroke="blue" stroke-width="10" points="350, 75 379,161 469,161\
        397,215 423,301 350,250 277,301 303,215 231,161 321,161" />\
    </svg>';

const SVG_WITH_VIEWBOX =
  '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100">\
      <rect x="10" y="20" width="30" height="40" stroke-width="0" />\
    </svg>';

describe('groupSVGElements', () => {
  describe('groupSVGElements', () => {
    it('returns the element when only one SVG element is provided', async () => {
      const { objects, options } = await loadSVGFromString(SVG_WITH_1_ELEMENT);
      // @ts-expect-error -- TODO: objects can also be array of nulls?
      const group1 = groupSVGElements(objects, options);

      expect(group1 instanceof Polygon).toBeTruthy();
    });

    it('returns a Group when multiple SVG elements are provided', async () => {
      const { objects, options } = await loadSVGFromString(SVG_WITH_2_ELEMENTS);
      // @ts-expect-error -- TODO: objects can also be array of nulls?
      const group2 = groupSVGElements(objects, options);

      expect(group2).toBeInstanceOf(Group);
    });

    it('returns a Group sized to the viewBox when preserveViewBox is set', async () => {
      const { objects, options } = await loadSVGFromString(SVG_WITH_VIEWBOX);
      // @ts-expect-error -- TODO: objects can also be array of nulls?
      const group = groupSVGElements(objects, options, {
        preserveViewBox: true,
      });

      expect(group).toBeInstanceOf(Group);
      const rect = (group as Group).item(0) as Rect;
      expect(rect).toBeInstanceOf(Rect);
      expect(group.getBoundingRect()).toEqual({
        left: 0,
        top: 0,
        width: 100,
        height: 100,
      });
      expect(rect.getBoundingRect()).toEqual({
        left: 10,
        top: 20,
        width: 30,
        height: 40,
      });

      // #6147: scaling keeps the viewBox margins around the content
      group.scaleToWidth(200);
      const groupBounds = group.getBoundingRect();
      const rectBounds = rect.getBoundingRect();
      expect(groupBounds.width).toBeCloseTo(200);
      expect(rectBounds.left - groupBounds.left).toBeCloseTo(20);
      expect(rectBounds.top - groupBounds.top).toBeCloseTo(40);
      expect(rectBounds.width).toBeCloseTo(60);
      expect(rectBounds.height).toBeCloseTo(80);
    });
  });
});
