import { expect, test } from '../../../fixtures/base';

const nestedViewports = `
  <svg xmlns="http://www.w3.org/2000/svg" width="400" height="400" viewBox="0 0 100 100">
    <style>.scaled { transform: scale(2) }</style>
    <defs>
      <clipPath id="columns"><rect x="3" width="20" height="25"/></clipPath>
      <clipPath id="rows"><rect y="5" width="25" height="20"/></clipPath>
    </defs>
    <svg class="scaled" x="2.5" y="2.5" width="15" height="15" viewBox="100 100 15 15">
      <rect x="100" y="100" width="7.5" height="15" fill="lime"/>
      <rect x="107.5" y="100" width="15" height="15" fill="magenta"/>
    </svg>
    <svg x="55" y="5" width="30" height="30">
      <rect width="15" height="30" fill="blue"/>
      <svg x="15" y="10" width="25" height="10">
        <rect width="35" height="25" fill="cyan"/>
      </svg>
    </svg>
    <svg x="5" y="55" width="15" height="15" overflow="visible">
      <rect width="35" height="30" fill="orange"/>
    </svg>
    <svg style="transform: scale(0.5)" x="110" y="110" width="60" height="60" viewBox="0 0 15 15" clip-path="url(#columns)">
      <rect width="25" height="25" fill="red" clip-path="url(#rows)"/>
    </svg>
  </svg>`;

test('nested SVG viewports match native rendering', async ({ canvasUtil }) => {
  await canvasUtil.executeInBrowser(async (canvas, svg) => {
    const image = new Image();
    image.src = `data:image/svg+xml,${encodeURIComponent(svg)}`;
    await image.decode();
    canvas.renderAll();
    canvas.getContext().drawImage(image, 0, 0);
  }, nestedViewports);
  const native = await canvasUtil.screenshot();
  expect(native).toMatchSnapshot({ name: 'nested-svg-viewports.png' });

  for (const grouped of [false, true]) {
    await canvasUtil.executeInBrowser(
      async (canvas, { svg, grouped }) => {
        const { fabric } = window;
        const { objects, options } = await fabric.loadSVGFromString(svg);
        const shapes = objects.filter((object) => !!object);
        canvas.remove(...canvas.getObjects());
        if (grouped) {
          canvas.add(fabric.util.groupSVGElements(shapes, options));
        } else {
          canvas.add(...shapes);
        }
        canvas.renderAll();
      },
      { svg: nestedViewports, grouped },
    );
    expect(
      await canvasUtil.screenshot(),
      grouped ? 'groupSVGElements' : 'individual objects',
    ).toEqual(native);
  }
});
