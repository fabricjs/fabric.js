import { FabricText } from './Text';
import { IText } from '../IText/IText';
import { Textbox } from '../Textbox';
import { Group } from '../Group';
import { graphemeSplit } from '../../util/lang_string';

import { describe, expect, it, test } from 'vitest';

describe('setSelectionStyles', () => {
  test('will set properties at the correct position', () => {
    const text = new FabricText('Hello', {
      styles: {
        0: {
          0: {
            fontSize: 33,
            fill: 'blue',
            deltaY: 44,
          },
        },
      },
    });
    const [style1, style2] = text.getSelectionStyles(0, 2);
    expect(style1.fontSize).toBe(33);
    expect(style1.deltaY).toBe(44);
    expect(style1.fill).toBe('blue');
    expect(style2).toEqual({});
    text.setSelectionStyles(
      {
        fontSize: undefined,
        deltaY: 0,
      },
      0,
      2,
    );
    const [style1After, style2After] = text.getSelectionStyles(0, 2);
    expect(Object.hasOwn(style1After, 'fontSize')).toBe(false);
    expect(style1After.deltaY).toBe(0);
    expect(style1After.fill).toBe('blue');
    expect(style2After).toEqual({
      deltaY: 0,
    });
  });

  test.each([
    ['FabricText', () => new FabricText('Hello world')],
    ['IText', () => new IText('Hello world')],
    ['Textbox', () => new Textbox('Hello world', { width: 200 })],
  ])(
    'marks %s and cached ancestor groups dirty only for non-empty selections',
    (_label, createText) => {
      const text = createText();
      const innerGroup = new Group([text], { objectCaching: true });
      const outerGroup = new Group([innerGroup], { objectCaching: true });

      text.dirty = false;
      innerGroup.dirty = false;
      outerGroup.dirty = false;

      text.setSelectionStyles({ underline: true }, 0, 0);
      expect(text.dirty).toBe(false);
      expect(innerGroup.dirty).toBe(false);
      expect(outerGroup.dirty).toBe(false);

      if (text instanceof IText) {
        text.selectionStart = 0;
        text.selectionEnd = 5;
        text.setSelectionStyles({ underline: true });
      } else {
        text.setSelectionStyles({ underline: true }, 0, 5);
      }

      expect(text.dirty).toBe(true);
      expect(innerGroup.dirty).toBe(true);
      expect(outerGroup.dirty).toBe(true);
    },
  );
});

describe('toObject', () => {
  it('Will serialize text with graphemes in mind', () => {
    const text = new FabricText('🤩🤩\nHello', {
      styles: {
        1: {
          0: {
            fontSize: 40,
          },
        },
      },
    });
    const serializedStyles = text.toObject().styles;
    expect(serializedStyles).toEqual([
      { start: 2, end: 3, style: { fontSize: 40 } },
    ]);
    expect(serializedStyles[0].start).toEqual(
      graphemeSplit(text.textLines[0]).length,
    );
  });
});
