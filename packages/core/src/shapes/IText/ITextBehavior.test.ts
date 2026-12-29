import { roundSnapshotOptions } from '../../../../../vitest.extend';
import { IText } from './IText';
import { Textbox } from '../Textbox';
import {
  describe,
  expect,
  it,
  beforeEach,
  afterEach,
  onTestFinished,
  test,
  vi,
} from 'vitest';
import type { MockInstance } from 'vitest';

import { ValueAnimation } from '../../util/animation/ValueAnimation';
import { Canvas } from '../../canvas/Canvas';
import { Point } from '../../Point';
import { getFabricWindow } from '../../env';
import type { TextStyle, TextStyleDeclaration } from '../Text/StyledText';

export function matchTextStateSnapshot(text: IText) {
  const {
    styles,
    _text: t,
    _textLines: lines,
    __charBounds: charBounds,
  } = text;

  expect({
    styles,
    text: t,
    lines,
    charBounds,
  }).toMatchSnapshotWithOptions(roundSnapshotOptions);
  expect(text).toMatchObjectSnapshot({ includeDefaultValues: false });
}

function create() {
  const object = {
    text: 'test',
    fontSize: 25,
    styles: [
      { fill: 'red' },
      { fill: 'yellow' },
      { fill: 'blue' },
      { fill: 'green' },
    ].map((style, index) => ({ style, start: index, end: index + 1 })),
  };
  return IText.fromObject<typeof object, IText>(object);
}

