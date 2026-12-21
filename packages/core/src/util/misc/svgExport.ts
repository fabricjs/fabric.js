import type { TFiller, TMat2D, TSize } from '../../typedefs';
import { toFixed } from './toFixed';
import { config } from '../../config';
import { uid } from '../internals/uid';
import { isPattern } from '../typeAssertions';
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

export const isTranslucentOpacity = (opacity?: number) =>
  typeof opacity === 'number' && opacity >= 0 && opacity < 1;
