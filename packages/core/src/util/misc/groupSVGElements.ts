import { LAYOUT_TYPE_INITIALIZATION } from '../../LayoutManager/constants';
import { LayoutManager } from '../../LayoutManager/LayoutManager';
import { FixedLayout } from '../../LayoutManager/LayoutStrategies/FixedLayout';
import type { StrictLayoutContext } from '../../LayoutManager/types';
import { Point, ZERO } from '../../Point';
import type { GroupProps } from '../../shapes/Group';
import { Group } from '../../shapes/Group';
import type { FabricObject } from '../../shapes/Object/FabricObject';
import { multiplyTransformMatrices } from './matrix';
import { sizeAfterTransform } from './objectTransforms';

class SVGViewportLayout extends FixedLayout {
  calcBoundingBox(objects: FabricObject[], context: StrictLayoutContext) {
    if (context.type === LAYOUT_TYPE_INITIALIZATION) {
      // The SVG parser has already mapped the artwork into viewport coordinates.
      const { width, height } = context.target;
      const size = new Point(width, height);
      return { size, center: size.scalarDivide(2) };
    }
    return super.calcBoundingBox(objects, context);
  }
}

function isClippedToViewport(
  object: FabricObject,
  width: number,
  height: number,
) {
  const { clipPath } = object;
  if (!clipPath || clipPath.inverted || clipPath.absolutePositioned) {
    return false;
  }
  // SVG clips are relative to each object. Compare their bounds in the
  // viewport plane, excluding the stroke which does not contribute to a clip.
  const matrix = multiplyTransformMatrices(
    object.calcOwnMatrix(),
    clipPath.calcOwnMatrix(),
  );
  const size = sizeAfterTransform(clipPath.width, clipPath.height, matrix);
  return (
    Math.abs(size.x - width) < 1e-6 * width &&
    Math.abs(size.y - height) < 1e-6 * height &&
    Math.abs(matrix[4] - width / 2) < 1e-6 * width &&
    Math.abs(matrix[5] - height / 2) < 1e-6 * height
  );
}

function extendsOutsideViewport(object: FabricObject, size: Point) {
  return Object.values(object.calcACoords()).some(
    (point) => !point.gte(ZERO) || !point.lte(size),
  );
}

/**
 * Groups SVG elements (usually those retrieved from SVG document)
 * @param {FabricObject[]} elements FabricObject(s) parsed from svg, to group
 * @return {FabricObject | Group}
 */
export const groupSVGElements = (
  elements: FabricObject[],
  options?: Partial<GroupProps>,
) => {
  if (elements?.length === 1) {
    return elements[0];
  }
  const { width, height, layoutManager } = options || {};
  if (!layoutManager && width && height && elements?.length) {
    const size = new Point(width, height);
    if (
      elements.every((object) => isClippedToViewport(object, width, height)) &&
      elements.some((object) => extendsOutsideViewport(object, size))
    ) {
      return new Group(elements, {
        ...options,
        layoutManager: new LayoutManager(new SVGViewportLayout()),
      });
    }
  }
  return new Group(elements, options);
};
