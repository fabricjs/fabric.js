import {
  type Canvas,
  Circle,
  type FabricObject,
  FabricText,
  FixedLayout,
  Group,
  LayoutManager,
  Path,
  Rect,
  Shadow,
  util,
} from 'fabric';
import { beforeRenderTest } from '../../test';

const renderObjectAndCanvasClips = (canvas: Canvas) => {
  const triangle = new Path('M -80 -56 L 80 0 L -80 56 Z', {
    fill: '#19b77e',
    stroke: '#164454',
    strokeWidth: 20,
  });
  canvas.add(
    new Group([triangle], {
      left: 120,
      top: 94,
      width: 120,
      height: 80,
      layoutManager: new LayoutManager(new FixedLayout()),
      clipPath: new Circle({ left: -40, radius: 22, inverted: true }),
      shadow: new Shadow({
        color: 'rgba(0,0,0,0.45)',
        offsetX: 30,
        offsetY: 30,
        blur: 10,
      }),
    }),
  );
  canvas.clipPath = new FabricText('F', {
    left: 136,
    top: 94,
    fontFamily: 'Arial',
    fontWeight: 'bold',
    fontSize: 68,
    fill: 'white',
    inverted: true,
  });
  canvas.renderAll();
};

const renderMasks = (canvas: Canvas, clips: FabricObject[], width = 160) => {
  canvas.setDimensions({ width: width * clips.length, height: 160 });
  clips.forEach((clipPath, i) => {
    canvas.add(
      new Rect({
        left: width * (i + 0.5),
        top: 80,
        width: width - 12,
        height: 148,
        fill: '#164454',
        clipPath,
      }),
    );
  });
  canvas.renderAll();
};

const scenes = {
  'inverted-object-and-canvas-clips': renderObjectAndCanvasClips,

  'nested-inverted-clips'(canvas: Canvas) {
    const circle = { radius: 60, inverted: true };
    const square = { width: 40, height: 40 };
    const shared = new Rect({ ...square, inverted: true, left: 5, top: 10 });
    renderMasks(canvas, [
      new Circle({ ...circle, clipPath: new Rect(square) }),
      util.mergeClipPaths(
        new Circle({ ...circle, left: -10 }),
        new Rect({
          width: 92,
          height: 54,
          left: 18,
          angle: 30,
          inverted: true,
        }),
      ),
      new Circle({
        ...circle,
        clipPath: new Rect({ ...square, inverted: true }),
      }),
      new Group([
        util.mergeClipPaths(
          new Circle({ radius: 60 }),
          new Rect({ ...square, inverted: true }),
        ),
      ]),
      // Each use of this clip needs a mask sized to its own target.
      new Group(
        [
          new Circle({ radius: 25, left: 20, clipPath: shared }),
          new Rect({ ...square, left: -50 }),
        ],
        { left: 0, top: 0, clipPath: shared, inverted: true },
      ),
    ]);
  },

  'inverted-compound-paths'(canvas: Canvas) {
    // Both contours wind the same way. Only even-odd leaves the center visible.
    const path = 'M 0 0 H 120 V 120 H 0 Z M 30 30 H 90 V 90 H 30 Z';
    const options = { left: 0, top: 0, inverted: true };
    renderMasks(canvas, [
      new Path(path, { ...options, fillRule: 'evenodd' }),
      new Path(path, { ...options, fillRule: 'nonzero' }),
      new Path(path, {
        ...options,
        fillRule: 'evenodd',
        clipPath: new Circle({ radius: 52, left: 14, top: -10 }),
      }),
    ]);
  },

  'inverted-text-clips'(canvas: Canvas) {
    const text = { fontFamily: 'Arial', fontSize: 80, fontWeight: 'bold' };
    renderMasks(
      canvas,
      [
        new FabricText('H', { ...text, inverted: true, fill: null }),
        new FabricText('H', {
          ...text,
          inverted: true,
          opacity: 0.25,
          stroke: 'red',
          strokeWidth: 10,
        }),
        new Group([new FabricText('H', text)], { left: 75, inverted: true }),
        new FabricText('H', {
          ...text,
          inverted: true,
          direction: 'rtl',
          textBackgroundColor: 'white',
        }),
      ],
      240,
    );
  },
};

beforeRenderTest(
  (canvas) =>
    Object.entries(scenes).map(([title, render]) => ({
      title,
      boundFunction: () => render(canvas),
    })),
  { width: 300, height: 220, enableRetinaScaling: false },
);
