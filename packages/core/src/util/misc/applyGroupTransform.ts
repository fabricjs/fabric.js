import { CENTER } from '../../constants';
import type { TMat2D } from '../../typedefs';
import { addTransformToObject } from './objectTransforms';
import type { FabricObject } from '../../shapes/Object/FabricObject';
import type { Polyline } from '../../shapes/Polyline';

export const applyGroupTransform = (
  object: FabricObject &
    Partial<Pick<Polyline, 'exactBoundingBox' | 'pathOffset'>>,
  transform: TMat2D,
) => {
  const offset = object.exactBoundingBox && object.pathOffset;
  addTransformToObject(object, transform);

  // Exact bounds can move the local origin. Keep the vertices fixed in the scene.
  if (offset && object.pathOffset && !offset.eq(object.pathOffset)) {
    object.setPositionByOrigin(
      object.pathOffset.subtract(offset).transform(object.calcOwnMatrix()),
      CENTER,
      CENTER,
    );
  }
};
