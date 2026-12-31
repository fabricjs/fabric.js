import type { Group } from 'fabric';
import { expect, test } from '../../../fixtures/base';

const ungrouped = { name: 'ungrouped.png', maxDiffPixelRatio: 0.001 };
const grouped = { name: 'grouped.png', maxDiffPixelRatio: 0.001 };

for (const detach of [false, true]) {
  test(`reload a group made from a selection ${detach ? 'after' : 'without'} removing the objects from the canvas`, async ({
    canvasUtil,
  }) => {
    expect(await canvasUtil.screenshot()).toMatchSnapshot(ungrouped);
    await canvasUtil.executeInBrowser((canvas, detach) => {
      const { Group, ActiveSelection } = window.fabric;
      const selection = new ActiveSelection(canvas.getObjects(), { canvas });
      canvas.setActiveObject(selection);
      const objects = selection.removeAll();
      if (detach) {
        canvas.remove(...objects);
      }
      const group = new Group(objects);
      canvas.add(group);
      canvas.setActiveObject(group);
      canvas.renderAll();
    }, detach);
    expect(await canvasUtil.screenshot()).toMatchSnapshot(grouped);

    await canvasUtil.executeInBrowser(async (canvas) => {
      const json = JSON.stringify(canvas.toJSON());
      canvas.clear();
      await canvas.loadFromJSON(json);
      const group = canvas
        .getObjects()
        .find((object) => object instanceof window.fabric.Group)!;
      canvas.setActiveObject(group);
      canvas.renderAll();
    });
    expect
      .soft(await canvasUtil.screenshot(), 'After reloading')
      .toMatchSnapshot(grouped);

    const count = await canvasUtil.executeInBrowser((canvas) => {
      const group = canvas.getActiveObject() as Group;
      canvas.discardActiveObject();
      canvas.remove(group);
      canvas.add(...group.removeAll());
      canvas.renderAll();
      return canvas.size();
    });
    expect
      .soft(await canvasUtil.screenshot(), 'After ungrouping')
      .toMatchSnapshot(ungrouped);
    expect(count).toBe(2);
  });
}
