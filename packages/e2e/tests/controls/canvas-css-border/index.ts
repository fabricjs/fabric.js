import * as fabric from 'fabric';
import { beforeAll } from '../../test';

beforeAll(
  (canvas) => {
    const rect = new fabric.Rect({
      originX: 'left',
      originY: 'top',
      left: 30,
      top: 30,
      width: 100,
      height: 100,
      fill: '#3366cc',
      strokeWidth: 0,
      cornerColor: 'black',
      transparentCorners: false,
    });
    canvas.add(rect);
    canvas.setActiveObject(rect);
    canvas.renderAll();
    return { rect };
  },
  { enableRetinaScaling: false, backgroundColor: 'white' },
);
