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
      fill: '#3366cc',
      strokeWidth: 0,
      cornerColor: 'black',
      borderColor: 'black',
      transparentCorners: false,
    });
    const marker = new fabric.Circle({
      radius: 14,
      fill: 'red',
      strokeWidth: 0,
      selectable: false,
      evented: false,
      visible: false,
    });
    canvas.add(rect, marker);
    canvas.on('mouse:move', ({ scenePoint }) => {
      marker.set({ left: scenePoint.x, top: scenePoint.y, visible: true });
      canvas.requestRenderAll();
    });
    return { rect };
  },
  { enableRetinaScaling: false, backgroundColor: 'white' },
);
