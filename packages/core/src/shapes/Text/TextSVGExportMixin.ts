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
    const offsets = this._getSVGLeftTopOffsets();
    const textAndBg = this._getSVGTextAndBg(offsets.textTop, offsets.textLeft);
    return this._wrapSVGTextAndBg(textAndBg);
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

  private _getSVGLeftTopOffsets(this: TextSVGExportMixin & FabricText) {
    return {
      textLeft: -this.width / 2,
      textTop: -this.height / 2,
      lineTop: this.getHeightOfLine(0),
    };
  }

  private _wrapSVGTextAndBg(
    this: TextSVGExportMixin & FabricText,
    {
      textBgRects,
      textSpans,
    }: {
      textSpans: string[];
      textBgRects: string[];
    },
  ) {
    const noShadow = true;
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
      this.getSvgStyles(noShadow),
      '"',
      this.addPaintOrder(),
      ' >',
      textSpans.join(''),
      '</text>\n',
    ];
  }

  /**
   * @private
   * @param {Number} textTopOffset Text top offset
   * @param {Number} textLeftOffset Text left offset
   * @return {Object}
   */
  private _getSVGTextAndBg(
    this: TextSVGExportMixin & FabricText,
    textTopOffset: number,
    textLeftOffset: number,
  ) {
    const textSpans: string[] = [];
    const textBgRects: string[] = [];
    let height = textTopOffset;
    let lineOffset;

    // bounding-box background
    this.backgroundColor &&
      textBgRects.push(
        createSVGInlineRect(
          this.backgroundColor,
          -this.width / 2,
          -this.height / 2,
          this.width,
          this.height,
        ),
      );

    // text and text-background
    for (let i = 0, len = this._textLines.length; i < len; i++) {
      lineOffset = this._getLineLeftOffset(i);
      if (this.direction === 'rtl') {
        lineOffset += this.width;
      }
      if (this.textBackgroundColor || this.styleHas('textBackgroundColor', i)) {
        this._setSVGTextLineBg(
          textBgRects,
          i,
          textLeftOffset + lineOffset,
          height,
        );
      }
      this._setSVGTextLineText(
        textSpans,
        i,
        textLeftOffset + lineOffset,
        height,
      );
      height += this.getHeightOfLine(i);
    }

    return {
      textSpans,
      textBgRects,
    };
  }

  private _createTextCharSpan(
    this: TextSVGExportMixin & FabricText,
    char: string,
    styleDecl: TextStyleDeclaration,
    left: number,
    top: number,
    charBox: GraphemeBBox,
    isEndOfLine: boolean,
  ) {
    const numFractionDigit = config.NUM_FRACTION_DIGITS;
    const charSpacing = this._getWidthOfCharSpacing();
    const hasDecoration =
      (styleDecl.underline ?? this.underline) ||
      (styleDecl.overline ?? this.overline) ||
      (styleDecl.linethrough ?? this.linethrough);
    // every span has its own position, so the spacing doesn't move the text:
    // it makes the text decoration reach the next char, as on canvas
    const letterSpacing =
      charSpacing && hasDecoration && !isEndOfLine
        ? `letter-spacing: ${toFixed(charSpacing, numFractionDigit)}px; `
        : '';
    const styleProps =
      this.getSvgSpanStyles(
        styleDecl,
        char !== char.trim() || !!char.match(multipleSpacesRegex),
      ) + letterSpacing;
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
            i === len,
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
    let currentColor;
    let lastColor = this.getValueOfPropertyAt(i, 0, 'textBackgroundColor');
    for (let j = 0; j < line.length; j++) {
      const { left, width, kernedWidth } = this.__charBounds[i][j];
      currentColor = this.getValueOfPropertyAt(i, j, 'textBackgroundColor');
      if (currentColor === lastColor) {
        boxWidth += kernedWidth;
      } else {
        lastColor &&
          textBgRects.push(
            createSVGInlineRect(
              lastColor,
              leftOffset + boxStart,
              textTopOffset,
              boxWidth,
              heightOfLine,
            ),
          );
        boxStart = left;
        boxWidth = width;
        lastColor = currentColor;
      }
    }
    currentColor &&
      textBgRects.push(
        createSVGInlineRect(
          lastColor,
          leftOffset + boxStart,
          textTopOffset,
          // the line width doesn't include the char spacing after the last char
          boxWidth - this._getWidthOfCharSpacing(),
          heightOfLine,
        ),
      );
  }

  /**
   * Returns styles-string for svg-export
   * @param {Boolean} skipShadow a boolean to skip shadow filter output
   * @return {String}
   */
  getSvgStyles(this: TextSVGExportMixin & FabricText, skipShadow?: boolean) {
    const objectLevelTextDecorationColor = isSafeSvgStyleValue(
      this[TEXT_DECORATION_COLOR],
    )
      ? ` text-decoration-color: ${escapeXml(this[TEXT_DECORATION_COLOR])};`
      : '';
    return `${super.getSvgStyles(skipShadow)} text-decoration-thickness: ${toFixed((this.textDecorationThickness * this.getObjectScaling().y) / 10, config.NUM_FRACTION_DIGITS)}%;${objectLevelTextDecorationColor} white-space: pre;`;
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
