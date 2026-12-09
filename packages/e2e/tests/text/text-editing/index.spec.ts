import { expect, test } from '../../../fixtures/base';
import { ObjectUtil } from '../../../utils/ObjectUtil';

test('textbox typing and resizing', async ({ page, canvasUtil }) => {
  const textboxUtil = new ObjectUtil(page, 'textbox');
  const textCenter = await textboxUtil.getObjectCenter();

  expect(await canvasUtil.screenshot()).toMatchSnapshot({
    name: 'initial.png',
  });

  await canvasUtil.click({
    position: textCenter,
    clickCount: 2,
    delay: 200,
  });

  expect(await canvasUtil.screenshot()).toMatchSnapshot({ name: 'start.png' });

  await page
    .locator('textarea')
    .pressSequentially(
      'insert text in a textbox from the keyboard will wrap text on current textbox width',
      {
        // delay: 160,
      },
    );
  await textboxUtil.positionByLeftTop({ x: 50, y: 0 });

  expect(await canvasUtil.screenshot()).toMatchSnapshot({ name: 'typed.png' });

  const mrControlPoint = await textboxUtil.getObjectControlPoint('mr');

  // click outside to stop editing
  await canvasUtil.click({
    position: {
      x: mrControlPoint.x + 20,
      y: mrControlPoint.y,
    },
    clickCount: 1,
    delay: 200,
  });
  expect(await canvasUtil.screenshot()).toMatchSnapshot({
    name: 'exit_editing.png',
  });

  // click the object to select it
  await canvasUtil.click({
    position: textCenter,
  });

  // drag the mr control
  await page.mouse.move(mrControlPoint.x, mrControlPoint.y);
  await page.mouse.down();
  await page.mouse.move(mrControlPoint.x + 300, mrControlPoint.y, {
    steps: 40,
  });
  await textboxUtil.positionByLeftTop({ x: 50, y: 0 });
  expect(await canvasUtil.screenshot()).toMatchSnapshot({
    name: 'increase_width_mr.png',
  });
  // drag in the opposite direction
  await page.mouse.move(mrControlPoint.x - 300, mrControlPoint.y, {
    steps: 60,
  });
  await page.mouse.up();
  await textboxUtil.positionByLeftTop({ x: 50, y: 0 });

  expect(await canvasUtil.screenshot()).toMatchSnapshot({
    name: 'decrease_width_mr.png',
  });

  // drag the ml control
  const mlControlPoint = await textboxUtil.getObjectControlPoint('ml');
  await page.mouse.move(mlControlPoint.x, mlControlPoint.y);
  await page.mouse.down();
  await page.mouse.move(mlControlPoint.x - 300, mlControlPoint.y, {
    steps: 40,
  });
  await textboxUtil.positionByLeftTop({ x: 50, y: 0 });

  expect(await canvasUtil.screenshot()).toMatchSnapshot({
    name: 'increase_width_ml.png',
  });
  // drag in the opposite direction
  await page.mouse.move(mlControlPoint.x + 300, mlControlPoint.y, {
    steps: 60,
  });
  await page.mouse.up();
  await textboxUtil.positionByLeftTop({ x: 50, y: 0 });

  expect(await canvasUtil.screenshot()).toMatchSnapshot({
    name: 'decrease_width_ml.png',
  });
});

test('drag-select joined Arabic letters', async ({ page, canvasUtil }) => {
  const { start, end, y } = await canvasUtil.executeInBrowser((canvas) => {
    const word = 'مهنة';
    const text = new window.fabric.IText(word, {
      left: 220,
      top: 80,
      originX: 'right',
      originY: 'top',
      direction: 'rtl',
      textAlign: 'right',
      fontSize: 48,
      fontFamily: 'Arial',
      strokeWidth: 0,
    });
    canvas.add(text);
    canvas.setActiveObject(text);
    text.enterEditing();
    canvas.renderAll();

    const span = document.createElement('span');
    span.style.cssText =
      'display:inline-block;direction:rtl;white-space:pre;font:48px Arial';
    span.textContent = word;
    document.body.appendChild(span);
    const range = document.createRange();
    range.setStart(span.firstChild!, 3);
    range.collapse(true);
    const advance =
      span.getBoundingClientRect().right - range.getBoundingClientRect().left;
    span.remove();
    const bounds = canvas.upperCanvasEl.getBoundingClientRect();
    const right = bounds.left + text.left;
    return {
      start: right - 1,
      end: right - advance,
      y: bounds.top + text.top + text.height / 2,
    };
  });
  await page.mouse.move(start, y);
  await page.mouse.down();
  await page.mouse.move(end, y, { steps: 8 });
  await page.mouse.up();
  await expect(page.locator('textarea')).toBeFocused();
  expect(
    await page
      .locator('textarea')
      .evaluate((el: HTMLTextAreaElement) =>
        el.value.slice(el.selectionStart, el.selectionEnd),
      ),
  ).toBe('مهن');
});
