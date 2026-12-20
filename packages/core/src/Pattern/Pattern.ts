import { config } from '../config';
import { ALIASING_LIMIT, iMatrix } from '../constants';
import type { XY } from '../Point';
import type { Abortable, TCrossOrigin, TMat2D, TSize } from '../typedefs';
import type { FabricObject } from '../shapes/Object/FabricObject';
import { isPath } from '../util/typeAssertions';
import {
  createTranslateMatrix,
  invertTransform,
  multiplyTransformMatrixArray,
} from '../util/misc/matrix';
import { sizeAfterTransform } from '../util/misc/objectTransforms';
import { getSvgPaintId, matrixToSVG } from '../util/misc/svgExport';
import { uid } from '../util/internals/uid';
import { loadImage } from '../util/misc/objectEnlive';
import { pick } from '../util/misc/pick';
import { toFixed } from '../util/misc/toFixed';
import { classRegistry } from '../ClassRegistry';
import type {
  PatternRepeat,
  PatternOptions,
  SerializedPatternOptions,
} from './types';
import { log } from '../util/internals/console';
import { escapeXml } from '../util/lang_string';

const hasSource = (pattern: Pattern) =>
  pattern.source &&
  (!pattern.isImageSource() ||
    (pattern.source.complete &&
      pattern.source.naturalWidth !== 0 &&
      pattern.source.naturalHeight !== 0));

/**
 * @see {@link http://fabric5.fabricjs.com/patterns demo}
 * @see {@link http://fabric5.fabricjs.com/dynamic-patterns demo}
 */
export class Pattern {
  static type = 'Pattern';

  /**
   * Legacy identifier of the class. Prefer using this.constructor.type 'Pattern'
   * or utils like isPattern, or instance of to indentify a pattern in your code.
   * Will be removed in future versiones
   * @TODO add sustainable warning message
   * @type string
   * @deprecated
   */
  get type() {
    return 'pattern';
  }

  set type(value) {
    log('warn', 'Setting type has no effect', value);
  }

  /**
   * @type PatternRepeat
   * @defaults
   */
  repeat: PatternRepeat = 'repeat';

  /**
   * Pattern horizontal offset from object's left/top corner
   * @type Number
   */
  offsetX = 0;

  /**
   * Pattern vertical offset from object's left/top corner
   * @type Number
   */
  offsetY = 0;

  /**
   * @type TCrossOrigin
   */
  crossOrigin: TCrossOrigin = '';

  /**
   * transform matrix to change the pattern, imported from svgs.
   * @todo verify if using the identity matrix as default makes the rest of the code more easy
   * @type Array
   */
  declare patternTransform?: TMat2D;

  /**
   * The actual pixel source of the pattern
   */
  declare source: CanvasImageSource;

  /**
   * If true, this object will not be exported during the serialization of a canvas
   * @type boolean
   */
  declare excludeFromExport?: boolean;

  /**
   * ID used for SVG export functionalities
   * @type number
   */
  declare readonly id: number;

  /**
   * Constructor
   * @param {Object} [options] Options object
   * @param {option.source} [source] the pattern source, eventually empty or a drawable
   */
  constructor(options: PatternOptions) {
    this.id = uid();
    Object.assign(this, options);
  }

  /**
   * @returns true if {@link source} is an <img> element
   */
  isImageSource(): this is { source: HTMLImageElement } {
    return (
      !!this.source && typeof (this.source as HTMLImageElement).src === 'string'
    );
  }

  /**
   * @returns true if {@link source} is a <canvas> element
   */
  isCanvasSource(): this is { source: HTMLCanvasElement } {
    return !!this.source && !!(this.source as HTMLCanvasElement).toDataURL;
  }

  sourceToString(): string {
    return this.isImageSource()
      ? this.source.src
      : this.isCanvasSource()
        ? this.source.toDataURL()
        : '';
  }

  /**
   * Returns an instance of CanvasPattern
   * @param {CanvasRenderingContext2D} ctx Context to create pattern
   * @return {CanvasPattern}
   */
  toLive(ctx: CanvasRenderingContext2D): CanvasPattern | null {
    return hasSource(this) ? ctx.createPattern(this.source, this.repeat) : null;
  }

