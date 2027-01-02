import type { TSVGReviver } from '../../typedefs';
import {
  getSafeSvgStyleNumber,
  getSafeSvgStyleToken,
} from '../../util/internals/svgExportCheck';
import { colorPropToSVG } from '../../util/misc/svgParsing';
import { FILL, NONE, STROKE } from '../../constants';
import type { FabricObject } from './FabricObject';
import { isFiller } from '../../util/typeAssertions';
import {
  createSVGClipPathMarkup,
  getSvgClipPathAttribute,
  needsSVGMask,
} from '../../util/misc/svgClipPath';
import {
  getSvgShadowId,
  isTranslucentOpacity,
  matrixToSVG,
} from '../../util/misc/svgExport';
import { escapeXml } from '../../util/lang_string';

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
    skipShadow = needsSVGMask(this.clipPath),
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
  _toSVG(_reviver?: TSVGReviver): string[] {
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
    // A group child can reuse the same clip and assign it a different ID.
    const commons = this.getSvgCommons();
    return (
      '\t' +
      this._createBaseClipPathSVGMarkup(this._toSVG(reviver), {
        reviver,
        commons,
      })
    );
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
      commons = this.getSvgCommons(),
    }: {
      reviver?: TSVGReviver;
      additionalTransform?: string;
      commons?: string;
    } = {},
  ) {
    // A path's offset shifts its geometry but must not shift its nested clip.
    const mask = needsSVGMask(this);
    const wrapPath = mask && this.clipPath && additionalTransform;
    const rule = mask ? 'fill-rule' : 'clip-rule';
    const commonPieces = [
      this.getSvgTransform(true, wrapPath ? '' : additionalTransform),
      commons,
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
    const mask = needsSVGMask(clipPath);
    // Canvas casts the shadow from the already clipped object cache.
    const shadowAfterMask = shadow && mask;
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
    const absoluteClipPath = clipPath?.absolutePositioned && !mask;
    const markup = [];
    const clipPathMarkup = createSVGClipPathMarkup(this, reviver);
    const commons = this.getSvgCommons();
    const transform = this.getSvgTransform(false);
    if (absoluteClipPath) {
      markup.push(
        '<g ',
        withShadow ? shadowInfo : '',
        commons,
        ' >\n<g ',
        transform,
        withShadow ? '' : shadowInfo,
        ' >\n',
      );
    } else if (shadowAfterMask) {
      markup.push('<g ', transform, shadowInfo, '>\n<g ', commons, ' >\n');
    } else {
      markup.push('<g ', transform, shadowInfo, commons, ' >\n');
    }
    objectMarkup[objectMarkup.indexOf('COMMON_PARTS')] = [
      styleInfo,
      vectorEffect,
      noStyle ? '' : this.addPaintOrder(),
      ' ',
      additionalTransform ? `transform="${additionalTransform}" ` : '',
    ].join('');
    if (isFiller(fill)) {
      markup.push(fill.toSVG(this));
    }
    if (isFiller(stroke) && stroke !== fill) {
      markup.push(stroke.toSVG(this));
    }
    if (shadow && !suppressZeroShadow) {
      markup.push(shadow.toSVG(this));
    }
    markup.push(clipPathMarkup, objectMarkup.join(''), '</g>\n');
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
