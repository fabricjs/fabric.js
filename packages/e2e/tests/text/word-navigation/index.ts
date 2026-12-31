import { IText } from 'fabric';
import { beforeAll } from '../../test';

beforeAll(
  (canvas) => {
    const text = new IText('', {
      left: 20,
      top: 25,
      originX: 'left',
      originY: 'top',
      fontSize: 50,
      fontFamily: 'Arial',
      cursorWidth: 4,
      cursorColor: 'red',
      cursorDelay: 60000,
    });
    canvas.add(text);
    canvas.setActiveObject(text);
    return { text };
  },
  {
    width: 380,
    height: 110,
    enableRetinaScaling: false,
    backgroundColor: 'white',
  },
);
