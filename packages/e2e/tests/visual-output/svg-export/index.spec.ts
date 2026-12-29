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

for (const { title, scene, maxDiffPixelRatio, expectedAlpha } of [
  {
    title: 'SVG export matches inverted object and canvas clips',
    scene: 'inverted-object-and-canvas-clips',
    // Arial's glyph outline varies slightly across platforms.
    maxDiffPixelRatio: 0.004,
  },
  {
    title:
      'SVG masks intersect nested and merged clips and preserve inner inversions',
    scene: 'nested-inverted-clips',
    maxDiffPixelRatio: 0.001,
    expectedAlpha: [0, 255],
  },
  {
    title: 'SVG masks preserve even-odd holes and the offset of a nested path',
    scene: 'inverted-compound-paths',
    maxDiffPixelRatio: 0.001,
    expectedAlpha: [255, 0],
  },
]) {
  test(title, async ({ page, canvasUtil }, { config }) => {
    await page.evaluate((name) => renderingTestMap.get(name)!(), scene);
    const snapshot = { name: `${scene}.png`, maxDiffPixelRatio };
    const screenshot = () => canvasUtil.screenshot({ omitBackground: false });
    expect(await screenshot(), 'canvas').toMatchSnapshot(snapshot);

    await canvasUtil.executeInBrowser(drawSVG);
    if (expectedAlpha) {
      const alpha = await canvasUtil.executeInBrowser((canvas) => {
        const { left, top } = canvas.item(0);
        const ctx = canvas.getContext();
        return [0, 45].map(
          (x) => ctx.getImageData(left + x, top, 1, 1).data[3],
        );
      });
      expect.soft(alpha, 'center and 45px to the right').toEqual(expectedAlpha);
    }
    // Only the canvas rendering can update the reference image.
    const { updateSnapshots } = config;
    try {
      config.updateSnapshots = 'none';
      expect(await screenshot(), 'SVG').toMatchSnapshot(snapshot);
    } finally {
      config.updateSnapshots = updateSnapshots;
    }
  });
}

test('SVG text masks ignore object paint and follow their group transform', async ({
  page,
  canvasUtil,
}) => {
  await page.evaluate(() => renderingTestMap.get('inverted-text-clips')!());
  // Use the locally rendered glyphs as the reference across operating systems.
  const original = await canvasUtil.evaluateHandle((canvas) =>
    canvas.getContext().getImageData(0, 0, canvas.width, canvas.height),
  );
  await canvasUtil.executeInBrowser(drawSVG);
  const { diffRatio, centers } = await canvasUtil.executeInBrowser(
    (canvas, { data, width, height }) => {
      const ctx = canvas.getContext();
      const exported = ctx.getImageData(0, 0, width, height).data;
      let changed = 0;
      for (let i = 3; i < data.length; i += 4) {
        // Ignore small differences in antialiasing along glyph edges.
        if (Math.abs(data[i] - exported[i]) > 128) {
          changed++;
        }
      }
      const centers = canvas.getObjects().map(({ left, top }) =>
        [0, 75].map((x) => {
          // Sample through the crossbar even if the font metrics shift.
          const column = ctx.getImageData(left + x, top - 10, 1, 20).data;
          return Math.min(...column.filter((_, i) => i % 4 === 3));
        }),
      );
      return { diffRatio: changed / (width * height), centers };
    },
    original,
  );
  expect.soft(centers).toEqual([
    [0, 255],
    [0, 255],
    [255, 0],
  ]);
  expect.soft(diffRatio).toBeLessThan(0.002);
  if (test.info().errors.length) {
    const attach = async (name: string) =>
      test.info().attach(name, {
        body: await canvasUtil.screenshot({ omitBackground: false }),
        contentType: 'image/png',
      });
    await attach('SVG');
    await canvasUtil.executeInBrowser(
      (canvas, image) => canvas.getContext().putImageData(image, 0, 0),
      original,
    );
    await attach('canvas');
  }
});
