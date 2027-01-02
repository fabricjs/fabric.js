import type { TMat2D, TSize, TSVGReviver } from '../../typedefs';
import type { XY } from '../../Point';
import type { FabricObject } from '../../shapes/Object/FabricObject';
import { ALIASING_LIMIT } from '../../constants';
import { isCollection } from '../../Collection';
import { uid } from '../internals/uid';
import { escapeXml } from '../lang_string';
import { invertTransform } from './matrix';
import { sizeAfterTransform } from './objectTransforms';
import { matrixToSVG } from './svgExport';

type SVGMaskBounds = XY & TSize & { transform?: TMat2D };

const getObjectMaskBounds = (object: FabricObject): SVGMaskBounds => {
  const inverse = invertTransform(object.calcTransformMatrix());
  if (!inverse.every(Number.isFinite)) {
    // A singular transform has no visible area or local inverse.
    return { x: 0, y: 0, width: 0, height: 0 };
  }

  const { strokeUniform, strokeLineJoin, strokeMiterLimit } = object;
  const miter = strokeLineJoin === 'miter' ? Math.max(1, strokeMiterLimit) : 1;
  const stroke = object.hasStroke() ? object.strokeWidth * miter : 0;
  // The mask follows the object. Convert non-scaling strokes and edge padding
  // back to local units, even when the object is inside a transformed group.
  const fixedPadding = ALIASING_LIMIT + (strokeUniform ? stroke : 0);
  const padding = sizeAfterTransform(fixedPadding, fixedPadding, inverse);
  const localStroke = strokeUniform ? 0 : stroke;
  let width = object.width + localStroke + padding.x;
  let height = object.height + localStroke + padding.y;

  if (isCollection(object)) {
    // Fixed layouts need not contain their children or their shadows.
    object.forEachObject((child) => {
      const bounds = getObjectMaskBounds(child);
      const matrix = child.calcOwnMatrix();
      const { shadow } = child;
      // Allow for a rotated offset and three standard deviations on each side.
      const extra = shadow
        ? 2 * Math.sqrt(shadow.offsetX ** 2 + shadow.offsetY ** 2) +
          3 * shadow.blur
        : 0;
      const size = sizeAfterTransform(
        bounds.width + extra,
        bounds.height + extra,
        matrix,
      );
      width = Math.max(width, size.x + 2 * Math.abs(matrix[4]));
      height = Math.max(height, size.y + 2 * Math.abs(matrix[5]));
    });
  }

  return {
    x: -width / 2,
    y: -height / 2,
    width,
    height,
    transform: object.clipPath?.absolutePositioned ? inverse : undefined,
  };
};

type SVGClip = NonNullable<FabricObject['clipPath']> & { clipPathId?: string };

// SVG ignores masks inside <clipPath>. An inversion anywhere in the clip
// tree requires its enclosing clips to preserve the resulting alpha.
export const needsSVGMask = (clip?: SVGClip): boolean => {
  const object = clip as FabricObject | undefined;
  return (
    !!object &&
    (object.inverted ||
      needsSVGMask(object.clipPath) ||
      (isCollection(object) && object.getObjects().some(needsSVGMask)))
  );
};

export const getSvgClipPathAttribute = (clip: SVGClip) =>
  `${needsSVGMask(clip) ? 'mask' : 'clip-path'}="url(#${escapeXml(clip.clipPathId ?? '')})" `;

export const createSVGClipPathMarkup = (
  owner: FabricObject | { clipPath?: FabricObject; viewBox: XY & TSize },
  reviver?: TSVGReviver,
): string => {
  const clipPath = owner.clipPath as FabricObject | undefined;
  if (!clipPath) {
    return '';
  }

  const mask = needsSVGMask(clipPath);
  const id = `${mask ? 'MASK' : 'CLIPPATH'}_${uid()}`;
  clipPath.clipPathId = id;
  // Define nested clips as siblings before the geometry references them.
  const nested = createSVGClipPathMarkup(clipPath, reviver);
  let content = clipPath.toClipPathSVG(reviver);
  if (!mask) {
    return `${nested}<clipPath id="${id}" >\n${content}</clipPath>\n`;
  }

  const { x, y, width, height, transform }: SVGMaskBounds =
    'calcTransformMatrix' in owner ? getObjectMaskBounds(owner) : owner.viewBox;
  const bounds = `x="${escapeXml(x)}" y="${escapeXml(y)}" width="${escapeXml(width)}" height="${escapeXml(height)}"`;
  // Plain geometry inherits black. Check the final markup so custom shapes
  // and paint added by the reviver also get a black silhouette.
  if (clipPath.inverted && /<image\b|\s(?:style|fill)\s*=/.test(content)) {
    content = [
      `<filter id="${id}_alpha"><feColorMatrix in="SourceAlpha" /></filter>\n`,
      `<g filter="url(#${id}_alpha)">\n${content}</g>\n`,
    ].join('');
  }
  const mode = clipPath.inverted ? 'fill="black"' : 'mask-type="alpha"';
  return [
    nested,
    `<mask id="${id}" maskUnits="userSpaceOnUse" maskContentUnits="userSpaceOnUse" ${bounds} ${mode} stroke="none">\n`,
    clipPath.inverted ? `<rect ${bounds} fill="white" />\n` : '',
    transform
      ? `<g transform="${matrixToSVG(transform)}">\n${content}</g>\n`
      : content,
    '</mask>\n',
  ].join('');
};
