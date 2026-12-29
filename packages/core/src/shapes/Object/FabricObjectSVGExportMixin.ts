import type { TSVGReviver } from '../../typedefs';
import {
  getSafeSvgStyleNumber,
  getSafeSvgStyleToken,
} from '../../util/internals/svgExportCheck';
import { colorPropToSVG } from '../../util/misc/svgParsing';
import { ALIASING_LIMIT, FILL, NONE, STROKE } from '../../constants';
import { isCollection } from '../../Collection';
import type { FabricObject } from './FabricObject';
import { isFiller } from '../../util/typeAssertions';
import {
  getSvgShadowId,
  isTranslucentOpacity,
  createSVGClipPathMarkup,
  getSvgClipPathAttribute,
  matrixToSVG,
} from '../../util/misc/svgExport';
import { invertTransform } from '../../util/misc/matrix';
import { sizeAfterTransform } from '../../util/misc/objectTransforms';
import { escapeXml } from '../../util/lang_string';

const getObjectMaskOptions = (object: FabricObject) => {
  const inverse = invertTransform(object.calcTransformMatrix());
  if (!inverse.every(Number.isFinite)) {
    // A singular transform has no visible area or local inverse.
    return { x: 0, y: 0, width: 0, height: 0 };
  }

  const { strokeUniform, strokeLineJoin, strokeMiterLimit } = object;
  const miter = strokeLineJoin === 'miter' ? Math.max(1, strokeMiterLimit) : 1;
  const stroke = object.hasStroke() ? object.strokeWidth * miter : 0;
  // The mask follows the object. Convert non-scaling strokes and edge padding
  // back to local units, even when the object is inside a transformed group.
  const fixedPadding = ALIASING_LIMIT + (strokeUniform ? stroke : 0);
  const padding = sizeAfterTransform(fixedPadding, fixedPadding, inverse);
  const localStroke = strokeUniform ? 0 : stroke;
  let width = object.width + localStroke + padding.x;
  let height = object.height + localStroke + padding.y;

  if (isCollection(object)) {
    // Fixed layouts need not contain their children or their shadows.
    object.forEachObject((child) => {
      const bounds = getObjectMaskOptions(child);
      const matrix = child.calcOwnMatrix();
      const { shadow } = child;
      // Allow for a rotated offset and three standard deviations on each side.
      const extra = shadow
        ? 2 * Math.sqrt(shadow.offsetX ** 2 + shadow.offsetY ** 2) +
          3 * shadow.blur
        : 0;
      const size = sizeAfterTransform(
        bounds.width + extra,
        bounds.height + extra,
        matrix,
      );
      width = Math.max(width, size.x + 2 * Math.abs(matrix[4]));
      height = Math.max(height, size.y + 2 * Math.abs(matrix[5]));
    });
  }

  return {
    x: -width / 2,
    y: -height / 2,
    width,
    height,
    transform: object.clipPath?.absolutePositioned ? inverse : undefined,
  };
};

export class FabricObjectSVGExportMixin {
  /**
   * When an object is being exported as SVG as a clippath, a reference inside the SVG is needed.
   * This reference is a UID in the fabric namespace and is temporary stored here.
   * @type {String}
   */
  declare clipPathId?: string;

