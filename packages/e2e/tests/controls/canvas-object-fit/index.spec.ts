import { expect, test } from '../../../fixtures/base';
import { ObjectUtil } from '../../../utils/ObjectUtil';

test.use({
  html: '<canvas id="canvas" width="400" height="400" style="object-fit: contain"></canvas>',
});

test('selection and dragging follow the fitted canvas after a resize (#9816)', async ({
  page,
  canvasUtil,
}) => {
  // The bitmap is displayed at 300 x 300 in both layouts.
  const select = async (left: number) => {
    const box = (await canvasUtil.upperCanvas.boundingBox())!;
    const clip = { x: box.x + left, y: box.y, width: 300, height: 300 };
    const center = { x: clip.x + 45, y: clip.y + 150 };
    await page.mouse.move(center.x, center.y);
    await page.mouse.click(center.x, center.y);
    await canvasUtil.renderAll();
    expect(await page.screenshot({ clip })).toMatchSnapshot({
      name: 'selected.png',
      maxDiffPixelRatio: 0.002,
    });
    return center;
  };

  await select(200);
  await canvasUtil.executeInBrowser((canvas) => {
    canvas.discardActiveObject();
    canvas.setDimensions({ width: 300, height: 600 }, { cssOnly: true });
    canvas.lowerCanvasEl.style.objectPosition = 'top';
    canvas.upperCanvasEl.style.objectPosition = 'top';
  });
  const center = await select(0);
  await canvasUtil.clickAndDrag(center, { x: center.x + 30, y: center.y + 45 });
  expect(await new ObjectUtil(page, 'rect').getObjectCenter()).toEqual({
    x: 100,
    y: 260,
  });
});
