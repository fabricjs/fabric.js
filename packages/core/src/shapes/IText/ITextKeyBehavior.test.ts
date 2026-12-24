import { config } from '../../config';
import { noop } from '../../constants';
import { getEnv, getFabricWindow } from '../../env';
import { IText } from './IText';
import { expect, vi, describe, test, beforeEach, afterEach } from 'vitest';
import { Canvas } from '../../canvas/Canvas';
import { Group } from '../Group';
import { Rect } from '../Rect';
import { Textbox } from '../Textbox';

const keybEventShiftFalse = { shiftKey: false } as KeyboardEvent;
const keybEventShiftTrue = { shiftKey: true } as KeyboardEvent;

const selectAllEvent = (modifier: 'ctrlKey' | 'metaKey') =>
  new (getFabricWindow().KeyboardEvent)('keydown', {
    keyCode: 65,
    [modifier]: true,
  });

const textArgs = [
  'select this text',
  { fontSize: 24, selectionColor: 'red' },
] as const;

describe.each([
  { name: 'IText', createText: () => new IText(...textArgs) },
  { name: 'Textbox', createText: () => new Textbox(...textArgs) },
])('$name select-all highlight', ({ createText }) => {
  describe.each([true, false])('objectCaching=%s', (objectCaching) => {
    describe.each([true, false])('clipPath=%s', (clipped) => {
      test.each(['ctrlKey', 'metaKey'] as const)(
        'preserves grouped selection after %s+A',
        async (modifier) => {
          const canvas = new Canvas(undefined, { width: 300, height: 150 });
          const text = createText();
          const group = new Group([text], {
            left: 20,
            top: 20,
            selectable: false,
            subTargetCheck: true,
            interactive: true,
            objectCaching,
            ...(clipped && {
              clipPath: new Rect({ width: 300, height: 150 }),
            }),
          });
          try {
            canvas.add(group);
            text.enterEditing();
            text.abortCursorAnimation();
            canvas.renderAll();
            const requestRender = vi.spyOn(canvas, 'requestRenderAll');
            text.onKeyDown(selectAllEvent(modifier));

            expect(text.getSelectedText()).toBe(text.text);
            await new Promise<void>((resolve) =>
              getFabricWindow().requestAnimationFrame(() => resolve()),
            );
            expect(
              canvas.contextTop
                .getImageData(0, 0, 300, 150)
                .data.some((value, index) => index % 4 === 3 && value > 0),
            ).toBe(true);
            expect(requestRender).not.toHaveBeenCalled();
          } finally {
            await canvas.dispose();
          }
        },
      );
    });
  });
});

describe('IText select-all redraw', () => {
  test.each(['ctrlKey', 'metaKey'] as const)(
    'ends composition and redraws the full selection after %s+A',
    async (modifier) => {
      const canvas = new Canvas(undefined, { width: 300, height: 150 });
      const text = new IText('select this text');
      try {
        canvas.add(text);
        text.enterEditing();
        text.abortCursorAnimation();
        canvas.renderAll();
        Object.assign(text, { inCompositionMode: true });
        const requestRender = vi.spyOn(canvas, 'requestRenderAll');
        text.onKeyDown(selectAllEvent(modifier));
        expect(text).toHaveProperty('inCompositionMode', false);
        expect(text.getSelectedText()).toBe(text.text);
        expect(requestRender).not.toHaveBeenCalled();
      } finally {
        await canvas.dispose();
      }
    },
  );
});

