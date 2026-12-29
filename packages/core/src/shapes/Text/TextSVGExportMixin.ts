import { config } from '../../config';
import type { TSVGReviver } from '../../typedefs';
import { escapeXml } from '../../util/lang_string';
import { colorPropToSVG, createSVGRect } from '../../util/misc/svgParsing';
import { hasStyleChanged } from '../../util/misc/textStyles';
import { toFixed } from '../../util/misc/toFixed';
import { FabricObjectSVGExportMixin } from '../Object/FabricObjectSVGExportMixin';
import { type TextStyleDeclaration } from './StyledText';
import {
  JUSTIFY,
  TEXT_DECORATION_COLOR,
  TEXT_DECORATION_THICKNESS,
} from '../Text/constants';
import type { FabricText, GraphemeBBox } from './Text';
import { STROKE, FILL } from '../../constants';
import { createRotateMatrix } from '../../util/misc/matrix';
import { radiansToDegrees } from '../../util/misc/radiansDegreesConversion';
import { Point } from '../../Point';
import {
  getSafeSvgStyleNumber,
  getSafeSvgStyleToken,
  isSafeSvgStyleValue,
} from '../../util/internals/svgExportCheck';
import { matrixToSVG } from '../../util/misc/svgExport';
import { needsSVGMask } from '../../util/misc/svgClipPath';

const multipleSpacesRegex = /  +/g;
const dblQuoteRegex = /"/g;

function createSVGInlineRect(
  color: string,
  left: number,
  top: number,
  width: number,
  height: number,
) {
  return `\t\t${createSVGRect(color, { left, top, width, height })}\n`;
}

export class TextSVGExportMixin extends FabricObjectSVGExportMixin {
  _toSVG(this: TextSVGExportMixin & FabricText): string[] {
    return this._getTextSVG(this.getSvgStyles(true), this.backgroundColor);
  }

  toClipPathSVG(
    this: TextSVGExportMixin & FabricText,
    reviver?: TSVGReviver,
  ): string {
    if (!needsSVGMask(this)) {
      return super.toClipPathSVG(reviver);
    }
    // Like drawObject for clipping, omit the object background and override paint.
    const styles = `fill: black; stroke: none; opacity: 1; ${this._getSVGTextStyles()}`;
    return (
      '\t' +
      this._createBaseClipPathSVGMarkup(
        ['<g ', 'COMMON_PARTS', '>\n', ...this._getTextSVG(styles), '</g>\n'],
        { reviver },
      )
    );
  }

  toSVG(this: TextSVGExportMixin & FabricText, reviver?: TSVGReviver): string {
    const textSvg = this._createBaseSVGMarkup(this._toSVG(), {
      reviver,
      noStyle: true,
      withShadow: true,
    });
    const path = this.path;
    if (path) {
      return (
        textSvg +
        path._createBaseSVGMarkup(path._toSVG(), {
          reviver,
          withShadow: true,
          additionalTransform: matrixToSVG(this.calcOwnMatrix()),
        })
      );
    }
    return textSvg;
  }

  private _getTextSVG(
    this: TextSVGExportMixin & FabricText,
    styles: string,
    backgroundColor?: string,
  ) {
    const { textBgRects, textSpans } = this._getSVGTextAndBg(backgroundColor);
    const textDecoration = this.getSvgTextDecoration(this);
    return [
      textBgRects.join(''),
      '\t\t<text xml:space="preserve" ',
      `font-family="${escapeXml(this.fontFamily.replace(dblQuoteRegex, "'"))}" `,
      `font-size="${escapeXml(this.fontSize)}" `,
      this.fontStyle ? `font-style="${escapeXml(this.fontStyle)}" ` : '',
      this.fontWeight ? `font-weight="${escapeXml(this.fontWeight)}" ` : '',
      textDecoration ? `text-decoration="${textDecoration}" ` : '',
      this.direction === 'rtl' ? `direction="rtl" ` : '',
      'style="',
      styles,
      '"',
      this.addPaintOrder(),
      ' >',
      textSpans.join(''),
      '</text>\n',
    ];
  }

  private _getSVGTextAndBg(
    this: TextSVGExportMixin & FabricText,
    backgroundColor?: string,
  ) {
    const textSpans: string[] = [];
    const textBgRects: string[] = [];
    const { width, height } = this;
    const left = this._getLeftOffset();
    let top = this._getTopOffset();

    if (backgroundColor) {
      textBgRects.push(
        createSVGInlineRect(backgroundColor, -width / 2, top, width, height),
      );
    }

    for (let i = 0; i < this._textLines.length; i++) {
      const lineLeft = left + this._getLineLeftOffset(i);
      if (this.textBackgroundColor || this.styleHas('textBackgroundColor', i)) {
        this._setSVGTextLineBg(textBgRects, i, lineLeft, top);
      }
      this._setSVGTextLineText(textSpans, i, lineLeft, top);
      top += this.getHeightOfLine(i);
    }

    return { textSpans, textBgRects };
  }

