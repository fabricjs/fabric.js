import * as fabric from 'fabric';
import { beforeAll } from '../../test';

beforeAll(
  (canvas) => {
    canvas.setDimensions({ width: 700, height: 300 }, { cssOnly: true });
    const rect = new fabric.Rect({
      originX: 'left',
      originY: 'top',
      left: 20,
      top: 150,
      width: 80,
      height: 100,
      strokeWidth: 0,
    });
    canvas.add(rect);
    return { rect };
  },
  { enableRetinaScaling: false },
);