describe('text imperative changes', () => {
  it('removeChars', async () => {
    const iText = await create();
    iText.removeChars(1, 3);
    expect(iText.text).toBe('tt');
    matchTextStateSnapshot(iText);
  });

  it('insertChars', async (context) => {
    context.skip(
      !!context.task.file.projectName?.includes('firefox'),
      'Firefox delivers different snapshot',
    );

    const iText = await create();
    iText.insertChars('ab', undefined, 1);
    expect(iText.text).toBe('tabest');
    matchTextStateSnapshot(iText);
  });

  it('insertChars and removes chars', async (context) => {
    context.skip(
      !!context.task.file.projectName?.includes('firefox'),
      'Firefox delivers different snapshot',
    );

    const iText = await create();
    iText.insertChars('ab', undefined, 1, 2);
    expect(iText.text).toBe('tabst');
    matchTextStateSnapshot(iText);
  });

  it('insertChars and removes chars', async (context) => {
    context.skip(
      !!context.task.file.projectName?.includes('firefox'),
      'Firefox delivers different snapshot',
    );

    const iText = await create();
    iText.insertChars('ab', undefined, 1, 4);
    expect(iText.text).toBe('tab');
    matchTextStateSnapshot(iText);
  });

  it('insertChars handles new lines correctly', async (context) => {
    context.skip(
      !!context.task.file.projectName?.includes('firefox'),
      'Firefox delivers different snapshot',
    );

    const iText = await create();
    iText.insertChars('ab\n\n', undefined, 1);
    matchTextStateSnapshot(iText);

    const options = () => ({
      styles: { 0: { 1: { fill: 'red' }, 2: { fill: 'blue' } } },
    });
    for (const text of [
      new IText('ABC', options()),
      new Textbox('ABC', options()),
    ]) {
      // replace the red B, the blue C moves to the last line and Y inherits its style
      text.insertChars('X\r\n\r\nY', undefined, 1, 2);
      expect(text.text).toBe('AX\r\n\r\nYC');
      expect(text.textLines).toEqual(['AX', '', 'YC']);
      expect(text.getSelectionStyles(0, 6)).toEqual([
        {},
        {},
        {},
        {},
        { fill: 'blue' },
        { fill: 'blue' },
      ]);
    }
  });

  it('insertChars can accept some style for the new text', async (context) => {
    context.skip(
      !!context.task.file.projectName?.includes('firefox'),
      'Firefox delivers different snapshot',
    );

    const newStyles = [
      { fill: 'col1' },
      { fill: 'col2' },
      { fill: 'col3' },
      { fill: 'col4' },
      { fill: 'col5' },
    ];
    const iText = await create();
    iText.insertChars('ab\n\na', newStyles, 1);
    matchTextStateSnapshot(iText);

    const crlfText = await create();
    crlfText.insertChars('ab\r\n\r\na', newStyles, 1);
    expect(crlfText.styles).toEqual(iText.styles);
  });

  it.each([
    ['IText', IText],
    ['Textbox', Textbox],
  ])(
    'insertChars aligns the given style with the line breaks in %s',
    (_, TextClass) => {
      const [red, green, blue, pink] = ['red', 'green', 'blue', 'pink'].map(
        (fill) => ({ fill }),
      );
      const insert = (
        value: string,
        style: TextStyleDeclaration[],
        useSegmenter = true,
      ) => {
        const text: IText = Reflect.construct(TextClass, ['ABC']);
        if (!useSegmenter) {
          text.graphemeSplit = (string) => [...string];
        }
        text.insertChars(value, style, 1);
        return text;
      };

      // a leading line break uses its own style entry
      const leading = { 1: { 0: blue } };
      expect(insert('\nY', [red, blue]).styles).toEqual(leading);
      expect(insert('\r\nY', [red, blue]).styles).toEqual(leading);
      expect(insert('\r\nY', [red, blue], false).styles).toEqual(leading);
      expect(insert('\r\nY', [pink, red, blue], false).styles).toEqual(leading);

      // line breaks can have no style
      // eslint-disable-next-line no-sparse-arrays
      const sparse = [green, , blue] as TextStyleDeclaration[];
      // eslint-disable-next-line no-sparse-arrays
      const sparseCRLF = [green, , , blue] as TextStyleDeclaration[];
      const middle = { 0: { 1: green }, 1: { 0: blue } };
      expect(insert('X\nY', sparse).styles).toEqual(middle);
      expect(insert('X\r\nY', sparse).styles).toEqual(middle);
      expect(insert('X\r\nY', sparse, false).styles).toEqual(middle);
      expect(insert('X\r\nY', sparseCRLF, false).styles).toEqual(middle);

      // only the last `\r` belongs to the line break
      for (const text of [
        insert('\r\r\nY', [green, red, blue]),
        insert('\r\r\nY', [green, pink, red, blue], false),
      ]) {
        expect(text.text).toBe('A\r\r\nYBC');
        expect(text._text).toEqual(['A', '\r', '\n', 'Y', 'B', 'C']);
        expect(text.styles).toEqual(middle);
      }
    },
  );

  it.each([
    ['IText', IText],
    ['Textbox', Textbox],
  ])(
    'insertChars keeps the style of the text after the line breaks in %s',
    (_, TextClass) => {
      for (const useSegmenter of [true, false]) {
        const create = (
          styles: TextStyle = {
            0: { 2: { fill: 'blue' } },
            1: { 1: { fill: 'red' } },
          },
        ) => {
          const text: IText = Reflect.construct(TextClass, [
            'ABC\nDEF',
            { styles },
          ]);
          if (!useSegmenter) {
            text.graphemeSplit = (string) => [...string];
          }
          return text;
        };
        const insert = (value: string, start: number, end?: number) => {
          const text = create();
          text.insertChars(value, undefined, start, end);
          return text;
        };
        const getFill = (text: IText, char: string) => {
          const index = text._text.indexOf(char);
          return text.getSelectionStyles(index, index + 1)[0].fill;
        };

        // before the last char of the line
        for (const value of ['X\n', 'X\r\n', 'X\r\nY', '\r\r\n']) {
          expect(getFill(insert(value, 2), 'C')).toBe('blue');
        }
        // replacing the end of a line and the start of the next one
        for (const value of ['\n', '\r\n', 'X\r\n']) {
          expect(getFill(insert(value, 3, 5), 'E')).toBe('red');
        }
        // same, typing the line break
        const text = create();
        text.enterEditing();
        text.selectionStart = 3;
        text.selectionEnd = 5;
        text.hiddenTextarea!.value = 'ABC\nEF';
        text.hiddenTextarea!.setSelectionRange(4, 4);
        text.hiddenTextarea!.dispatchEvent(
          new (getFabricWindow().InputEvent)('input'),
        );
        expect(getFill(text, 'E')).toBe('red');
        text.dispose();

        // text without style does not get the one of the text that moved
        for (const [value, start, end] of [
          ['X\n', 2],
          ['X\r\n', 2],
          ['X\r\n\r\n', 2],
          ['\r\n', 1, 2],
          ['X\r\n\r\n', 1, 6],
        ] as [string, number, number?][]) {
          const text = create({
            0: { 0: { fill: 'blue' } },
            1: { 0: { fill: 'red' } },
          });
          text.insertChars(value, undefined, start, end);
          expect(getFill(text, end === 6 ? 'F' : 'C')).toBeUndefined();
        }
        const unstyled = create({
          0: { 0: { fill: 'blue' }, 2: { fill: 'red' } },
        });
        unstyled.insertChars('XY\r\n', undefined, 2);
        expect(getFill(unstyled, 'X')).toBeUndefined();
        expect(getFill(unstyled, 'C')).toBe('red');
      }
    },
  );

  it('insertChars and removeChars update the hidden textarea while editing', () => {
    const iText = new IText('hello');
    onTestFinished(() => iText.dispose());
    iText.enterEditing();
    iText.selectionStart = iText.selectionEnd = 5;
    const textarea = iText.hiddenTextarea!;
    iText.insertChars('XZ', undefined, 5);
    expect(textarea.value).toBe('helloXZ');
    iText.removeChars(6);
    expect(textarea.value).toBe('helloX');
    // the textarea caret stays at the cursor
    expect(textarea.selectionStart).toBe(5);
    expect(textarea.selectionEnd).toBe(5);
    // typing does not bring back the text from before the changes
    textarea.setRangeText('Y', 5, 5, 'end');
    textarea.dispatchEvent(
      new (getFabricWindow().InputEvent)('input', {
        inputType: 'insertText',
        data: 'Y',
      }),
    );
    expect(iText.text).toBe('helloYX');
  });

  it('missingNewlineOffset', () => {
    const iText = new IText(
      '由石墨\n分裂的石墨分\n裂\n由石墨分裂由石墨分裂的石\n墨分裂',
    );

    expect(iText.missingNewlineOffset(0)).toBe(1);
  });
});

