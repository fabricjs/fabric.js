import type { Page } from '@playwright/test';
import { expect, test } from '../../../fixtures/base';
import type { CanvasUtil } from '../../../utils/CanvasUtil';
import { ObjectUtil } from '../../../utils/ObjectUtil';

const DROP_POINT = { x: 210, y: 210 };

const getContentBox = (canvasUtil: CanvasUtil) =>
  canvasUtil.executeInBrowser((canvas) => {
    const el = canvas.lowerCanvasEl;
    const { left, top } = el.getBoundingClientRect();
    const style = getComputedStyle(el);
    const padLeft = parseFloat(style.paddingLeft) || 0;
    const padRight = parseFloat(style.paddingRight) || 0;
    const padTop = parseFloat(style.paddingTop) || 0;
    const padBottom = parseFloat(style.paddingBottom) || 0;
    return {
      x: left + el.clientLeft + padLeft,
      y: top + el.clientTop + padTop,
      width: el.clientWidth - padLeft - padRight,
      height: el.clientHeight - padTop - padBottom,
      canvasWidth: canvas.width,
      canvasHeight: canvas.height,
    };
  });

const dragBottomRightCorner = async (
  canvasUtil: CanvasUtil,
  rectUtil: ObjectUtil,
) => {
  const box = await getContentBox(canvasUtil);
  const scaleX = box.width / box.canvasWidth;
  const scaleY = box.height / box.canvasHeight;
  const br = await rectUtil.getObjectControlPoint('br');

  await canvasUtil.clickAndDrag(
    { x: box.x + br.x * scaleX, y: box.y + br.y * scaleY },
    { x: box.x + DROP_POINT.x * scaleX, y: box.y + DROP_POINT.y * scaleY },
  );
  return box;
};

const screenshotContent = async (page: Page, canvasUtil: CanvasUtil) => {
  await canvasUtil.renderAll();
  const { x, y, width, height } = await getContentBox(canvasUtil);
  return page.screenshot({ clip: { x, y, width, height } });
};

test.describe('inline CSS border and padding', () => {
  test.use({
    html: `
      <canvas
        id="canvas"
        width="300"
        height="300"
        style="border: 40px solid #888; padding: 10px"
      ></canvas>
    `,
  });

  test('dragging a corner control scales the object to the drop point (#2279)', async ({
    page,
    canvasUtil,
  }) => {
    const rectUtil = new ObjectUtil(page, 'rect');
    await dragBottomRightCorner(canvasUtil, rectUtil);

    const br = await rectUtil.getObjectControlPoint('br');
    expect(br.x).toBeCloseTo(DROP_POINT.x, 0);
    expect(br.y).toBeCloseTo(DROP_POINT.y, 0);

    expect(await screenshotContent(page, canvasUtil)).toMatchSnapshot({
      name: 'corner-scale-with-border-and-padding.png',
    });
  });
});

test.describe('ID selector border-box border and padding', () => {
  test.use({
    html: `
      <style>
        #canvas {
          box-sizing: border-box;
          border: 40px solid #888;
          padding: 10px;
        }
      </style>
      <canvas id="canvas" width="300" height="300"></canvas>
    `,
  });

  test('dragging a corner control scales the object accurately', async ({
    page,
    canvasUtil,
  }) => {
    const rectUtil = new ObjectUtil(page, 'rect');
    await dragBottomRightCorner(canvasUtil, rectUtil);

    const br = await rectUtil.getObjectControlPoint('br');
    expect(br.x).toBeCloseTo(DROP_POINT.x, 0);
    expect(br.y).toBeCloseTo(DROP_POINT.y, 0);
  });
});
