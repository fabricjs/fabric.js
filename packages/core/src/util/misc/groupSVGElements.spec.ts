import { describe, expect, it } from 'vitest';
import { Group, loadSVGFromString, Polygon } from '../../../../../fabric';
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

    it('keeps the viewport center when the SVG clips its artwork to the viewBox', async () => {
      const { objects, options } = await loadSVGFromString(`
        <svg xmlns="http://www.w3.org/2000/svg" width="160" height="80" viewBox="50 25 80 40">
          <defs><clipPath id="crop"><rect x="50" y="25" width="80" height="40"/></clipPath></defs>
          <g clip-path="url(#crop)">
            <rect width="200" height="100"/>
            <rect x="60" y="30" width="10" height="10"/>
          </g>
        </svg>`);
      const elements = objects.filter((obj) => !!obj);
      const group = groupSVGElements(elements, options);
      expect(group.getBoundingRect()).toEqual({
        left: 0,
        top: 0,
        width: 160,
        height: 80,
      });
      expect(elements[1].getCenterPoint()).toEqual({ x: 30, y: 20 });

      group
        .set({ originX: 'left', originY: 'top', left: 30, top: 30 })
        .scale(0.5);
      expect(group.getCenterPoint()).toEqual({ x: 70, y: 50 });
      expect(elements[1].getCenterPoint()).toEqual({ x: 45, y: 40 });

      const restored = await Group.fromObject((group as Group).toObject());
      restored.triggerLayout();
      expect(restored.getBoundingRect()).toEqual(group.getBoundingRect());
      expect(restored.item(1).getCenterPoint()).toEqual({ x: 45, y: 40 });
    });

    it('keeps content bounds for a clip offset from the viewport', async () => {
      const { objects, options } = await loadSVGFromString(`
        <svg xmlns="http://www.w3.org/2000/svg" width="100" height="100">
          <defs><clipPath id="crop"><rect x="10" width="100" height="100"/></clipPath></defs>
          <g clip-path="url(#crop)" stroke-width="0">
            <rect width="100" height="100"/>
            <rect x="100" width="10" height="100"/>
          </g>
        </svg>`);
      const group = groupSVGElements(
        objects.filter((obj) => !!obj),
        options,
      );
      expect(group.width).toBe(110);
    });
  });
});