describe('IText custom keyboard mappings', () => {
  test.each(['ltr', 'rtl'] as const)(
    'requests a full render when an arrow maps to exitEditing in %s text',
    async (direction) => {
      const canvas = new Canvas(undefined);
      const text = new IText('select this text', { direction });
      try {
        canvas.add(text);
        text.enterEditing();
        text.abortCursorAnimation();
        canvas.renderAll();
        const map = direction === 'rtl' ? 'keysMapRtl' : 'keysMap';
        text[map] = { ...text[map], 38: 'exitEditing' };
        const requestRender = vi.spyOn(canvas, 'requestRenderAll');
        text.onKeyDown({
          keyCode: 38,
          stopImmediatePropagation: noop,
          preventDefault: noop,
        } as KeyboardEvent);
        expect(text.isEditing).toBe(false);
        expect(requestRender).toHaveBeenCalled();
      } finally {
        await canvas.dispose();
      }
    },
  );

  test.each(['keysMap', 'ctrlKeysMapDown'] as const)(
    'still requests a render when %s maps Ctrl+A to exitEditing',
    async (map) => {
      const canvas = new Canvas(undefined);
      const text = new IText('select this text');
      try {
        canvas.add(text);
        text.enterEditing();
        text.abortCursorAnimation();
        canvas.renderAll();
        text[map] = { ...text[map], 65: 'exitEditing' };
        const requestRender = vi.spyOn(canvas, 'requestRenderAll');
        text.onKeyDown({
          keyCode: 65,
          ctrlKey: true,
          stopImmediatePropagation: noop,
          preventDefault: noop,
        } as KeyboardEvent);
        expect(text.isEditing).toBe(false);
        expect(requestRender).toHaveBeenCalled();
      } finally {
        await canvas.dispose();
      }
    },
  );

  test.each(['keysMap', 'keysMapRtl', 'ctrlKeysMapDown'] as const)(
    'preserves grouped selection when %s maps another key to cmdAll',
    async (map) => {
      const canvas = new Canvas(undefined, { width: 300, height: 150 });
      const text = new IText('select this text', {
        fontSize: 24,
        selectionColor: 'red',
        direction: map === 'keysMapRtl' ? 'rtl' : 'ltr',
      });
      const group = new Group([text], {
        left: 20,
        top: 20,
        selectable: false,
        subTargetCheck: true,
        interactive: true,
      });
      try {
        canvas.add(group);
        text.enterEditing();
        text.abortCursorAnimation();
        canvas.renderAll();
        text[map] = { ...text[map], 66: 'cmdAll' };
        const requestRender = vi.spyOn(canvas, 'requestRenderAll');
        text.onKeyDown({
          keyCode: 66,
          ctrlKey: true,
          stopImmediatePropagation: noop,
          preventDefault: noop,
        } as KeyboardEvent);
        expect(text.getSelectedText()).toBe(text.text);
        await new Promise<void>((resolve) =>
          getFabricWindow().requestAnimationFrame(() => resolve()),
        );
        expect(
          canvas.contextTop
            .getImageData(0, 0, 300, 150)
            .data.some((value, index) => index % 4 === 3 && value > 0),
        ).toBe(true);
        expect(requestRender).not.toHaveBeenCalled();
      } finally {
        await canvas.dispose();
      }
    },
  );
});

