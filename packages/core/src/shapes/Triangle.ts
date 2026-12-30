import { classRegistry } from '../ClassRegistry';
import { ALIASING_LIMIT } from '../constants';
import { FabricObject } from './Object/FabricObject';
import type { FabricObjectProps, SerializedObjectProps } from './Object/types';
import type { TClassProperties, TOptions } from '../typedefs';
import type { ObjectEvents } from '../EventTypeDefs';

export const triangleDefaultValues: Partial<TClassProperties<Triangle>> = {
  width: 100,
  height: 100,
};

export class Triangle<
  Props extends TOptions<FabricObjectProps> = Partial<FabricObjectProps>,
  SProps extends SerializedObjectProps = SerializedObjectProps,
  EventSpec extends ObjectEvents = ObjectEvents,
>
  extends FabricObject<Props, SProps, EventSpec>
  implements FabricObjectProps
{
  static type = 'Triangle';

  static ownDefaults = triangleDefaultValues;

  static getDefaults(): Record<string, any> {
    return { ...super.getDefaults(), ...Triangle.ownDefaults };
  }

  /**
   * Constructor
   * @param {Object} [options] Options object
   */
  constructor(options?: Props) {
    super();
    Object.assign(this, Triangle.ownDefaults);
    this.setOptions(options);
  }

  _getCacheCanvasDimensions() {
    const dims = super._getCacheCanvasDimensions();
    if (!this.hasStroke() || this.strokeLineJoin !== 'miter') {
      return dims;
    }

    // Uniform strokes join the sides after scaling. Otherwise the miter
    // is formed in object space and scales with the triangle.
    const scale = this.strokeUniform ? this.getObjectScaling() : { x: 1, y: 1 };
    const halfBase = (this.width * scale.x) / 2;
    const height = this.height * scale.y;
    const side = Math.sqrt(halfBase ** 2 + height ** 2);

    // Extensions in units of half the stroke width. At each base corner
    // the miter also extends one unit down, hence the length check.
    const top = side / halfBase;
    const base = (side + halfBase) / height;
    // The background can be larger than a uniform stroke in a scaled group.
    if (top <= this.strokeMiterLimit) {
      dims.height = Math.max(
        dims.height,
        Math.ceil(
          ((height + top * this.strokeWidth) * dims.zoomY) / scale.y +
            ALIASING_LIMIT,
        ),
      );
    }
    if (Math.sqrt(base ** 2 + 1) <= this.strokeMiterLimit) {
      dims.width = Math.max(
        dims.width,
        Math.ceil(
          ((2 * halfBase + base * this.strokeWidth) * dims.zoomX) / scale.x +
            ALIASING_LIMIT,
        ),
      );
    }
    return dims;
  }

  /**
   * @private
   * @param {CanvasRenderingContext2D} ctx Context to render on
   */
  _render(ctx: CanvasRenderingContext2D) {
    const widthBy2 = this.width / 2;
    const heightBy2 = this.height / 2;

    ctx.beginPath();
    ctx.moveTo(-widthBy2, heightBy2);
    ctx.lineTo(0, -heightBy2);
    ctx.lineTo(widthBy2, heightBy2);
    ctx.closePath();

    this._renderPaintInOrder(ctx);
  }

  /**
   * Returns svg representation of an instance
   * @return {Array} an array of strings with the specific svg representation
   * of the instance
   */
  _toSVG() {
    const widthBy2 = this.width / 2;
    const heightBy2 = this.height / 2;
    const points = `${-widthBy2} ${heightBy2},0 ${-heightBy2},${widthBy2} ${heightBy2}`;
    return ['<polygon ', 'COMMON_PARTS', 'points="', points, '" />'];
  }
}

classRegistry.setClass(Triangle);
classRegistry.setSVGClass(Triangle);