describe('IText cursor animation snapshot', () => {
  let currentAnimation: string[] = [];
  let canvas: Canvas;
  let calculateSpy: MockInstance<ValueAnimation['calculate']>;
  const origCalculate = ValueAnimation.prototype['calculate'];

  beforeEach(() => {
    calculateSpy = vi
      .spyOn(ValueAnimation.prototype, 'calculate')
      .mockImplementation(function (this: ValueAnimation, timeElapsed: number) {
        const value = origCalculate.call(this, timeElapsed);
        currentAnimation.push(value.value.toFixed(3));
        return value;
      });
    vi.useFakeTimers();
    vi.runAllTimers();
    currentAnimation = [];
    canvas = new Canvas(undefined, { renderOnAddRemove: false });
  });

  afterEach(() => {
    calculateSpy.mockRestore();
    vi.resetAllMocks();
    canvas.cancelRequestedRender();
    vi.useRealTimers();
    return canvas.dispose();
  });
  test('initDelayedCursor false - with delay', () => {
    const iText = new IText('', { canvas });
    iText.initDelayedCursor();
    vi.advanceTimersByTime(2000);
    expect(currentAnimation).toMatchSnapshot();
    iText.abortCursorAnimation();
  });
  test('initDelayedCursor true - with NO delay', () => {
    const iText = new IText('', { canvas });
    iText.initDelayedCursor(true);
    vi.advanceTimersByTime(500);
    const fadeIn = iText['_currentTickState']!;
    expect(fadeIn.state).toBe('running');
    vi.advanceTimersByTime(1500);
    expect(fadeIn.state).toBe('completed');
    expect(currentAnimation).toMatchSnapshot();
    iText.abortCursorAnimation();
  });
  test('selectionStart/selection end will abort animation', () => {
    const iText = new IText('asd', { canvas });
    iText.initDelayedCursor(true);
    vi.advanceTimersByTime(160);
    iText.selectionStart = 0;
    iText.selectionEnd = 3;
    vi.advanceTimersByTime(2000);
    expect(currentAnimation).toMatchSnapshot();
    iText.abortCursorAnimation();
  });
  test('exiting from a canvas will abort animation', () => {
    const iText = new IText('asd', { canvas });
    iText.initDelayedCursor(true);
    vi.advanceTimersByTime(160);
    iText.canvas = undefined;
    vi.advanceTimersByTime(2000);
    expect(currentAnimation).toMatchSnapshot();
    iText.abortCursorAnimation();
  });
  test('a new tick aborts the running cursor animation', () => {
    const iText = new IText('', { canvas });
    iText.initDelayedCursor(true);
    vi.advanceTimersByTime(160);
    const running = iText['_currentTickState']!;
    expect(running.isDone()).toBe(false);
    iText['_tick']();
    expect(running.isDone()).toBe(true);
    iText.abortCursorAnimation();
  });
  test('restartCursorIfNeeded restarts only a stopped animation', () => {
    const iText = new IText('asd', { canvas });
    const initDelayedCursor = vi.spyOn(iText, 'initDelayedCursor');
    iText.restartCursorIfNeeded();
    expect(initDelayedCursor).toHaveBeenCalledTimes(1);
    vi.advanceTimersByTime(1000);
    iText.restartCursorIfNeeded();
    expect(initDelayedCursor).toHaveBeenCalledTimes(1);
    vi.advanceTimersByTime(500);
    const fadeIn = iText['_currentTickState'];
    iText.restartCursorIfNeeded();
    expect(iText['_currentTickState']).toBe(fadeIn);
    iText.selectionEnd = 3;
    vi.advanceTimersByTime(1000);
    iText.restartCursorIfNeeded();
    expect(initDelayedCursor).toHaveBeenCalledTimes(2);
    iText.abortCursorAnimation();
  });
  test('Animation is configurable - fast cursor with delay', () => {
    const iText = new IText('', { canvas });
    iText.cursorDelay = 200;
    iText.cursorDuration = 80;
    iText.initDelayedCursor();
    vi.advanceTimersByTime(1000);
    expect(currentAnimation).toMatchSnapshot();
    iText.abortCursorAnimation();
  });
  test('Animation is configurable - fast cursor with no delay', () => {
    const iText = new IText('', { canvas });
    iText.cursorDelay = 200;
    iText.cursorDuration = 80;
    iText.initDelayedCursor(true);
    vi.advanceTimersByTime(1000);
    expect(currentAnimation).toMatchSnapshot();
    iText.abortCursorAnimation();
  });
});

