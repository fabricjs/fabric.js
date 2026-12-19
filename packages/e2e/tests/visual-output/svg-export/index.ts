import {
  Circle,
  FabricText,
  FixedLayout,
  Group,
  LayoutManager,
  Path,
  Shadow,
} from 'fabric';
import { beforeAll } from '../../test';

beforeAll(
  (canvas) => {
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
  },
  { width: 300, height: 220, enableRetinaScaling: false },
);
