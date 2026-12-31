import * as fabric from 'fabric';
import { beforeAll } from '../../test';

beforeAll(
  (canvas) => {
    canvas.isDrawingMode = true;
    const brush = new fabric.PatternBrush(canvas);
    brush.width = 60;
    brush.color = 'blue';
    canvas.freeDrawingBrush = brush;
  },
  {
    width: 300,
    height: 150,
    enableRetinaScaling: true,
    backgroundColor: 'white',
  },
);
