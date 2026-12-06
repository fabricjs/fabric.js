import { FabricText } from './Text';
import { IText } from '../IText/IText';
import { Textbox } from '../Textbox';
import { Group } from '../Group';
import { Canvas } from '../../canvas/Canvas';
import { graphemeSplit } from '../../util/lang_string';

import { describe, expect, it, test } from 'vitest';

function hasRedPixels(canvas: Canvas) {
  const ctx = canvas.getContext();
  const { data } = ctx.getImageData(0, 0, canvas.width, canvas.height);
  for (let i = 0; i < data.length; i += 4) {
    if (
      data[i] > 200 &&
      data[i + 1] < 50 &&
      data[i + 2] < 50 &&
      data[i + 3] > 200
    ) {
      return true;
    }
  }
  return false;
}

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
    [
      'FabricText',
      () =>
        new FabricText('Hello world', { left: 150, top: 75, fill: 'black' }),
    ],
    [
      'IText',
      () => new IText('Hello world', { left: 150, top: 75, fill: 'black' }),
    ],
    [
      'Textbox',
      () =>
        new Textbox('Hello world', {
          left: 150,
          top: 75,
          width: 200,
          fill: 'black',
        }),
    ],
  ])(
    'marks %s and cached ancestor groups dirty and re-renders selection styles',
    (_label, createText) => {
      const canvas = new Canvas(undefined, {
        width: 300,
        height: 150,
        enableRetinaScaling: false,
      });

      const text = createText();
      const innerGroup = new Group([text], { objectCaching: true });
      const outerGroup = new Group([innerGroup], { objectCaching: true });
      canvas.add(outerGroup);
      canvas.renderAll();

      expect(outerGroup.ownCaching).toBe(true);
      expect(text.dirty).toBe(false);
      expect(innerGroup.dirty).toBe(false);
      expect(outerGroup.dirty).toBe(false);
      expect(hasRedPixels(canvas)).toBe(false);

      // empty selection should not dirty text or ancestor groups
      text.setSelectionStyles({ textBackgroundColor: 'red' }, 0, 0);
      expect(text.dirty).toBe(false);
      expect(innerGroup.dirty).toBe(false);
      expect(outerGroup.dirty).toBe(false);

      if (text instanceof IText) {
        text.selectionStart = 0;
        text.selectionEnd = 5;
        text.setSelectionStyles({
          textBackgroundColor: 'red',
          underline: true,
        });
      } else {
        text.setSelectionStyles(
          { textBackgroundColor: 'red', underline: true },
          0,
          5,
        );
      }

      expect(text.dirty).toBe(true);
      expect(innerGroup.dirty).toBe(true);
      expect(outerGroup.dirty).toBe(true);
      expect(outerGroup.isCacheDirty(true)).toBe(true);

      canvas.renderAll();

      expect(text.dirty).toBe(false);
      expect(outerGroup.dirty).toBe(false);
      expect(hasRedPixels(canvas)).toBe(true);

      canvas.dispose();
    },
  );

  test('re-renders cached Textbox and single-level cached Group on setSelectionStyles', () => {
    const canvas = new Canvas(undefined, {
      width: 300,
      height: 150,
      enableRetinaScaling: false,
      preserveObjectStacking: true,
    });

    const textbox = new Textbox('Hello world', {
      left: 150,
      top: 75,
      width: 200,
      fill: 'black',
      objectCaching: true,
    });
    canvas.add(textbox);
    canvas.renderAll();

    expect(textbox.dirty).toBe(false);
    expect(hasRedPixels(canvas)).toBe(false);

    textbox.setSelectionStyles({ textBackgroundColor: 'red' }, 0, 5);
    expect(textbox.dirty).toBe(true);

    canvas.renderAll();
    expect(textbox.dirty).toBe(false);
    expect(hasRedPixels(canvas)).toBe(true);

    canvas.remove(textbox);

    const iText = new IText('Hello world', {
      left: 150,
      top: 75,
      fill: 'black',
    });
    const group = new Group([iText], {
      objectCaching: true,
      interactive: true,
      subTargetCheck: true,
    });
    canvas.add(group);
    canvas.setActiveObject(iText);
    iText.enterEditing();
    iText.selectionStart = 0;
    iText.selectionEnd = 5;
    canvas.renderAll();

    expect(group.dirty).toBe(false);
    expect(hasRedPixels(canvas)).toBe(false);

    iText.setSelectionStyles({ textBackgroundColor: 'red', underline: true });
    expect(iText.dirty).toBe(true);
    expect(group.dirty).toBe(true);

    canvas.renderAll();
    expect(group.dirty).toBe(false);
    expect(hasRedPixels(canvas)).toBe(true);
    expect(canvas.contextTopDirty).toBe(true);

    iText.exitEditing();
    canvas.dispose();
  });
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
