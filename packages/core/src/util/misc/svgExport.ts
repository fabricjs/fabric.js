import type { TFiller, TMat2D, TSize } from '../../typedefs';
import { toFixed } from './toFixed';
import { config } from '../../config';
import { uid } from '../internals/uid';
import { isPattern } from '../typeAssertions';

// Tile geometry depends on the owner. Its fill and stroke can share one definition.
const patternIds = new WeakMap<TFiller, WeakMap<TSize, number>>();

export const getSvgPaintId = (paint: TFiller, owner?: TSize) => {
  if (!owner || !isPattern(paint)) {
    return paint.id;
  }
  let ids = patternIds.get(paint);
  if (!ids) {
    ids = new WeakMap();
    patternIds.set(paint, ids);
  }
  const id = ids.get(owner) ?? uid();
  ids.set(owner, id);
  return id;
};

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
