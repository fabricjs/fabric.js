import { expect, test } from '../../../fixtures/base';
import { TextUtil } from '../../../utils/TextUtil';

for (const { value, start, key, snapshot } of [
  {
    value: 'Hi Hello, world',
    start: 3,
    key: 'Alt+ArrowRight',
    snapshot: 'cursor-before-comma.png',
  },
  {
    value: 'Hi (Hello)',
    start: 9,
    key: 'Shift+Alt+ArrowLeft',
    snapshot: 'word-without-parenthesis.png',
  },
]) {
  test(`${key} stops at punctuation (#7503)`, async ({ page, canvasUtil }) => {
    const text = new TextUtil(page, 'text');
    await text.executeInBrowser(
      (object, { value, start }) => {
        object.set({ text: value, selectionStart: start, selectionEnd: start });
        object.enterEditing();
      },
      { value, start },
    );

    await page.locator('textarea').press(key);
    expect(await canvasUtil.screenshot()).toMatchSnapshot({
      name: snapshot,
      threshold: 0.1,
      maxDiffPixelRatio: 0.001,
    });
  });
}
