import type { TFiller, TMat2D, TSize, TSVGReviver } from '../../typedefs';
import type { XY } from '../../Point';
import type { FabricObject } from '../../shapes/Object/FabricObject';
import { toFixed } from './toFixed';
import { config } from '../../config';
import { uid } from '../internals/uid';
import { isPattern, isTextObject } from '../typeAssertions';
import { escapeXml } from '../lang_string';

// A pattern's SVG geometry depends on both the paint and its owner.
const svgIds = new WeakMap<object, number>();
const svgId = (value: object) => {
  if (!svgIds.has(value)) {
    svgIds.set(value, uid());
  }
  return svgIds.get(value);
};

export const getSvgPaintId = (paint: TFiller, owner?: TSize) =>
  owner && isPattern(paint)
    ? `SVGID_${svgId(paint)}_${svgId(owner)}`
    : `SVGID_${escapeXml(paint.id)}`;

/**
 * given an array of 6 number returns something like `"matrix(...numbers)"`
 * @param {TMat2D} transform an array with 6 numbers
 * @return {String} transform matrix for svg
 */
export const matrixToSVG = (transform: TMat2D) =>
  'matrix(' +
  transform
    .map((value) => toFixed(value, config.NUM_FRACTION_DIGITS))
    .join(' ') +
  ')';

export const getSvgClipPathAttribute = ({
  inverted,
  clipPathId,
}: Pick<FabricObject, 'inverted' | 'clipPathId'>) =>
  `${inverted ? 'mask' : 'clip-path'}="url(#${escapeXml(clipPathId ?? '')})" `;

export const createSVGClipPathMarkup = (
  clipPath: FabricObject,
  getMaskOptions: () => XY & TSize & { transform?: TMat2D },
  reviver?: TSVGReviver,
) => {
  const id = `${clipPath.inverted ? 'MASK' : 'CLIPPATH'}_${uid()}`;
  clipPath.clipPathId = id;
  let content = clipPath.toClipPathSVG(reviver);
  if (!clipPath.inverted) {
    return `<clipPath id="${id}" >\n${content}</clipPath>\n`;
  }

  const { x, y, width, height, transform } = getMaskOptions();
  const bounds = `x="${escapeXml(x)}" y="${escapeXml(y)}" width="${escapeXml(width)}" height="${escapeXml(height)}"`;
  // Plain geometry inherits black. For painted content, SourceAlpha gives
  // the same black silhouette regardless of inline fill colors.
  if (/<image\b|\s(?:style|fill)\s*=/.test(content)) {
    // Text emits its own markup without the usual COMMON_PARTS transform.
    const textTransform = isTextObject(clipPath)
      ? clipPath.getSvgTransform(true)
      : '';
    content = [
      `<filter id="${id}_alpha"><feColorMatrix in="SourceAlpha" /></filter>\n`,
      `<g ${textTransform}filter="url(#${id}_alpha)">\n${content}</g>\n`,
    ].join('');
  }
  return [
    `<mask id="${id}" maskUnits="userSpaceOnUse" maskContentUnits="userSpaceOnUse" ${bounds} fill="black" stroke="none">\n`,
    `<rect ${bounds} fill="white" />\n`,
    transform
      ? `<g transform="${matrixToSVG(transform)}">\n${content}</g>\n`
      : content,
    '</mask>\n',
  ].join('');
};
