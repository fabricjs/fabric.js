import { Pattern } from '../Pattern';
import { createCanvasElement } from '../util/misc/dom';
import { createScaleMatrix } from '../util/misc/matrix';
import type { Canvas } from '../canvas/Canvas';
import { PencilBrush } from './PencilBrush';
import type { TSimplePathData } from '../util/path/typedefs';

// Only generated dots need compensation. A custom source or getPatternSrc
// override already defines its own tile size.
const tileTransforms = new WeakMap<CanvasImageSource, DOMMatrix>();

export class PatternBrush extends PencilBrush {
  declare source?: CanvasImageSource;

  constructor(canvas: Canvas) {
    super(canvas);
  }

  getPatternSrc() {
    const dotWidth = 20;
    const dotDistance = 5;
    const size = dotWidth + dotDistance;
    const pixels = Math.round(size * this.canvas.getRetinaScaling());
    const patternCanvas = createCanvasElement();
    const patternCtx = patternCanvas.getContext('2d');

    patternCanvas.width = patternCanvas.height = pixels;
    if (patternCtx) {
      if (pixels !== size) {
        // Use the rounded backing size to preserve the repeat at fractional DPR.
        const transform = patternCtx.getTransform();
        transform.a = transform.d = size / pixels;
        tileTransforms.set(patternCanvas, transform);
        patternCtx.scale(pixels / size, pixels / size);
      }
      patternCtx.fillStyle = this.color;
      patternCtx.beginPath();
      patternCtx.arc(
        dotWidth / 2,
        dotWidth / 2,
        dotWidth / 2,
        0,
        Math.PI * 2,
        false,
      );
      patternCtx.closePath();
      patternCtx.fill();
    }
    return patternCanvas;
  }

  /**
   * Creates "pattern" instance property
   * @param {CanvasRenderingContext2D} ctx
   */
  getPattern(ctx: CanvasRenderingContext2D) {
    const source = this.source || this.getPatternSrc();
    const pattern = ctx.createPattern(source, 'repeat');
    const transform = tileTransforms.get(source);
    if (pattern && transform) {
      pattern.setTransform(transform);
    }
    return pattern;
  }

  /**
   * Sets brush styles
   * @param {CanvasRenderingContext2D} ctx
   */
  _setBrushStyles(ctx: CanvasRenderingContext2D) {
    super._setBrushStyles(ctx);
    const pattern = this.getPattern(ctx);
    pattern && (ctx.strokeStyle = pattern);
  }

  /**
   * Creates path
   */
  createPath(pathData: TSimplePathData) {
    const path = super.createPath(pathData);
    const topLeft = path._getLeftTopCoords().scalarAdd(path.strokeWidth / 2);
    const source = this.source || this.getPatternSrc();
    const transform = tileTransforms.get(source);

    path.stroke = new Pattern({
      source,
      patternTransform: transform && createScaleMatrix(transform.a),
      offsetX: -topLeft.x,
      offsetY: -topLeft.y,
    });
    return path;
  }
}