  private _createTextCharSpan(
    this: TextSVGExportMixin & FabricText,
    char: string,
    styleDecl: TextStyleDeclaration,
    left: number,
    top: number,
    charBox: GraphemeBBox,
  ) {
    const numFractionDigit = config.NUM_FRACTION_DIGITS;
    const styleProps = this.getSvgSpanStyles(
      styleDecl,
      char !== char.trim() || !!char.match(multipleSpacesRegex),
    );
    const fillStyles = styleProps ? `style="${styleProps}" ` : '';
    const dy = styleDecl.deltaY;
    const dySpan = dy ? ` dy="${toFixed(dy, numFractionDigit)}" ` : '';
    const { angle, renderLeft, renderTop, width } = charBox;
    let angleAttr = '';
    if (renderLeft !== undefined) {
      const wBy2 = width / 2;
      angle &&
        (angleAttr = ` rotate="${toFixed(radiansToDegrees(angle), numFractionDigit)}" `);
      const m = createRotateMatrix({ angle: radiansToDegrees(angle!) });
      m[4] = renderLeft!;
      m[5] = renderTop!;
      const renderPoint = new Point(-wBy2, 0).transform(m);
      left = renderPoint.x;
      top = renderPoint.y;
    }

    return `<tspan x="${toFixed(left, numFractionDigit)}" y="${toFixed(
      top,
      numFractionDigit,
    )}" ${dySpan}${angleAttr}${fillStyles}>${escapeXml(char)}</tspan>`;
  }

  private _setSVGTextLineText(
    this: TextSVGExportMixin & FabricText,
    textSpans: string[],
    lineIndex: number,
    textLeftOffset: number,
    textTopOffset: number,
  ) {
    const lineHeight = this.getHeightOfLine(lineIndex);
    const isJustify = this.textAlign.includes(JUSTIFY);
    const line = this._textLines[lineIndex];
    let actualStyle;
    let nextStyle;
    let charsToRender = '';
    let charBox;
    let style;
    let boxWidth = 0;
    let timeToRender;

    textTopOffset +=
      (lineHeight * (1 - this._fontSizeFraction)) / this.lineHeight;
    for (let i = 0, len = line.length - 1; i <= len; i++) {
      timeToRender = i === len || this.charSpacing || this.path;
      charsToRender += line[i];
      charBox = this.__charBounds[lineIndex][i];
      if (boxWidth === 0) {
        textLeftOffset += charBox.kernedWidth - charBox.width;
        boxWidth += charBox.width;
      } else {
        boxWidth += charBox.kernedWidth;
      }
      if (isJustify && !timeToRender) {
        if (this._reSpaceAndTab.test(line[i])) {
          timeToRender = true;
        }
      }
      if (!timeToRender) {
        // if we have charSpacing or a path, we render char by char
        actualStyle =
          actualStyle || this.getCompleteStyleDeclaration(lineIndex, i);
        nextStyle = this.getCompleteStyleDeclaration(lineIndex, i + 1);
        timeToRender = hasStyleChanged(actualStyle, nextStyle, true);
      }
      if (timeToRender) {
        style = this._getStyleDeclaration(lineIndex, i);
        textSpans.push(
          this._createTextCharSpan(
            charsToRender,
            style,
            textLeftOffset,
            textTopOffset,
            charBox,
          ),
        );
        charsToRender = '';
        actualStyle = nextStyle;
        if (this.direction === 'rtl') {
          textLeftOffset -= boxWidth;
        } else {
          textLeftOffset += boxWidth;
        }
        boxWidth = 0;
      }
    }
  }

  private _setSVGTextLineBg(
    this: TextSVGExportMixin & FabricText,
    textBgRects: (string | number)[],
    i: number,
    leftOffset: number,
    textTopOffset: number,
  ) {
    const line = this._textLines[i];
    const heightOfLine = this.getHeightOfLine(i) / this.lineHeight;
    let boxWidth = 0;
    let boxStart = 0;
    let lastColor = this.getValueOfPropertyAt(i, 0, 'textBackgroundColor');
    const addBackground = (width: number) => {
      if (!lastColor) {
        return;
      }
      const left = leftOffset + boxStart;
      const x = this.direction === 'rtl' ? this.width - left - width : left;
      textBgRects.push(
        createSVGInlineRect(lastColor, x, textTopOffset, width, heightOfLine),
      );
    };

    for (let j = 0; j < line.length; j++) {
      const { left, width, kernedWidth } = this.__charBounds[i][j];
      const color = this.getValueOfPropertyAt(i, j, 'textBackgroundColor');
      if (color === lastColor) {
        boxWidth += kernedWidth;
      } else {
        addBackground(boxWidth);
        boxStart = left;
        boxWidth = width;
        lastColor = color;
      }
    }
    if (line.length) {
      // The line excludes the spacing after the last character.
      addBackground(boxWidth - this._getWidthOfCharSpacing());
    }
  }

