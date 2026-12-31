import { expect, test } from '../../../fixtures/base';

// The viewBox and clip path crop the artwork before it is scaled (#10573).
const logo = `
  <rect x="0" y="0" width="2000" height="2000" fill="#e0e0e0"/>
  <rect x="100" y="1100" width="250" height="700" fill="#fff200"/>
  <rect x="400" y="1100" width="250" height="700" fill="#f47216"/>
  <rect x="700" y="1100" width="250" height="700" fill="#c5363e"/>
  <rect x="1050" y="1100" width="250" height="700" fill="#00a650"/>
  <rect x="1350" y="1100" width="250" height="700" fill="#a52d84"/>
  <rect x="1650" y="1100" width="250" height="700" fill="#00adef"/>
  <rect x="300" y="100" width="300" height="400" fill="#231f20"/>
  <rect x="850" y="100" width="300" height="400" fill="#231f20"/>
  <rect x="1400" y="100" width="300" height="400" fill="#231f20"/>`;

const svg = ({ y, height }: { y: number; height: number }) =>
  `<svg xmlns="http://www.w3.org/2000/svg" version="1.1" width="400" height="${height}" viewBox="0 ${y} 400 ${height}">
    <defs><clipPath id="logotool-clip"><rect x="0" y="${y}" width="400" height="${height}"/></clipPath></defs>
    <g clip-path="url(#logotool-clip)">
      <g transform="matrix(2,0,0,-2,0,400)">
        <g transform="scale(0.1)">${logo}</g>
      </g>
    </g>
  </svg>`;

for (const [name, height] of [
  ['cropped', 160],
  ['full', 400],
] as const) {
  test(`SVG import preserves the ${name} viewport after scaling`, async ({
    canvasUtil,
  }, { config }) => {
    const markup = svg({ y: 400 - height, height });
    const showSelected = (asImage: boolean) =>
      canvasUtil.executeInBrowser(
        async (canvas, { markup, asImage }) => {
          const { FabricImage, loadSVGFromString, util } = window.fabric;
          let object;
          if (asImage) {
            object = await FabricImage.fromURL(
              `data:image/svg+xml;charset=utf-8,${encodeURIComponent(markup)}`,
            );
          } else {
            const { objects, options } = await loadSVGFromString(markup);
            object = util.groupSVGElements(
              objects.filter((obj) => !!obj),
              options,
            );
          }
          object
            .set({ originX: 'left', originY: 'top', left: 30, top: 30 })
            .scale(0.5);
          canvas.discardActiveObject();
          canvas.remove(...canvas.getObjects());
          canvas.add(object);
          canvas.setActiveObject(object);
          canvas.renderAll();
          return object.getBoundingRect();
        },
        { markup, asImage },
      );

    const reference = await showSelected(true);
    expect(reference).toEqual({
      left: 30,
      top: 30,
      width: 200,
      height: height / 2,
    });
    const snapshot = `${name}.png`;
    expect(await canvasUtil.screenshot(), 'Native SVG').toMatchSnapshot(
      snapshot,
    );

    const actual = await showSelected(false);
    const { updateSnapshots } = config;
    try {
      config.updateSnapshots = 'none';
      expect
        .soft(await canvasUtil.screenshot(), 'Fabric import')
        .toMatchSnapshot({
          name: snapshot,
          maxDiffPixelRatio: 0.001,
        });
    } finally {
      config.updateSnapshots = updateSnapshots;
    }
    expect(actual.width).toBeCloseTo(reference.width, 0);
    expect(actual.height).toBeCloseTo(reference.height, 0);
  });
}
