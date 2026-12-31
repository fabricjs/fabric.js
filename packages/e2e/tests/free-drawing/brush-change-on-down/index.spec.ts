import type { Page } from '@playwright/test';
import { expect, test } from '../../../fixtures/base';
import type { CanvasUtil } from '../../../utils/CanvasUtil';

const drawStroke = async (page: Page, canvasUtil: CanvasUtil) => {
  const box = (await canvasUtil.upperCanvas.boundingBox())!;
  await page.mouse.move(box.x + 50, box.y + 60);
  await page.mouse.down();
  await page.mouse.move(box.x + 150, box.y + 240, { steps: 10 });
  await page.mouse.move(box.x + 250, box.y + 60, { steps: 10 });
  const preview = await canvasUtil.screenshot();
  await page.mouse.up();
  await canvasUtil.renderAll();
  return preview;
};

// https://github.com/fabricjs/fabric.js/issues/4725
for (const event of ['mouse:down:before', 'mouse:down'] as const) {
  test(`brush changes in ${event} apply to the live and committed stroke`, async ({
    page,
    canvasUtil,
  }) => {
    const expected = { name: 'blue-stroke.png', maxDiffPixelRatio: 0.005 };
    await canvasUtil.executeInBrowser((canvas) => {
      Object.assign(canvas.freeDrawingBrush!, { color: 'blue', width: 30 });
    });
    expect(await drawStroke(page, canvasUtil)).toMatchSnapshot(expected);

    await canvasUtil.executeInBrowser((canvas, event) => {
      canvas.remove(...canvas.getObjects());
      canvas.clearContext(canvas.contextTop);
      canvas.renderAll();
      Object.assign(canvas.freeDrawingBrush!, { color: 'red', width: 10 });
      canvas.once(event, () => {
        Object.assign(canvas.freeDrawingBrush!, { color: 'blue', width: 30 });
      });
    }, event);
    const preview = await drawStroke(page, canvasUtil);
    expect(await canvasUtil.screenshot(), 'Committed stroke').toMatchSnapshot(
      expected,
    );
    expect(preview, 'Live stroke').toMatchSnapshot(expected);
  });
}