  /**
   * Returns styles-string for svg-export
   * @param {Boolean} skipShadow a boolean to skip shadow filter output
   * @return {String}
   */
  getSvgStyles(
    this: FabricObjectSVGExportMixin & FabricObject,
    skipShadow = this.clipPath?.inverted,
  ) {
    const fillRule =
      this.fillRule == null ? 'nonzero' : getSafeSvgStyleToken(this.fillRule);
    const strokeWidth =
      this.strokeWidth == null ? '0' : getSafeSvgStyleNumber(this.strokeWidth);
    const strokeDashArray =
      this.strokeDashArray == null
        ? NONE
        : this.strokeDashArray.every((value) => Number.isFinite(Number(value)))
          ? this.strokeDashArray.join(' ')
          : '';
    const strokeDashOffset =
      this.strokeDashOffset == null
        ? '0'
        : getSafeSvgStyleNumber(this.strokeDashOffset);
    const strokeLineCap =
      this.strokeLineCap == null
        ? 'butt'
        : getSafeSvgStyleToken(this.strokeLineCap);
    const strokeLineJoin =
      this.strokeLineJoin == null
        ? 'miter'
        : getSafeSvgStyleToken(this.strokeLineJoin);
    const strokeMiterLimit =
      this.strokeMiterLimit == null
        ? '4'
        : getSafeSvgStyleNumber(this.strokeMiterLimit);
    const opacity =
      this.opacity == null ? '1' : getSafeSvgStyleNumber(this.opacity);
    const visibility = this.visible ? '' : ' visibility: hidden;';
    const filter = skipShadow ? '' : this.getSvgFilter();
    const fill = colorPropToSVG(FILL, this.fill, true, this);
    const stroke = colorPropToSVG(STROKE, this.stroke, true, this);

    return [
      stroke,
      strokeWidth ? `stroke-width: ${strokeWidth}; ` : '',
      strokeDashArray ? `stroke-dasharray: ${strokeDashArray}; ` : '',
      strokeLineCap ? `stroke-linecap: ${strokeLineCap}; ` : '',
      strokeDashOffset ? `stroke-dashoffset: ${strokeDashOffset}; ` : '',
      strokeLineJoin ? `stroke-linejoin: ${strokeLineJoin}; ` : '',
      strokeMiterLimit ? `stroke-miterlimit: ${strokeMiterLimit}; ` : '',
      fill,
      fillRule ? `fill-rule: ${fillRule}; ` : '',
      opacity ? `opacity: ${opacity};` : '',
      filter,
      visibility,
    ]
      .map((v) => escapeXml(v))
      .join('');
  }

  /**
   * Returns filter for svg shadow
   * @return {String}
   */
  getSvgFilter(this: FabricObjectSVGExportMixin & FabricObject) {
    return this.shadow
      ? `filter: url(#${getSvgShadowId(this.shadow, this)});`
      : '';
  }

  /**
   * Returns id attribute for svg output
   * @return {String}
   */
  getSvgCommons(
    this: FabricObjectSVGExportMixin & FabricObject & { id?: string },
  ) {
    return [
      this.id ? `id="${escapeXml(String(this.id))}" ` : '',
      this.clipPath ? getSvgClipPathAttribute(this.clipPath) : '',
    ].join('');
  }

  /**
   * Returns transform-string for svg-export
   * @param {Boolean} use the full transform or the single object one.
   * @return {String}
   */
  getSvgTransform(
    this: FabricObjectSVGExportMixin & FabricObject,
    full?: boolean,
    additionalTransform = '',
  ) {
    const transform = full ? this.calcTransformMatrix() : this.calcOwnMatrix();
    const svgTransform = `transform="${matrixToSVG(transform)}`;
    return `${svgTransform}${additionalTransform}" `;
  }

  /**
   * Returns svg representation of an instance
   * This function is implemented in each subclass
   * This is just because typescript otherwise cryies all the time
   * @return {Array} an array of strings with the specific svg representation
   * of the instance
   */
  _toSVG(_reviver?: TSVGReviver, _forMask?: boolean): string[] {
    return [''];
  }

  /**
   * Returns svg representation of an instance
   * @param {TSVGReviver} [reviver] Method for further parsing of svg representation.
   * @return {String} svg representation of an instance
   */
  toSVG(
    this: FabricObjectSVGExportMixin & FabricObject,
    reviver?: TSVGReviver,
  ) {
    return this._createBaseSVGMarkup(this._toSVG(reviver), {
      reviver,
    });
  }

  /**
   * Returns svg clipPath representation of an instance
   * @param {TSVGReviver} [reviver] Method for further parsing of svg representation.
   * @return {String} svg representation of an instance
   */
  toClipPathSVG(
    this: FabricObjectSVGExportMixin & FabricObject,
    reviver?: TSVGReviver,
  ) {
    return (
      '\t' +
      this._createBaseClipPathSVGMarkup(this._toSVG(reviver, this.inverted), {
        reviver,
      })
    );
  }

  /**
   * @private
   */
  _createSVGClipPathMarkup(this: FabricObject, reviver?: TSVGReviver): string {
    return this.clipPath
      ? createSVGClipPathMarkup(
          this.clipPath as FabricObject,
          () => getObjectMaskOptions(this),
          reviver,
        )
      : '';
  }

