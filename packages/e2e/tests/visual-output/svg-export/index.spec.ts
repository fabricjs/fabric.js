import type { Canvas } from 'fabric';
import { expect, test } from '../../../fixtures/base';

const drawSVG = async (canvas: Canvas) => {
  const image = new Image();
  image.src = `data:image/svg+xml,${encodeURIComponent(canvas.toSVG())}`;
  await image.decode();
  const ctx = canvas.getContext();
  canvas.clearContext(ctx);
  ctx.drawImage(image, 0, 0);
};

test('SVG export matches inverted object and canvas clips', async ({
  canvasUtil,
}, { config }) => {
  const snapshot = {
    name: 'inverted-object-and-canvas-clips.png',
    // Arial's glyph outline varies slightly across platforms.
    maxDiffPixelRatio: 0.004,
  };
  const screenshot = () => canvasUtil.screenshot({ omitBackground: false });
  expect(await screenshot()).toMatchSnapshot(snapshot);

  await canvasUtil.executeInBrowser(drawSVG);
  // Only the canvas rendering can update the reference image.
  const { updateSnapshots } = config;
  try {
    config.updateSnapshots = 'none';
    expect(await screenshot()).toMatchSnapshot(snapshot);
  } finally {
    config.updateSnapshots = updateSnapshots;
  }
});

test('SVG masks preserve nested clips, even-odd holes and text placement', async ({
  canvasUtil,
}) => {
  await canvasUtil.executeInBrowser((canvas) => {
    const { Circle, FabricText, Group, Path, Rect, util } = window.fabric;
    const circle = { radius: 60, inverted: true };
    const square = { width: 40, height: 40 };
    const text = { fontFamily: 'Arial', fontSize: 80, fontWeight: 'bold' };
    const clips = [
      new Circle({ ...circle, clipPath: new Rect(square) }),
      util.mergeClipPaths(
        new Circle(circle),
        new Rect({ ...square, inverted: true }),
      ),
      new Path('M -60 -60 H 60 V 60 H -60 Z M -30 -30 H 30 V 30 H -30 Z', {
        inverted: true,
        fillRule: 'evenodd',
      }),
      new FabricText('H', { ...text, inverted: true, fill: null }),
      new FabricText('H', { ...text, inverted: true, opacity: 0.25 }),
      new Group([new FabricText('H', text)], { left: 75, inverted: true }),
    ];
    canvas.clear();
    canvas.clipPath = undefined;
    canvas.setDimensions({ width: 240 * clips.length, height: 160 });
    clips.forEach((clipPath, i) => {
      const bounds = { left: 120 + 240 * i, top: 80, width: 230, height: 150 };
      canvas.add(new Rect({ ...bounds, clipPath }));
    });
    canvas.renderAll();
  });

  const sample = () =>
    canvasUtil.executeInBrowser((canvas) => {
      const ctx = canvas.getContext();
      return canvas.getObjects().map(({ left, top }) =>
        [0, -45, 75].map((x) => {
          // Sample through the H crossbar even if the font metrics shift.
          const { data } = ctx.getImageData(left + x, top - 10, 1, 20);
          return Math.min(...data.filter((_, i) => i % 4 === 3));
        }),
      );
    });

  const original = await sample();
  expect(original).toEqual([
    [0, 255, 255], // circle clipped to the square
    [0, 255, 255], // same intersection via mergeClipPaths
    [255, 0, 255], // solid center, transparent ring
    [0, 255, 255], // unfilled H
    [0, 255, 255], // translucent H
    [255, 255, 0], // H shifted right by its group
  ]);
  await canvasUtil.executeInBrowser(drawSVG);
  expect(await sample()).toEqual(original);
});
