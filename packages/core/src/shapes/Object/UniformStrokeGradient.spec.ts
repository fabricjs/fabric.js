import { describe, expect, it } from 'vitest';
import { StaticCanvas } from '../../canvas/StaticCanvas';
import { getFabricDocument } from '../../env';
import { Gradient } from '../../gradient/Gradient';
import { Rect } from '../Rect';

describe.each([
  [false, 1],
  [true, 1],
  [false, 1.5],
  [true, 0.75],
] as const)(
  'uniform gradient stroke (cache: %s, zoom: %s)',
  (objectCaching, zoom) => {
    it.each(['percentage', 'pixels', 'radial', 'transformed'] as const)(
      'retains the full %s gradient and stroke width through scaling and reload',
      async (kind) => {
        const gradientUnits = kind === 'pixels' ? 'pixels' : 'percentage';
        const makeCanvas = () =>
          new StaticCanvas(getFabricDocument().createElement('canvas'), {
            width: 400,
            height: 400,
            enableRetinaScaling: false,
            renderOnAddRemove: false,
            viewportTransform: [
              zoom,
              0,
              0,
              zoom,
              200 * (1 - zoom),
              200 * (1 - zoom),
            ],
          });
        const makeGradient = (width: number) => {
          const colorStops = [
            { offset: 0, color: 'red' },
            { offset: 1, color: 'blue' },
          ];
          const gradient =
            kind === 'radial'
              ? new Gradient({
                  type: 'radial',
                  gradientUnits,
                  colorStops,
                  coords: {
                    x1: 0.25,
                    y1: 0.1,
                    r1: 0,
                    x2: 0.25,
                    y2: 0.1,
                    r2: 0.8,
                  },
                })
              : new Gradient({
                  type: 'linear',
                  gradientUnits,
                  colorStops,
                  coords: {
                    x1: 0,
                    y1: 0,
                    x2: gradientUnits === 'percentage' ? 1 : width,
                    y2: 0,
                  },
                });
          if (kind === 'transformed') {
            gradient.gradientTransform = [0.7, 0.1, -0.2, 1.2, 0.15, -0.1];
          }
          return gradient;
        };
        const makeRect = (width: number, height: number) =>
          new Rect({
            left: 200,
            top: 200,
            originX: 'center',
            originY: 'center',
            width,
            height,
            fill: '',
            strokeWidth: 16,
            strokeUniform: true,
            objectCaching,
            stroke: makeGradient(width),
          });
        const canvas = makeCanvas();
        const rect = makeRect(120, 100);
        canvas.add(rect);
        try {
          for (const [scaleX, scaleY] of [
            [1, 1],
            [2, 0.75],
            [0.75, 2],
            [1, 1],
          ]) {
            rect.set({ scaleX, scaleY });
            canvas.renderAll();
            const width = 120 * scaleX,
              height = 100 * scaleY;
            const reference = makeCanvas(),
              reloaded = makeCanvas();
            reference.add(makeRect(width, height));
            reference.renderAll();
            try {
              await reloaded.loadFromJSON(canvas.toJSON());
              reloaded.renderAll();
              for (const actual of [canvas, reloaded]) {
                for (const fraction of [0.15, 0.5, 0.85]) {
                  const x = Math.floor(
                    200 + (-width / 2 + width * fraction) * zoom,
                  );
                  const y = Math.floor(200 - (height * zoom) / 2);
                  const expected = reference
                    .getContext()
                    .getImageData(x, y, 1, 1).data;
                  const received = actual
                    .getContext()
                    .getImageData(x, y, 1, 1).data;
                  expect(
                    Array.from(received).every(
                      (v, i) => Math.abs(v - expected[i]) <= 4,
                    ),
                  ).toBe(true);
                  let thickness = 0;
                  for (let dy = -20; dy <= 20; dy++) {
                    if (
                      actual.getContext().getImageData(x, y + dy, 1, 1)
                        .data[3] > 128
                    )
                      thickness++;
                  }
                  expect(thickness).toBeGreaterThanOrEqual(16 * zoom - 1);
                  expect(thickness).toBeLessThanOrEqual(16 * zoom + 1);
                }
              }
            } finally {
              await reference.dispose();
              await reloaded.dispose();
            }
          }
        } finally {
          await canvas.dispose();
        }
      },
    );
  },
);
