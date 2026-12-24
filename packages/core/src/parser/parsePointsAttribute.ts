import type { XY } from '../Point';
import { cleanupSvgAttribute } from '../util/internals/cleanupSvgAttribute';

/**
 * Parses "points" attribute, returning an array of values
 * @param {String} points points attribute string
 * @return {Array} array of points
 */
export function parsePointsAttribute(points: string | null): XY[] {
  // points attribute is required and must not be empty
  if (!points) {
    return [];
  }

  // numbers can also be separated by just a sign or a decimal point
  const pointsSplit = cleanupSvgAttribute(points).trim().split(' ');

  const parsedPoints = [];

  for (let i = 0; i < pointsSplit.length; i += 2) {
    parsedPoints.push({
      x: parseFloat(pointsSplit[i]),
      y: parseFloat(pointsSplit[i + 1]),
    });
  }

  // odd number of points is an error
  // if (parsedPoints.length % 2 !== 0) {
  //   return null;
  // }
  return parsedPoints;
}
