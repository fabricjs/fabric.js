import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { Canvas } from '@fabricjs/core';
import { createPointerEvent } from '../../../test/utils';
import { AligningGuidelines } from './index';

describe('AligningGuidelines', () => {
  let canvas: Canvas;
  let guidelines: AligningGuidelines;

  beforeEach(() => {
    canvas = new Canvas(undefined, { enableRetinaScaling: false });
    guidelines = new AligningGuidelines(canvas);
  });

  afterEach(async () => {
    guidelines.dispose();
    await canvas.dispose();
  });

  const opacity = () =>
    canvas.getTopContext().getImageData(20, 20, 1, 1).data[3];

  it('keeps the selection rectangle visible during a full render', () => {
    canvas._onMouseDown(createPointerEvent({ clientX: 10, clientY: 10 }));
    const end = createPointerEvent({ clientX: 40, clientY: 40 });
    canvas.__onMouseMove(end);
    expect(opacity()).toBeGreaterThan(0);

    canvas.renderAll();
    expect(opacity()).toBeGreaterThan(0);
    canvas._onMouseUp(end);
  });

  it('clears guidelines after the drag ends', () => {
    guidelines.verticalLines.add(
      JSON.stringify({ origin: { x: 20, y: 10 }, target: { x: 20, y: 40 } }),
    );
    canvas.renderAll();
    expect(opacity()).toBeGreaterThan(0);

    guidelines.mouseUp();
    canvas.renderAll();
    expect(opacity()).toBe(0);
  });
});