describe('IText move cursor', () => {
  let iText: IText;
  describe('selection changes', () => {
    const _initDelayedMock = vi.fn();
    const selectionMock = vi.fn();
    beforeEach(() => {
      _initDelayedMock.mockClear();
      iText = new IText('test need some word\nsecond line');
      iText.initDelayedCursor = _initDelayedMock;
      iText.on('selection:changed', selectionMock);
    });
    afterEach(() => {
      iText.dispose();
      selectionMock.mockClear();
    });
    test('enterEditing does not use delayedCursor', () => {
      const tick = vi.spyOn(iText, '_tick');
      iText.enterEditing();
      // enter editing will set the cursor and set selection to 1
      expect(selectionMock).toHaveBeenCalledTimes(1);
      expect(tick).toBeCalledWith();
      expect(_initDelayedMock).not.toHaveBeenCalled();
    });
    test('enterEditing and onInput', () => {
      iText.enterEditing();
      expect(iText.text.includes('__UNIQUE_TEXT_')).toBe(false);
      const event = new (getFabricWindow().InputEvent)('input', {
        inputType: 'insertText',
        data: '__UNIQUE_TEXT_',
        composed: true,
      });
      // manually crafted events have `isTrusted` as false so they won't interact with the html element
      iText.hiddenTextarea!.value = `__UNIQUE_TEXT_${
        iText.hiddenTextarea!.value
      }`;
      iText.hiddenTextarea!.dispatchEvent(event);
      expect(iText.text.includes('__UNIQUE_TEXT_')).toBe(true);
    });
    test.each([
      // [anchorX, textAlign, direction]
      ['left', 'left', 'ltr'],
      ['right', 'right', 'ltr'],
      ['left', 'justify', 'ltr'],
      ['right', 'justify', 'rtl'],
    ] as const)(
      'getPositionByOrigin (%s, top) unchanged after input for textAlign=%s dir=%s',
      (anchorX, textAlign, direction) => {
        const iText = new IText('', { fontSize: 20 });
        iText.textAlign = textAlign;
        iText.direction = direction;
        iText.enterEditing();

        const before = iText.getPositionByOrigin(anchorX, 'top');
        const beforeWidth = iText.width;
        const event = new (getFabricWindow().InputEvent)('input', {
          inputType: 'insertText',
          data: '__UNIQUE_TEXT_',
          composed: true,
        });
        // manually crafted events have `isTrusted` as false so they won't interact with the html element
        iText.hiddenTextarea!.value = `__UNIQUE_TEXT_${iText.hiddenTextarea!.value}`;
        iText.hiddenTextarea!.dispatchEvent(event);

        const after = iText.getPositionByOrigin(anchorX, 'top');

        expect(after).toEqual(before);
        expect(iText.width).not.toEqual(beforeWidth);
        iText.exitEditing();
        iText.dispose();
      },
    );
    test('updateFromTextArea calls setDimensions', () => {
      iText.enterEditing();
      expect(iText.width).toBeLessThan(400); // 'iText is less than 400px'
      iText.hiddenTextarea!.value = `more more more more text ${
        iText.hiddenTextarea!.value
      }`;
      iText.updateFromTextArea();
      expect(iText.width).toBeGreaterThan(700); // 'iText is now more than 700px'
      expect(_initDelayedMock).toBeCalledWith(); // restart curso animation
    });
    test('selectAll', () => {
      iText.selectAll();
      expect(selectionMock).toHaveBeenCalledTimes(1); // 'should fire once on selectAll';
      expect(iText.selectionStart).toBe(0); // 'should start from 0';
      expect(iText.selectionEnd).toBe(31); // 'should end at end of text';
      expect(_initDelayedMock).not.toBeCalled(); // no cursor animation changes
    });
    test('selectWord', () => {
      iText.selectionStart = 2;
      iText.selectionEnd = 2;
      iText.selectWord();
      expect(selectionMock).toHaveBeenCalledTimes(1); // 'should fire once on selectWord
      expect(iText.selectionStart).toBe(0); // ' 'should start at word start');
      expect(iText.selectionEnd).toBe(4); // ' 'should end at word end');
      expect(_initDelayedMock).not.toBeCalled(); // no cursor animation changes
    });
    test('selectLine', () => {
      iText.selectionStart = 2;
      iText.selectionEnd = 2;
      iText.selectLine();
      expect(selectionMock).toHaveBeenCalledTimes(1); // 'should fire once on selectLine');
      expect(iText.selectionStart).toBe(0); // 'should start at line start');
      expect(iText.selectionEnd).toBe(19); // 'should end at line end');
      expect(_initDelayedMock).not.toBeCalled(); // no cursor animation changes
    });
    test('moveCursorLeft', () => {
      iText.selectionStart = 2;
      iText.selectionEnd = 2;
      iText.moveCursorLeft(keybEventShiftFalse);
      expect(selectionMock).toHaveBeenCalledTimes(1); //  'should fire once on moveCursorLeft');
      expect(iText.selectionStart).toBe(1); //  'should be 1 less than 2');
      expect(iText.selectionEnd).toBe(1); //  'should be 1 less than 2');
      expect(_initDelayedMock).toBeCalledWith(); // moving cursor with keyboard restart cursor animation
    });
    test('moveCursorRight', () => {
      iText.selectionStart = 2;
      iText.selectionEnd = 2;
      iText.moveCursorRight(keybEventShiftFalse);
      expect(selectionMock).toHaveBeenCalledTimes(1); //  'should fire once on moveCursorLeft');
      expect(iText.selectionStart).toBe(3); //  'should be 1 more than 2');
      expect(iText.selectionEnd).toBe(3); //  'should be 1 more than 2');
      expect(_initDelayedMock).toBeCalledWith(); // moving cursor with keyboard restart cursor animation
    });
    test('moveCursorDown', () => {
      iText.selectionStart = 2;
      iText.selectionEnd = 2;
      iText.moveCursorDown(keybEventShiftFalse);
      expect(selectionMock).toHaveBeenCalledTimes(1); // 'should fire once on moveCursorDown');
      expect(iText.selectionStart).toBe(22); // 'should be on second line');
      expect(iText.selectionEnd).toBe(22); // 'should be on second line');
      expect(_initDelayedMock).toBeCalledWith();
      _initDelayedMock.mockClear();
      iText.moveCursorDown(keybEventShiftFalse);
      expect(selectionMock).toHaveBeenCalledTimes(2); // 'should fire once on moveCursorDown');
      expect(iText.selectionStart).toBe(31); // 'should be at end of text');
      expect(iText.selectionEnd).toBe(31); // 'should be at end of text');
      expect(_initDelayedMock).toBeCalledWith();
    });

    test('moveCursorUp', () => {
      iText.selectionStart = 22;
      iText.selectionEnd = 22;
      iText.moveCursorUp(keybEventShiftFalse);
      expect(selectionMock).toHaveBeenCalledTimes(1); // should fire once on moveCursorUp');
      expect(iText.selectionStart).toBe(2); // should be back to first line');
      expect(iText.selectionEnd).toBe(2); // should be back on first line');
      expect(_initDelayedMock).toBeCalledWith();
      _initDelayedMock.mockClear();
      iText.moveCursorUp(keybEventShiftFalse);
      expect(selectionMock).toHaveBeenCalledTimes(2); // should fire once on moveCursorUp');
      expect(iText.selectionStart).toBe(0); // should be back to first line');
      expect(iText.selectionEnd).toBe(0); // should be back on first line');
      expect(_initDelayedMock).toBeCalledWith();
    });

    test('moveCursorLeft or up with no change', () => {
      iText.selectionStart = 0;
      iText.selectionEnd = 0;
      iText.moveCursorLeft(keybEventShiftFalse);
      expect(selectionMock).toHaveBeenCalledTimes(0); // should not fire with no change');
      expect(iText.selectionStart).toBe(0); // should not move');
      expect(iText.selectionEnd).toBe(0); // should not move');
      expect(_initDelayedMock).not.toBeCalled();
      iText.moveCursorUp(keybEventShiftFalse);
      expect(selectionMock).toHaveBeenCalledTimes(0); // should not fire with no change');
      expect(iText.selectionStart).toBe(0); // should not move');
      expect(iText.selectionEnd).toBe(0); // should not move');
      expect(_initDelayedMock).not.toBeCalled();
    });

    test('moveCursorRight or down with not change', () => {
      iText.selectionStart = 31;
      iText.selectionEnd = 31;
      iText.moveCursorRight(keybEventShiftFalse);
      expect(selectionMock).toHaveBeenCalledTimes(0); // should not fire with no change');
      expect(iText.selectionStart).toBe(31); // should not move');
      expect(iText.selectionEnd).toBe(31); // should not move');
      expect(_initDelayedMock).not.toBeCalled();
      iText.moveCursorDown(keybEventShiftFalse);
      expect(selectionMock).toHaveBeenCalledTimes(0); // should not fire with no change');
      expect(iText.selectionStart).toBe(31); // should not move');
      expect(iText.selectionEnd).toBe(31); // should not move');
      expect(_initDelayedMock).not.toBeCalled();
    });

    test('moveCursorUp from multi selection to cursor selection', () => {
      iText.selectionStart = 28;
      iText.selectionEnd = 31;
      iText.moveCursorUp(keybEventShiftFalse);
      expect(selectionMock).toHaveBeenCalledTimes(1); // should fire');
      expect(iText.selectionStart).toBe(9); // should move to upper line start');
      expect(iText.selectionEnd).toBe(9); // should move to upper line end');
      expect(_initDelayedMock).toBeCalledWith();
    });

    test('moveCursorDown from multi selection to cursor selection', () => {
      iText.selectionStart = 1;
      iText.selectionEnd = 4;
      iText.moveCursorDown(keybEventShiftFalse);
      expect(selectionMock).toHaveBeenCalledTimes(1); // should fire');
      expect(iText.selectionStart).toBe(24); // should move to down line');
      expect(iText.selectionEnd).toBe(24); // should move to down line');
      expect(_initDelayedMock).toBeCalledWith();
    });

    test('moveCursorRight from multi selection to cursor selection', () => {
      iText.selectionStart = 1;
      iText.selectionEnd = 4;
      iText.moveCursorRight(keybEventShiftFalse);
      expect(selectionMock).toHaveBeenCalledTimes(1); // should fire');
      expect(iText.selectionStart).toBe(4); // should move to right by 1');
      expect(iText.selectionEnd).toBe(4); // should move to right by 1');
      expect(_initDelayedMock).toBeCalledWith();
    });

    test('moveCursorLeft from multi selection to cursor selection', () => {
      iText.selectionStart = 28;
      iText.selectionEnd = 31;
      iText.moveCursorLeft(keybEventShiftFalse);
      expect(selectionMock).toHaveBeenCalledTimes(1); // should fire');
      expect(iText.selectionStart).toBe(28); // should move to selection Start');
      expect(iText.selectionEnd).toBe(28); // should move to selection Start');
      expect(_initDelayedMock).toBeCalledWith();
    });

    test('moveCursor at start with shift', () => {
      iText.selectionStart = 1;
      iText.selectionEnd = 1;
      iText.moveCursorLeft(keybEventShiftTrue);
      expect(selectionMock).toHaveBeenCalledTimes(1);
      expect(_initDelayedMock).toBeCalledWith(); // will start the animation and then abort it
      _initDelayedMock.mockClear();
      iText.moveCursorLeft(keybEventShiftTrue); // do it again
      expect(selectionMock).toHaveBeenCalledTimes(1); // should not fire with no change');
      expect(iText.selectionStart).toBe(0); // should not move');
      expect(iText.selectionEnd).toBe(1); // should not move');
      expect(_initDelayedMock).not.toBeCalled();
      iText.moveCursorUp(keybEventShiftTrue);
      expect(selectionMock).toHaveBeenCalledTimes(1); // should not fire with no change');
      expect(iText.selectionStart).toBe(0); // should not move');
      expect(iText.selectionEnd).toBe(1); // should not move');
      expect(_initDelayedMock).not.toBeCalled();
      iText.moveCursorRight(keybEventShiftTrue);
      expect(selectionMock).toHaveBeenCalledTimes(2); // this time it changes back to single selection;
      expect(iText.selectionStart).toBe(1); // should not move');
      expect(iText.selectionEnd).toBe(1); // should not move');
      expect(_initDelayedMock).toBeCalledWith();
    });

    test('moveCursor at end with shift', () => {
      iText.selectionStart = 30;
      iText.selectionEnd = 30;
      iText.moveCursorRight(keybEventShiftTrue);
      expect(selectionMock).toHaveBeenCalledTimes(1);
      expect(iText.selectionStart).toBe(30); // multi selection now;
      expect(iText.selectionEnd).toBe(31); // multi selection now;
      expect(_initDelayedMock).toBeCalledWith(); // will start the animation and then abort it
      _initDelayedMock.mockClear();
      iText.moveCursorRight(keybEventShiftTrue);
      expect(selectionMock).toHaveBeenCalledTimes(1); // should fire with no change
      expect(iText.selectionStart).toBe(30); // should not move');
      expect(iText.selectionEnd).toBe(31); // should not move');
      expect(_initDelayedMock).not.toBeCalled();
      iText.moveCursorDown(keybEventShiftTrue);
      expect(selectionMock).toHaveBeenCalledTimes(1); // should fire with no change
      expect(iText.selectionStart).toBe(30); // should not move');
      expect(iText.selectionEnd).toBe(31); // should not move');
      expect(_initDelayedMock).not.toBeCalled();
      iText.moveCursorLeft(keybEventShiftTrue);
      expect(selectionMock).toHaveBeenCalledTimes(2); // now it changed back to 2
      expect(iText.selectionStart).toBe(30); // should not move');
      expect(iText.selectionEnd).toBe(30); // should not move');
      expect(_initDelayedMock).toBeCalledWith();
    });
  });
  test('keydown calls key maps', () => {
    const event = {
      stopPropagation: noop,
      stopImmediatePropagation: noop,
      preventDefault: noop,
      ctrlKey: false,
      keyCode: 0,
    } as KeyboardEvent;
    const fired: string[] = [];
    class TestIText extends IText {
      __test_default() {
        fired.push('default');
      }
      __test_rtl() {
        fired.push('rtl');
      }
      __test_ctrl() {
        fired.push('ctrl');
      }
    }
    const iText = new TestIText('test', {
      fontSize: 25,
      styles: { 0: { 0: { fill: 'red' }, 1: { fill: 'blue' } } },
    });
    iText.isEditing = true;
    iText.keysMap = { 0: `__test_default` };
    iText.keysMapRtl = { 0: `__test_rtl` };
    iText.ctrlKeysMapDown = { 1: `__test_ctrl` };
    iText.onKeyDown(event);
    expect(fired).toEqual(['default']);
    iText.direction = 'rtl';
    iText.onKeyDown(event);
    expect(fired).toEqual(['default', 'rtl']);
    iText.onKeyDown({ ...event, ctrlKey: true, keyCode: 1 });
    expect(fired).toEqual(['default', 'rtl', 'ctrl']);
  });
  test('keyup of ctrl/cmd + x does not throw', () => {
    const iText = new IText('test');
    iText.isEditing = true;
    const event = { keyCode: 88 } as KeyboardEvent;
    expect(() => iText.onKeyUp({ ...event, ctrlKey: true })).not.toThrow();
    expect(() => iText.onKeyUp({ ...event, metaKey: true })).not.toThrow();
  });

  test('copy', () => {
    const { copyPasteData } = getEnv();
    const iText = new IText('test', {
      fontSize: 25,
      styles: { 0: { 0: { fill: 'red' }, 1: { fill: 'blue' } } },
    });
    iText.selectionStart = 0;
    iText.selectionEnd = 2;
    iText.copy();
    expect(copyPasteData.copiedText).toBe('te'); // it copied first 2 characters');
    expect(copyPasteData.copiedTextStyle![0].fill).toEqual(
      iText.styles[0][0].fill,
    ); // 'style is cloned'
    expect(copyPasteData.copiedTextStyle![1].fill).toBe(
      iText.styles[0][1].fill,
    ); // 'style is referenced'
    expect(iText.styles[0][1].fontSize).toBe(undefined); // style had not fontSize');
    expect(copyPasteData.copiedTextStyle![1].fontSize).toBe(25); // style took fontSize from text element'
  });

  test('copy with fabric.config.disableStyleCopyPaste', () => {
    const { copyPasteData } = getEnv();
    const iText = new IText('test', {
      fontSize: 25,
      styles: { 0: { 0: { fill: 'red' }, 1: { fill: 'blue' } } },
    });
    iText.selectionStart = 0;
    iText.selectionEnd = 2;
    config.configure({ disableStyleCopyPaste: true });
    iText.copy();
    expect(copyPasteData.copiedText).toBe('te'); // it copied first 2 characters
    expect(copyPasteData.copiedTextStyle).toEqual(undefined); // style is not cloned
    config.configure({ disableStyleCopyPaste: false });
  });

  describe('paste', () => {
    const copyText = (text: IText | Textbox, start: number, end: number) => {
      text.selectionStart = start;
      text.selectionEnd = end;
      text.copy();
    };
    const pasteText = (text: IText | Textbox, at: number) => {
      const pasted = getEnv().copyPasteData.copiedText!;
      text.enterEditing();
      text.selectionStart = text.selectionEnd = at;
      const textarea = text.hiddenTextarea!;
      textarea.value = text.text.slice(0, at) + pasted + text.text.slice(at);
      textarea.setSelectionRange(at + pasted.length, at + pasted.length);
      text.paste();
      textarea.dispatchEvent(new (getFabricWindow().Event)('input'));
      text.exitEditing();
    };

    test('keeps only the styles that differ from the text object', () => {
      const text = new Textbox('test', {
        styles: { 0: { 0: { fill: 'red' } } },
      });
      copyText(text, 0, 2);
      pasteText(text, 4);
      expect(text.text).toBe('testte');
      expect(text.styles).toEqual({
        0: { 0: { fill: 'red' }, 4: { fill: 'red' } },
      });
      text.set('fontWeight', 'bold');
      expect(text.getCompleteStyleDeclaration(0, 5).fontWeight).toBe('bold');
    });

    test('keeps the look of text copied from another object', () => {
      copyText(new IText('ab', { fill: 'red', fontSize: 20 }), 0, 2);
      const target = new IText('test', { fontSize: 20 });
      pasteText(target, 4);
      expect(target.styles).toEqual({
        0: { 4: { fill: 'red' }, 5: { fill: 'red' } },
      });
    });

    test('keeps the style of an empty line', () => {
      const big = { fontSize: 80 };
      copyText(new IText('a\n\nb', { styles: { 1: { 0: big } } }), 0, 4);
      const target = new IText('x');
      pasteText(target, 1);
      expect(target.text).toBe('xa\n\nb');
      expect(target.styles[1]).toEqual({ 0: big });
    });

    test('unstyled text pasted inside styled text stays unstyled', () => {
      const red = { fill: 'red' };
      const text = new IText('testab', {
        styles: { 0: { 0: red, 1: red, 2: red, 3: red } },
      });
      copyText(text, 4, 6);
      pasteText(text, 2);
      expect(text.text).toBe('teabstab');
      expect(text.styles).toEqual({ 0: { 0: red, 1: red, 4: red, 5: red } });
    });
  });
});

