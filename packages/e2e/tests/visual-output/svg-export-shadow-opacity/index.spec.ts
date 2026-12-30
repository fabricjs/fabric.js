import { expect, test } from '../../../fixtures/base';

test('SVG shadows show through translucent shapes and groups', async ({
  canvasUtil,
}, { config }) => {
  const snapshot = {
    name: 'translucent-shapes-and-groups.png',
    threshold: 0.1,
    maxDiffPixelRatio: 0.005,
  };
  expect(await canvasUtil.screenshot(), 'Canvas').toMatchSnapshot(snapshot);

  await canvasUtil.executeInBrowser(async (canvas) => {
    const image = await window.fabric.util.loadImage(
      `data:image/svg+xml,${encodeURIComponent(canvas.toSVG())}`,
    );
    const ctx = canvas.getContext();
    canvas.clearContext(ctx);
    ctx.drawImage(image, 0, 0);
  });

  // Only the Canvas rendering may update the reference snapshot.
  const { updateSnapshots } = config;
  try {
    config.updateSnapshots = 'none';
    expect(await canvasUtil.screenshot(), 'SVG').toMatchSnapshot(snapshot);
  } finally {
    config.updateSnapshots = updateSnapshots;
  }
});