  /**
   * Return undefined for an unavailable source and null when the stroke
   * needs rasterization to preserve opacity or one-axis repeat.
   */
  toLiveTransformed(
    ctx: CanvasRenderingContext2D,
    { width, height }: TSize,
    scale?: XY,
  ): CanvasPattern | null | undefined {
    if (
      ctx.globalAlpha < 1 ||
      this.repeat === 'repeat-x' ||
      this.repeat === 'repeat-y'
    ) {
      return hasSource(this) ? null : undefined;
    }
    const pattern = this.toLive(ctx);
    if (!pattern) {
      return;
    }
    // Reuse a detached matrix of the type expected by this canvas backend.
    const matrix = ctx.getTransform();
    const m = this.patternTransform ?? iMatrix;
    const sx = scale?.x ?? 1;
    const sy = scale?.y ?? 1;
    matrix.a = m[0] * sx;
    matrix.b = m[1] * sy;
    matrix.c = m[2] * sx;
    matrix.d = m[3] * sy;
    matrix.e = (this.offsetX - width / 2) * sx + m[4] * sx;
    matrix.f = (this.offsetY - height / 2) * sy + m[5] * sy;
    pattern.setTransform(matrix);
    return pattern;
  }

  /**
   * Returns object representation of a pattern
   * @param {Array} [propertiesToInclude] Any properties that you might want to additionally include in the output
   * @return {object} Object representation of a pattern instance
   */
  toObject(propertiesToInclude: string[] = []): Record<string, any> {
    const { repeat, crossOrigin } = this;
    return {
      ...pick(this, propertiesToInclude as (keyof this)[]),
      type: 'pattern',
      source: this.sourceToString(),
      repeat,
      crossOrigin,
      offsetX: toFixed(this.offsetX, config.NUM_FRACTION_DIGITS),
      offsetY: toFixed(this.offsetY, config.NUM_FRACTION_DIGITS),
      patternTransform: this.patternTransform
        ? [...this.patternTransform]
        : null,
    };
  }

  /* _TO_SVG_START_ */
  /** Export the tile in the same centered coordinate system as canvas paint. */
  toSVG(
    object: TSize | FabricObject,
    {
      viewportTransform,
      owner,
    }: { viewportTransform?: TMat2D; owner?: TSize } = {},
  ): string {
    const { width, height } = object;
    const target = 'getObjectScaling' in object ? object : undefined;
    const id = escapeXml(getSvgPaintId(this, target ?? owner));
    const { width: tileWidth, height: tileHeight } =
      this.source as HTMLImageElement;
    const transform = multiplyTransformMatrixArray([
      createTranslateMatrix(-width / 2, -height / 2),
      viewportTransform,
      createTranslateMatrix(this.offsetX, this.offsetY),
      this.patternTransform,
    ]);
    const [a, b, c, d] = transform;
    if (!transform.every(Number.isFinite) || a * d === b * c) {
      return `<pattern id="SVGID_${id}" width="0" height="0"/>\n`;
    }
    let patternWidth = tileWidth;
    let patternHeight = tileHeight;
    if (this.repeat !== 'repeat') {
      const inverse = invertTransform(transform);
      const stroke = target?.stroke === this ? target.strokeWidth : 0;
      const { x, y } = target?.strokeUniform
        ? target.getObjectScaling()
        : { x: 1, y: 1 };
      const size = sizeAfterTransform(
        width + stroke / x,
        height + stroke / y,
        inverse,
      );
      // In tile space the object's center is the inverse translation. Keep
      // both the previous tile's end and the next tile's start outside it.
      const period = (tile: number, center: number, span: number) =>
        Math.max(tile, center + span / 2, tile - (center - span / 2)) +
        ALIASING_LIMIT;
      if (this.repeat !== 'repeat-x') {
        patternWidth = period(tileWidth, inverse[4], size.x);
      }
      if (this.repeat !== 'repeat-y') {
        patternHeight = period(tileHeight, inverse[5], size.y);
      }
    }
    // Paths retain their original coordinates in SVG.
    if (isPath(target)) {
      transform[4] += target.pathOffset.x;
      transform[5] += target.pathOffset.y;
    }
    return [
      `<pattern id="SVGID_${id}" patternUnits="userSpaceOnUse" width="${patternWidth}" height="${patternHeight}" patternTransform="${matrixToSVG(transform)}">`,
      `<image x="0" y="0" width="${tileWidth}" height="${tileHeight}" xlink:href="${escapeXml(this.sourceToString())}"></image>`,
      `</pattern>`,
      '',
    ].join('\n');
  }
  /* _TO_SVG_END_ */

  static async fromObject(
    {
      type,
      source,
      patternTransform,
      ...otherOptions
    }: SerializedPatternOptions,
    options?: Abortable,
  ): Promise<Pattern> {
    const img = await loadImage(source, {
      ...options,
      crossOrigin: otherOptions.crossOrigin,
    });
    return new this({
      ...otherOptions,
      patternTransform:
        patternTransform && (patternTransform.slice(0) as TMat2D),
      source: img,
    });
  }
}

classRegistry.setClass(Pattern);
// kept for compatibility reason
classRegistry.setClass(Pattern, 'pattern');