// TODO verify and dp
// iText.selectionStart = 0;
// iText.selectionEnd = 0;
// iText.insertChars('hello');
// expect(selection, 1); // should fire once on insert multiple chars');
// expect(iText.selectionStart, 5); // should be at end of text inserted');
// expect(iText.selectionEnd, 5); // should be at end of text inserted');

// test('copy and paste', function(assert) {
//   var event = { stopPropagation: function(){}, preventDefault: function(){} };
//   var iText = new fabric.IText('test', { styles: { 0: { 0: { fill: 'red' }, 1: { fill: 'blue' }}}});
//   iText.enterEditing();
//   iText.selectionStart = 0;
//   iText.selectionEnd = 2;
//   iText.hiddenTextarea.selectionStart = 0
//   iText.hiddenTextarea.selectionEnd = 2
//   iText.copy(event);
//   expect(fabric.copiedText); // te'); // it copied first 2 characters');
//   expect(fabric.copiedTextStyle[0], iText.styles[0][0]); // style is referenced');
//   expect(fabric.copiedTextStyle[1], iText.styles[0][1]); // style is referenced');
//   iText.selectionStart = 2;
//   iText.selectionEnd = 2;
//   iText.hiddenTextarea.value = 'tetest';
//   iText.paste(event);
//   expect(iText.text); // tetest'); // text has been copied');
//   assert.notEqual(iText.styles[0][0], iText.styles[0][2]); // style is not referenced');
//   assert.notEqual(iText.styles[0][1], iText.styles[0][3]); // style is not referenced');
//   assert.deepEqual(iText.styles[0][0], iText.styles[0][2]); // style is copied');
//   assert.deepEqual(iText.styles[0][1], iText.styles[0][3]); // style is copied');
// });
