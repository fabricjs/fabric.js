import { expect, test } from '../../../fixtures/base';

const checker = `<rect width="20" height="20" fill="red"/>
  <rect x="20" y="20" width="20" height="20" fill="blue"/>`;
const png =
  'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAABgAAAAYCAYAAADgdz34AAAABmJLR0QA/wD/AP+gvaeTAAAATElEQVRIiWNUzz73n4ECcHOqESM+eSZKDCcGjFowagHlgIWQguMfo/EriNHEm4+GfhCNWjACLMBbljMwMDC8I5DOCYGhH0SjFowACwAKWQo6v3f9eQAAAABJRU5ErkJggg==';

const cases = {
  'user-space-offset': `<pattern id="p" patternUnits="userSpaceOnUse" x="5" y="3" width="40" height="40">
    ${checker}
  </pattern>`,
  'bounding-box': `<pattern id="p" x=".05" y="12.5%" width="25%" height=".25" patternContentUnits="objectBoundingBox">
    <rect width=".125" height=".25" fill="teal"/>
    <rect x=".125" width=".125" height=".125" fill="orange"/>
  </pattern>`,
  'rotated-scaled': `<pattern id="p" patternUnits="userSpaceOnUse" x="6" y="-4" width="40" height="40"
      patternTransform="rotate(30) scale(1.5)">
    ${checker}
  </pattern>`,
  'embedded-image': `<pattern id="p" patternUnits="userSpaceOnUse" width="32" height="32"
      patternTransform="matrix(1 0 0 1 4 7)">
    <image x="4" y="4" width="24" height="24" href="${png}"/>
  </pattern>`,
  'nested-grid': `<pattern id="small" patternUnits="userSpaceOnUse" width="12" height="12">
    <path d="M12 0H0V12" fill="none" stroke="blueviolet" stroke-width="2"/>
  </pattern>
  <pattern id="p" patternUnits="userSpaceOnUse" width="48" height="48">
    <rect width="48" height="48" fill="url(#small)"/>
    <path d="M48 0H0V48" fill="none" stroke="fuchsia" stroke-width="4"/>
  </pattern>`,
  'pattern-stroke': `<pattern id="p" patternUnits="userSpaceOnUse" width="40" height="40"
      patternTransform="translate(4 7) rotate(90)">
    ${checker}
  </pattern>`,
};

for (const [name, defs] of Object.entries(cases)) {
  const paint =
    name === 'pattern-stroke'
      ? 'fill="none" stroke="url(#p)" stroke-width="24"'
      : 'fill="url(#p)"';
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="300" height="200" viewBox="0 0 300 200">
    <defs>${defs}</defs>
    <rect x="27" y="26" width="240" height="144" ${paint}/>
  </svg>`;

  test(`SVG pattern import: ${name}`, async ({ canvasUtil }, { config }) => {
    await canvasUtil.executeInBrowser(async (canvas, svg) => {
      const img = new Image();
      img.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg);
      await img.decode();
      canvas.add(
        new window.fabric.FabricImage(img, {
          originX: 'left',
          originY: 'top',
        }),
      );
      canvas.renderAll();
    }, svg);
    const snapshot = `${name}.png`;
    expect(await canvasUtil.screenshot(), 'Native SVG').toMatchSnapshot(
      snapshot,
    );

    await canvasUtil.executeInBrowser(async (canvas, svg) => {
      const { loadSVGFromString, util } = window.fabric;
      const { objects, options } = await loadSVGFromString(svg);
      canvas.remove(...canvas.getObjects());
      canvas.add(
        util.groupSVGElements(
          objects.filter((obj) => !!obj),
          options,
        ),
      );
      canvas.renderAll();
    }, svg);
    const previous = config.updateSnapshots;
    try {
      config.updateSnapshots = 'none';
      expect(await canvasUtil.screenshot(), 'Fabric import').toMatchSnapshot(
        snapshot,
      );
    } finally {
      config.updateSnapshots = previous;
    }
  });
}
