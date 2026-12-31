import type { Page } from '@playwright/test';
import type { Path } from 'fabric';
import { expect, test } from '../../../fixtures/base';
import type { CanvasUtil } from '../../../utils/CanvasUtil';

const checkStroke = async (
  page: Page,
  canvasUtil: CanvasUtil,
  name: string,
) => {
  const expected = { name, maxDiffPixelRatio: 0.002 };
  const box = (await canvasUtil.upperCanvas.boundingBox())!;
  await page.mouse.move(box.x + 40, box.y + 75);
  await page.mouse.down();
  await page.mouse.move(box.x + 260, box.y + 75, { steps: 20 });
  // Redraw once to avoid overpainting the dot edges on overlapping segments.
  await canvasUtil.executeInBrowser((canvas) => canvas.renderTop());
  const preview = await canvasUtil.screenshot();
  await page.mouse.up();
  await canvasUtil.executeInBrowser((canvas) => canvas.renderAll());
  const committed = await canvasUtil.screenshot();

  // Stroke the same path natively with a device-resolution tile.
  await canvasUtil.executeInBrowser((canvas) => {
    const path = canvas.getObjects()[0] as Path;
    path.visible = false;
    canvas.renderAll();
    const retina = canvas.getRetinaScaling();
    const radius = 10 * retina;
    const source = document.createElement('canvas');
    source.width = source.height = 25 * retina;
    const sourceCtx = source.getContext('2d')!;
    sourceCtx.fillStyle = 'blue';
    sourceCtx.beginPath();
    sourceCtx.arc(radius, radius, radius, 0, Math.PI * 2);
    sourceCtx.fill();
    const ctx = canvas.getContext();
    const pattern = ctx.createPattern(source, 'repeat')!;
    pattern.setTransform(new DOMMatrix([1 / retina, 0, 0, 1 / retina, 0, 0]));
    ctx.save();
    ctx.setTransform(retina, 0, 0, retina, 0, 0);
    ctx.transform(...canvas.viewportTransform);
    ctx.strokeStyle = pattern;
    ctx.lineWidth = path.strokeWidth;
    ctx.lineCap = path.strokeLineCap;
    ctx.lineJoin = path.strokeLineJoin;
    ctx.miterLimit = path.strokeMiterLimit;
    ctx.stroke(new Path2D(window.fabric.util.joinPath(path.path)));
    ctx.restore();
  });
  expect(await canvasUtil.screenshot(), 'Native pattern').toMatchSnapshot(
    expected,
  );
  expect.soft(committed, 'Committed pattern').toMatchSnapshot(expected);
  expect(preview, 'Live pattern').toMatchSnapshot(expected);
};

test.describe('PatternBrush at 3× pixel density', () => {
  test.use({ deviceScaleFactor: 3 });

  test('keeps dots sharp while drawing and after mouseup', async ({
    page,
    canvasUtil,
  }) => {
    await checkStroke(page, canvasUtil, 'expected.png');
  });
});

test.describe('PatternBrush at 1× pixel density', () => {
  test.use({ deviceScaleFactor: 1 });

  test('keeps dots aligned before and after zooming', async ({
    page,
    canvasUtil,
  }) => {
    await checkStroke(page, canvasUtil, 'control.png');
    // Pan by a non-integral number of tiles on both axes.
    await canvasUtil.executeInBrowser((canvas) => {
      canvas.remove(...canvas.getObjects());
      canvas.zoomToPoint(new window.fabric.Point(120, 60), 1.5);
      canvas.renderAll();
    });
    await checkStroke(page, canvasUtil, 'control-zoomed.png');
  });
});
