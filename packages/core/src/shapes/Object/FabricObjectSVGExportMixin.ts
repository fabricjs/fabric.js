import type { TSVGReviver } from '../../typedefs';
import {
  getSafeSvgStyleNumber,
  getSafeSvgStyleToken,
} from '../../util/internals/svgExportCheck';
import { uid } from '../../util/internals/uid';
import { colorPropToSVG } from '../../util/misc/svgParsing';
import { FILL, NONE, STROKE } from '../../constants';
import type { FabricObject } from './FabricObject';
import { isFiller } from '../../util/typeAssertions';
import { invertTransform } from '../../util/misc/matrix';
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
    skipShadow?: boolean,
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
   * SVG applies the filter of an element before its clip-path. The shadow has
   * to be on a parent of the clipped element or it would be clipped as well.
   * Flat objects are left out: a filter hides a parent without width or height.
   * @private
   */
  _hasShadowOnParent(this: FabricObjectSVGExportMixin & FabricObject): boolean {
    const { clipPath, shadow, width, height } = this;
    return !!(
      clipPath &&
      !clipPath.inverted &&
      shadow &&
      (shadow.offsetX || shadow.offsetY || shadow.blur) &&
      width &&
      height
    );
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
      this.clipPath
        ? `clip-path="url(#${escapeXml(
            (this.clipPath as FabricObjectSVGExportMixin & FabricObject)
              .clipPathId!,
          )})" `
        : '',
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
    return (
      '\t' +
      this._createBaseClipPathSVGMarkup(this._toSVG(reviver), {
        reviver,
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
    }: { reviver?: TSVGReviver; additionalTransform?: string } = {},
  ) {
    const commonPieces = [
      this.getSvgTransform(true, additionalTransform),
      this.getSvgCommons(),
    ].join('');
    // insert commons in the markup, style and svgCommons
    const index = objectMarkup.indexOf('COMMON_PARTS');
    objectMarkup[index] = commonPieces;
    return reviver ? reviver(objectMarkup.join('')) : objectMarkup.join('');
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
    const { shadow, stroke, fill } = this;
    const shadowOnParent = this._hasShadowOnParent();
    // Filter the wrapper so opacity is applied before the shadow.
    const liftShadow = !!shadow && isTranslucentOpacity(this.opacity);
    const wrapShadow = withShadow || liftShadow || shadowOnParent;
    const suppressZeroShadow =
      liftShadow && !(shadow.offsetX || shadow.offsetY || shadow.blur);
    const shadowInfo =
      wrapShadow && !suppressZeroShadow
        ? `style="${this.getSvgFilter()}" `
        : '';
    const styleInfo = noStyle
      ? ''
      : `style="${this.getSvgStyles(wrapShadow)}" `;
    const clipPath = this.clipPath as FabricObjectSVGExportMixin & FabricObject;
    const vectorEffect = this.strokeUniform
      ? 'vector-effect="non-scaling-stroke" '
      : '';
    const absoluteClipPath = clipPath && clipPath.absolutePositioned;
    const markup = [];
    // insert commons in the markup, style and svgCommons
    const index = objectMarkup.indexOf('COMMON_PARTS');
    let clipPathMarkup;
    if (clipPath) {
      clipPath.clipPathId = `CLIPPATH_${uid()}`;
      clipPathMarkup = `<clipPath id="${
        clipPath.clipPathId
      }" >\n${clipPath.toClipPathSVG(reviver)}</clipPath>\n`;
    }
    const commons =
      (withShadow && !shadowOnParent ? shadowInfo : '') + this.getSvgCommons();
    if (shadowOnParent) {
      // the shadow is exported in the plane of the object
      markup.push('<g ', this.getSvgTransform(false), shadowInfo, ' >\n');
    }
    if (absoluteClipPath) {
      markup.push(
        '<g ',
        // an absolute clip path has to stay out of the plane of the object
        shadowOnParent
          ? `transform="matrix(${invertTransform(this.calcOwnMatrix()).join(' ')})" `
          : '',
        commons,
        ' >\n',
      );
    }
    markup.push(
      '<g ',
      shadowOnParent && !absoluteClipPath ? '' : this.getSvgTransform(false),
      withShadow || shadowOnParent ? '' : shadowInfo,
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
    if (clipPath) {
      markup.push(clipPathMarkup);
    }
    markup.push(objectMarkup.join(''));
    markup.push('</g>\n');
    absoluteClipPath && markup.push('</g>\n');
    shadowOnParent && markup.push('</g>\n');
    return reviver ? reviver(markup.join('')) : markup.join('');
  }

  addPaintOrder(this: FabricObjectSVGExportMixin & FabricObject) {
    return this.paintFirst === FILL
      ? ''
      : ` paint-order="${escapeXml(this.paintFirst)}" `;
  }
}