describe('IText _tick', () => {
  const _tickMock = vi.fn();
  beforeEach(() => {
    _tickMock.mockClear();
  });
  test('enter Editing will call _tick', () => {
    const iText = new IText('hello\nhello');
    vi.spyOn(iText, '_tick').mockImplementation(_tickMock);
    iText.enterEditing();
    expect(_tickMock).toHaveBeenCalledWith();
  });
  test('mouse up will fire an animation restart with 0 delay if is a click', () => {
    const iText = new IText('hello\nhello');
    vi.spyOn(iText, '_tick').mockImplementation(_tickMock);
    iText.enterEditing();
    expect(_tickMock).toHaveBeenCalledWith();
    _tickMock.mockClear();
    iText['selected'] = true;
    iText.mouseUpHandler({
      e: new MouseEvent('mouseup', { button: 0 }),
      scenePoint: new Point(),
      viewportPoint: new Point(),
      isClick: true,
    });
    expect(_tickMock).toHaveBeenCalledWith(0);
  });
});

describe('Itext enterEditing and exitEditing', () => {
  const enterMock = vi.fn();
  const exitMock = vi.fn();

  afterEach(() => {
    enterMock.mockClear();
    exitMock.mockClear();
  });

  test('Entering and leaving edit triggers the listener', () => {
    const iText = new IText('some word');
    iText.on('editing:entered', enterMock);
    iText.on('editing:exited', exitMock);
    iText.enterEditing();
    expect(enterMock).toHaveBeenCalledTimes(1);
    iText.exitEditing();
    expect(exitMock).toHaveBeenCalledTimes(1);
  });
  test('Entering and leaving edit does not trigger the listener', () => {
    const iText = new IText('some word');
    iText.on('editing:entered', enterMock);
    iText.on('editing:exited', exitMock);
    iText.enterEditingImpl();
    expect(enterMock).toHaveBeenCalledTimes(0);
    iText.exitEditingImpl();
    expect(exitMock).toHaveBeenCalledTimes(0);
  });
});