  /**
   * @private
   */
  _createBaseClipPathSVGMarkup(
    this: FabricObjectSVGExportMixin & FabricObject,
    objectMarkup: string[],
    {
      reviver,
      additionalTransform = '',
    }: { reviver?: TSVGReviver; additionalTransform?: string } = {},
  ) {
    // A path's offset shifts its geometry but must not shift its nested clip.
    const wrapPath = this.inverted && this.clipPath && additionalTransform;
    const rule = this.inverted ? 'fill-rule' : 'clip-rule';
    const commonPieces = [
      this.getSvgTransform(true, wrapPath ? '' : additionalTransform),
      this.getSvgCommons(),
      this.fillRule === 'evenodd' ? `${rule}="evenodd" ` : '',
    ].join('');
    const index = objectMarkup.indexOf('COMMON_PARTS');
    if (wrapPath) {
      objectMarkup[index] = `transform="${additionalTransform}" `;
      objectMarkup.unshift('<g ', commonPieces, '>\n');
      objectMarkup.push('</g>\n');
    } else {
      objectMarkup[index] = commonPieces;
    }
    const markup = objectMarkup.join('');
    return reviver ? reviver(markup) : markup;
  }

  /**
   * @private
   */
  _createBaseSVGMarkup(
    this: FabricObjectSVGExportMixin & FabricObject,
    objectMarkup: string[],
    {
      noStyle,
      reviver,
      withShadow,
      additionalTransform,
    }: {
      noStyle?: boolean;
      reviver?: TSVGReviver;
      withShadow?: boolean;
      additionalTransform?: string;
    } = {},
  ): string {
    const { shadow, stroke, fill, clipPath } = this;
    // Canvas casts the shadow from the already clipped object cache.
    const shadowAfterMask = shadow && clipPath?.inverted;
    // Filter the wrapper so opacity is applied before the shadow.
    const liftShadow = !!shadow && isTranslucentOpacity(this.opacity);
    const wrapShadow = withShadow || liftShadow || !!shadowAfterMask;
    const suppressZeroShadow =
      liftShadow && !(shadow.offsetX || shadow.offsetY || shadow.blur);
    const shadowInfo =
      wrapShadow && !suppressZeroShadow
        ? `style="${this.getSvgFilter()}" `
        : '';
    const styleInfo = noStyle
      ? ''
      : `style="${this.getSvgStyles(wrapShadow)}" `;
    const vectorEffect = this.strokeUniform
      ? 'vector-effect="non-scaling-stroke" '
      : '';
    const absoluteClipPath = clipPath?.absolutePositioned && !clipPath.inverted;
    const markup = [];
    // insert commons in the markup, style and svgCommons
    const index = objectMarkup.indexOf('COMMON_PARTS');
    const clipPathMarkup = this._createSVGClipPathMarkup(reviver);
    const commons = this.getSvgCommons();
    if (absoluteClipPath) {
      markup.push('<g ', withShadow ? shadowInfo : '', commons, ' >\n');
    }
    markup.push(
      '<g ',
      this.getSvgTransform(false),
      withShadow && absoluteClipPath ? '' : shadowInfo,
      shadowAfterMask ? '>\n<g ' : '',
      absoluteClipPath ? '' : commons,
      ' >\n',
    );
    const commonPieces = [
      styleInfo,
      vectorEffect,
      noStyle ? '' : this.addPaintOrder(),
      ' ',
      additionalTransform ? `transform="${additionalTransform}" ` : '',
    ].join('');
    objectMarkup[index] = commonPieces;
    if (isFiller(fill)) {
      markup.push(fill.toSVG(this));
    }
    if (isFiller(stroke) && stroke !== fill) {
      markup.push(stroke.toSVG(this));
    }
    if (shadow && !suppressZeroShadow) {
      markup.push(shadow.toSVG(this));
    }
    markup.push(clipPathMarkup, objectMarkup.join(''));
    markup.push('</g>\n');
    if (absoluteClipPath || shadowAfterMask) {
      markup.push('</g>\n');
    }
    return reviver ? reviver(markup.join('')) : markup.join('');
  }

  addPaintOrder(this: FabricObjectSVGExportMixin & FabricObject) {
    return this.paintFirst === FILL
      ? ''
      : ` paint-order="${escapeXml(this.paintFirst)}" `;
  }
}
