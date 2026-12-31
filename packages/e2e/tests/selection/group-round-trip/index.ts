import { Rect } from 'fabric';
import { beforeAll } from '../../test';

beforeAll(
  (canvas) => {
    const square = { width: 70, height: 70, strokeWidth: 0 };
    canvas.add(
      new Rect({ ...square, left: 250, top: 260, fill: 'red' }),
      new Rect({ ...square, left: 340, top: 330, fill: 'blue' }),
    );
    canvas.renderAll();
  },
  {
    width: 400,
    height: 400,
    enableRetinaScaling: false,
    backgroundColor: 'white',
    preserveObjectStacking: true,
    renderOnAddRemove: false,
  },
);
