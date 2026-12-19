import { expect, test } from '../../../fixtures/base';

test('SVG export matches inverted object and canvas clips', async ({
  canvasUtil,
}, { config }) => {
  const snapshot = {
    name: 'inverted-object-and-canvas-clips.png',
    maxDiffPixelRatio: 0.002,
  };
  expect(await canvasUtil.screenshot()).toMatchSnapshot(snapshot);

  await canvasUtil.executeInBrowser(async (canvas) => {
    const image = new Image();
    image.src = `data:image/svg+xml,${encodeURIComponent(canvas.toSVG())}`;
    await image.decode();
    const ctx = canvas.getContext();
    canvas.clearContext(ctx);
    ctx.drawImage(image, 0, 0);
  });
  // Only the canvas rendering can update the reference image.
  const { updateSnapshots } = config;
  try {
    config.updateSnapshots = 'none';
    expect(await canvasUtil.screenshot()).toMatchSnapshot(snapshot);
  } finally {
    config.updateSnapshots = updateSnapshots;
  }
});
