import { Point } from '../../Point';
import type { Group } from '../../shapes/Group';
import type { FabricObject } from '../../shapes/Object/FabricObject';
import { makeBoundingBoxFromPoints } from '../../util/misc/boundingBoxFromPoints';
import { sendPointToPlane } from '../../util/misc/planeChange';
import { resolveOrigin } from '../../util/misc/resolveOrigin';
import {
  LAYOUT_TYPE_ADDED,
  LAYOUT_TYPE_IMPERATIVE,
  LAYOUT_TYPE_INITIALIZATION,
} from '../constants';
import type { LayoutStrategyResult, StrictLayoutContext } from '../types';
import { LayoutStrategy } from './LayoutStrategy';
import { getObjectBounds } from './utils';
import { classRegistry } from '../../ClassRegistry';

/**
 * Layout will adjust the bounding box to match the clip path bounding box.
 */
export class ClipPathLayout extends LayoutStrategy {
  static readonly type = 'clip-path';

  private readonly pendingPositions = new WeakMap<Group, Point>();

  shouldPerformLayout(context: StrictLayoutContext): boolean {
    const { target } = context;
    const { clipPath } = target;
    if (!clipPath) {
      return false;
    }
    if (
      context.type === LAYOUT_TYPE_ADDED &&
      context.targets.length &&
      !clipPath.absolutePositioned
    ) {
      const position = this.pendingPositions.get(target);
      // Changing planes in a parent group can introduce roundoff.
      if (position && position.distanceFrom(target.getXY()) < 1e-8) {
        return true;
      }
    }
    return super.shouldPerformLayout(context);
  }

  shouldLayoutClipPath() {
    return false;
  }

  calcLayoutResult(
    context: StrictLayoutContext,
    objects: FabricObject[],
  ): LayoutStrategyResult | undefined {
    const { target } = context;
    const { clipPath, group } = target;
    const shouldLayout = this.shouldPerformLayout(context);
    // The first real addition consumes the pending layout even if the group moved.
    if (
      objects.length ||
      (context.type === LAYOUT_TYPE_IMPERATIVE && context.overrides)
    ) {
      this.pendingPositions.delete(target);
    }
    if (!clipPath || !shouldLayout) {
      return;
    }
    // TODO: remove stroke calculation from this case
    const { width, height } = makeBoundingBoxFromPoints(
      getObjectBounds(target, clipPath as FabricObject),
    );
    const size = new Point(width, height);
    if (clipPath.absolutePositioned) {
      //  we want the center point to exist in group's containing plane
      const clipPathCenter = sendPointToPlane(
        clipPath.getRelativeCenterPoint(),
        undefined,
        group ? group.calcTransformMatrix() : undefined,
      );
      return {
        center: clipPathCenter,
        size,
      };
    } else {
      //  we want the center point to exist in group's containing plane, so we send it upwards
      const clipPathCenter = clipPath
        .getRelativeCenterPoint()
        .transform(target.calcOwnMatrix(), true);
      if (
        context.type === LAYOUT_TYPE_INITIALIZATION &&
        !objects.length &&
        context.x === undefined &&
        context.y === undefined
      ) {
        // Without content the initial position comes entirely from the clip.
        this.pendingPositions.set(
          target,
          new Point(
            clipPathCenter.x + width * resolveOrigin(target.originX),
            clipPathCenter.y + height * resolveOrigin(target.originY),
          ),
        );
      }
      const { center = new Point(), correction = new Point() } =
        this.calcBoundingBox(objects, context) || {};
      return {
        center: center.add(clipPathCenter),
        correction: correction.subtract(clipPathCenter),
        size,
      };
    }
  }
}

classRegistry.setClass(ClipPathLayout);
