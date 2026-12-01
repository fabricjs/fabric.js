import { config } from '../config';
import type { Abortable, TCrossOrigin, TMat2D, TSize } from '../typedefs';
import { Point } from '../Point';
import { iMatrix } from '../constants';
import { invertTransform } from '../util/misc/matrix';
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
    if (
      // if the image failed to load, return, and allow rest to continue loading
      !this.source ||
      // if an image
      (this.isImageSource() &&
        (!this.source.complete ||
          this.source.naturalWidth === 0 ||
          this.source.naturalHeight === 0))
    ) {
      return null;
    }

    return ctx.createPattern(this.source, this.repeat)!;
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
  /**
   * Returns SVG representation of a pattern. The optional ID belongs to this
   * export occurrence, so objects can share a live pattern without sharing cells.
   */
  toSVG({ width, height }: TSize, { id = this.id } = {}): string {
    const { repeat } = this,
      source = this.source as HTMLImageElement,
      tileWidth = source.width,
      tileHeight = source.height,
      // Canvas first translates to the object's top left plus the offset,
      // then applies the tile transform. Work on a copy of the live matrix.
      transform = (this.patternTransform || iMatrix).slice() as TMat2D;
    transform[4] += -width / 2 + this.offsetX;
    transform[5] += -height / 2 + this.offsetY;

    let x = 0,
      y = 0,
      patternWidth = tileWidth,
      patternHeight = tileHeight;
    if (repeat !== 'repeat') {
      // SVG repeats in both directions. On a disabled axis, enclose both the
      // tile and the object's inverse-transformed bounds in one cell. Its
      // neighbouring copies then lie outside the shape, even under skew or
      // rotation. The viewBox keeps the image at the tile origin even when
      // the cell starts before it, preserving the empty areas.
      const inverse = invertTransform(transform),
        corners = [
          new Point(-width / 2, -height / 2),
          new Point(width / 2, -height / 2),
          new Point(width / 2, height / 2),
          new Point(-width / 2, height / 2),
        ].map((point) => point.transform(inverse));
      if (repeat === 'repeat-y' || repeat === 'no-repeat') {
        x = Math.min(0, ...corners.map((point) => point.x)) - 1;
        patternWidth =
          Math.max(tileWidth, ...corners.map((point) => point.x)) + 1 - x;
      }
      if (repeat === 'repeat-x' || repeat === 'no-repeat') {
        y = Math.min(0, ...corners.map((point) => point.y)) - 1;
        patternHeight =
          Math.max(tileHeight, ...corners.map((point) => point.y)) + 1 - y;
      }
    }

    return [
      `<pattern id="SVGID_${escapeXml(id)}" patternUnits="userSpaceOnUse" patternContentUnits="userSpaceOnUse" x="${x}" y="${y}" width="${patternWidth}" height="${patternHeight}" viewBox="${x} ${y} ${patternWidth} ${patternHeight}" patternTransform="matrix(${escapeXml(transform.join(' '))})">`,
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