  /**
   * Returns styles-string for svg-export
   * @param {Boolean} skipShadow a boolean to skip shadow filter output
   * @return {String}
   */
  getSvgStyles(this: TextSVGExportMixin & FabricText, skipShadow?: boolean) {
    return `${super.getSvgStyles(skipShadow)} ${this._getSVGTextStyles()}`;
  }

  private _getSVGTextStyles(this: TextSVGExportMixin & FabricText) {
    const objectLevelTextDecorationColor = isSafeSvgStyleValue(
      this[TEXT_DECORATION_COLOR],
    )
      ? ` text-decoration-color: ${escapeXml(this[TEXT_DECORATION_COLOR])};`
      : '';
    return `text-decoration-thickness: ${toFixed((this.textDecorationThickness * this.getObjectScaling().y) / 10, config.NUM_FRACTION_DIGITS)}%;${objectLevelTextDecorationColor} white-space: pre;`;
  }

  /**
   * Returns styles-string for svg-export
   * @param {Object} style the object from which to retrieve style properties
   * @param {Boolean} useWhiteSpace a boolean to include an additional attribute in the style.
   * @return {String}
   */
  getSvgSpanStyles(
    this: TextSVGExportMixin & FabricText,
    style: TextStyleDeclaration,
    useWhiteSpace?: boolean,
  ) {
    const {
      fontFamily,
      strokeWidth,
      stroke,
      fill,
      fontSize,
      fontStyle,
      fontWeight,
      textDecorationThickness,
      textDecorationColor,
      linethrough,
      overline,
      underline,
    } = style;

    const textDecoration = this.getSvgTextDecoration({
      underline: underline ?? this.underline,
      overline: overline ?? this.overline,
      linethrough: linethrough ?? this.linethrough,
    });
    const thickness =
      textDecorationThickness || this[TEXT_DECORATION_THICKNESS];
    const decorationColor = textDecorationColor || this[TEXT_DECORATION_COLOR];
    const safeStrokeWidth = getSafeSvgStyleNumber(strokeWidth);
    const safeFontFamily = getSafeSvgStyleToken(fontFamily);
    const safeFontSize = getSafeSvgStyleNumber(fontSize);
    const safeFontStyle = getSafeSvgStyleToken(fontStyle);
    const safeFontWeight =
      getSafeSvgStyleNumber(fontWeight) || getSafeSvgStyleToken(fontWeight);
    const safeDecorationColor = getSafeSvgStyleToken(decorationColor);
    return [
      stroke ? colorPropToSVG(STROKE, stroke, true, this) : '',
      safeStrokeWidth ? `stroke-width: ${escapeXml(safeStrokeWidth)}; ` : '',
      safeFontFamily
        ? `font-family: ${
            !safeFontFamily.includes("'") && !safeFontFamily.includes('"')
              ? `'${escapeXml(safeFontFamily)}'`
              : escapeXml(safeFontFamily)
          }; `
        : '',
      safeFontSize ? `font-size: ${escapeXml(safeFontSize)}px; ` : '',
      safeFontStyle ? `font-style: ${escapeXml(safeFontStyle)}; ` : '',
      safeFontWeight ? `font-weight: ${escapeXml(safeFontWeight)}; ` : '',
      textDecoration
        ? `text-decoration: ${textDecoration}; text-decoration-thickness: ${toFixed((thickness * this.getObjectScaling().y) / 10, config.NUM_FRACTION_DIGITS)}%;${
            safeDecorationColor
              ? ` text-decoration-color: ${escapeXml(safeDecorationColor)};`
              : ''
          } `
        : '',
      fill ? colorPropToSVG(FILL, fill, true, this) : '',
      useWhiteSpace ? 'white-space: pre; ' : '',
    ].join('');
  }

  /**
   * Returns text-decoration property for svg-export
   * @param {Object} style the object from which to retrieve style properties
   * @return {String}
   */
  getSvgTextDecoration(
    this: TextSVGExportMixin & FabricText,
    style: TextStyleDeclaration,
  ) {
    return (['overline', 'underline', 'line-through'] as const)
      .filter(
        (decoration) =>
          style[
            decoration.replace('-', '') as
              | 'overline'
              | 'underline'
              | 'linethrough'
          ],
      )
      .join(' ');
  }
}
