import {
  getElementContentBox,
  getElementOffset,
  makeElementUnselectable,
} from './util';
import { getFabricDocument } from '../../env';
import { NONE } from '../../constants';

import { describe, expect, it, vi } from 'vitest';

describe('DOMManagers utils', () => {
  describe('makeElementUnselectable', () => {
    it('makes element not selectable', () => {
      const el = getFabricDocument().createElement('p');
      el.appendChild(getFabricDocument().createTextNode('foo'));
      const returnedEl = makeElementUnselectable(el);
      expect(returnedEl).toBe(el);
      expect(el.style.userSelect).toBe(NONE);
    });
    it('replace onselectstart if exists', () => {
      const el = getFabricDocument().createElement('p');
      el.appendChild(getFabricDocument().createTextNode('foo'));
      el.onselectstart = () => 'fail';
      expect(el.onselectstart({} as Event)).toBe('fail');
      makeElementUnselectable(el);
      expect(el.onselectstart).toBeTruthy();
      if (el.onselectstart) {
        expect(el.onselectstart({} as Event)).toBe(false);
      }
    });
  });

  describe('getElementContentBox and getElementOffset', () => {
    const createStyledBox = (
      style: Partial<CSSStyleDeclaration>,
      rect: DOMRect,
      offsetSize?: { width: number; height: number },
    ) => {
      const el = getFabricDocument().createElement('div');
      Object.assign(el.style, style);
      getFabricDocument().body.appendChild(el);
      vi.spyOn(el, 'getBoundingClientRect').mockReturnValue(rect);
      if (offsetSize) {
        Object.defineProperty(el, 'offsetWidth', {
          value: offsetSize.width,
          configurable: true,
        });
        Object.defineProperty(el, 'offsetHeight', {
          value: offsetSize.height,
          configurable: true,
        });
      }
      return el;
    };

    it('excludes asymmetric CSS border and padding from content box', () => {
      const el = createStyledBox(
        {
          borderLeft: '10px solid black',
          borderRight: '30px solid black',
          borderTop: '20px solid black',
          borderBottom: '40px solid black',
          paddingLeft: '5px',
          paddingRight: '15px',
          paddingTop: '10px',
          paddingBottom: '20px',
        },
        new DOMRect(100, 50, 360, 390),
        { width: 360, height: 390 },
      );
      try {
        expect(getElementContentBox(el)).toEqual({
          left: 115,
          top: 80,
          width: 300,
          height: 300,
        });
        expect(getElementOffset(el)).toEqual({
          left: 115,
          top: 80,
        });
      } finally {
        el.remove();
      }
    });

    it('scales border and padding insets under CSS transform scaling', () => {
      const el = createStyledBox(
        { border: '40px solid black', padding: '10px' },
        new DOMRect(20, 30, 800, 800),
        { width: 400, height: 400 },
      );
      try {
        expect(getElementContentBox(el)).toEqual({
          left: 120,
          top: 130,
          width: 600,
          height: 600,
        });
        expect(getElementOffset(el)).toEqual({
          left: 120,
          top: 130,
        });
      } finally {
        el.remove();
      }
    });

    it('clamps collapsed dimensions independently without dropping the valid axis', () => {
      const hidden = createStyledBox(
        { border: '40px solid black' },
        new DOMRect(0, 0, 0, 0),
      );
      const singleAxisCollapsed = createStyledBox(
        {
          borderLeft: '10px solid black',
          borderRight: '10px solid black',
        },
        new DOMRect(0, 0, 20, 300),
        { width: 20, height: 300 },
      );
      try {
        expect(getElementContentBox(hidden)).toMatchObject({
          width: 0,
          height: 0,
        });
        expect(getElementContentBox(singleAxisCollapsed)).toEqual({
          left: 10,
          top: 0,
          width: 0,
          height: 300,
        });
      } finally {
        hidden.remove();
        singleAxisCollapsed.remove();
      }
    });
  });
});
