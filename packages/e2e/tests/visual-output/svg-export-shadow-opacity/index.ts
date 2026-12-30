import { Circle, Group, Rect, Shadow } from 'fabric';
import { beforeAll } from '../../test';

beforeAll(
  (canvas) => {
    canvas.add(
      new Circle({
        left: 90,
        top: 90,
        radius: 70,
        fill: 'red',
        opacity: 0.3,
        shadow: new Shadow({ offsetX: 14, offsetY: 14, blur: 5 }),
      }),
      new Rect({
        left: 290,
        top: 90,
        width: 120,
        height: 120,
        fill: 'rgba(255,0,0,0.5)',
        stroke: 'rgba(0,100,200,0.6)',
        strokeWidth: 16,
        opacity: 0.5,
        shadow: new Shadow('rgba(0,0,0,0.8) 14px 14px 5px'),
      }),
      new Group(
        [
          new Rect({
            width: 90,
            height: 90,
            fill: 'royalblue',
          }),
          new Circle({
            left: 50,
            top: 34,
            radius: 44,
            fill: 'orange',
            opacity: 0.5,
          }),
        ],
        {
          left: 500,
          top: 96,
          angle: 20,
          opacity: 0.5,
          shadow: new Shadow({ offsetX: 14, offsetY: 14, blur: 5 }),
        },
      ),
      new Rect({
        left: 700,
        top: 90,
        width: 100,
        height: 100,
        fill: 'seagreen',
        opacity: 0.5,
        shadow: new Shadow(),
      }),
    );
    canvas.renderAll();
  },
  {
    width: 800,
    height: 200,
    backgroundColor: 'white',
    enableRetinaScaling: false,
  },
);
