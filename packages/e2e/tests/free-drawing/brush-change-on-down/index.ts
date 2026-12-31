/**
 * Runs in the **BROWSER**
 */

import * as fabric from 'fabric';
import { beforeAll } from '../../test';

beforeAll(
  (canvas) => {
    canvas.isDrawingMode = true;
    canvas.freeDrawingBrush = new fabric.PencilBrush(canvas);
  },
  {
    width: 300,
    height: 300,
    enableRetinaScaling: false,
    backgroundColor: 'white',
  },
);
