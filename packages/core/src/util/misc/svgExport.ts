import type { Shadow } from '../../Shadow';
import type { FabricObject } from '../../shapes/Object/FabricObject';
import type { TFiller, TMat2D, TSize } from '../../typedefs';
import { toFixed } from './toFixed';
import { config } from '../../config';
import { uid } from '../internals/uid';
import { isPattern } from '../typeAssertions';
import { escapeXml } from '../lang_string';

// Pattern geometry and shadow compositing can depend on the owner.
const svgIds = new WeakMap<object, number>();
const svgId = (value: object) => {
  if (!svgIds.has(value)) {
    svgIds.set(value, uid());
  }
  return svgIds.get(value);
};

const getSvgId = (value: TFiller | Shadow, owner?: object) =>
  owner
    ? `SVGID_${svgId(value)}_${svgId(owner)}`
    : `SVGID_${escapeXml(value.id)}`;

export const getSvgPaintId = (paint: TFiller, owner?: TSize) =>
  getSvgId(paint, isPattern(paint) ? owner : undefined);

export const isTranslucentOpacity = (opacity?: number) =>
  typeof opacity === 'number' && opacity >= 0 && opacity < 1;

export const getSvgShadowId = (shadow: Shadow, owner: FabricObject) =>
  getSvgId(shadow, isTranslucentOpacity(owner.opacity) ? owner : undefined);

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
