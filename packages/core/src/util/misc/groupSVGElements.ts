import type { GroupProps } from '../../shapes/Group';
import { Group } from '../../shapes/Group';
import type { FabricObject } from '../../shapes/Object/FabricObject';
import { LayoutManager } from '../../LayoutManager/LayoutManager';
import { FixedLayout } from '../../LayoutManager/LayoutStrategies/FixedLayout';
import { Point } from '../../Point';

/**
 * TODO experiment with different layout manager and svg results ( fixed fit content )
 * Groups SVG elements (usually those retrieved from SVG document)
 * @param {FabricObject[]} elements FabricObject(s) parsed from svg, to group
 * @param {Object} [options] options parsed from the svg, passed to the group
 * @param {Object} [groupingOptions]
 * @param {Boolean} [groupingOptions.preserveViewBox] return a group sized to the svg viewport
 * (`options.width` and `options.height`), keeping the empty space around the content,
 * also when the svg has a single element
 * @return {FabricObject | Group}
 */
export const groupSVGElements = (
  elements: FabricObject[],
  options?: Partial<GroupProps>,
  { preserveViewBox = false }: { preserveViewBox?: boolean } = {},
) => {
  const width = options?.width;
  const height = options?.height;
  if (preserveViewBox && width && height) {
    const group = new Group(elements, {
      ...options,
      layoutManager: new LayoutManager(new FixedLayout()),
    });
    // parsed elements are positioned in the viewport plane, from 0,0 to width,height
    group.triggerLayout({
      overrides: {
        center: new Point(width / 2, height / 2),
        size: new Point(width, height),
      },
    });
    return group;
  }
  if (elements && elements.length === 1) {
    return elements[0];
  }
  return new Group(elements, options);
};
