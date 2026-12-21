import { config } from '../../config';
import { iMatrix } from '../../constants';
import { Point } from '../../Point';
import {
  applyViewboxTransform,
  type ParsedViewboxTransform,
} from '../../parser/applyViewboxTransform';
import { reNum, reViewBoxAttrValue } from '../../parser/constants';
import { parseTransformAttribute } from '../../parser/parseTransformAttribute';
import { isPercent } from '../../parser/percent';
import type { FabricObject } from '../../shapes/Object/FabricObject';
import type { TMat2D, TSize } from '../../typedefs';
import { createCanvasElementFor } from '../../util/misc/dom';
import {
  calcPlaneScaleY,
  calcPlaneZoom,
  createScaleMatrix,
  multiplyTransformMatrices,
} from '../../util/misc/matrix';
import { parseUnit } from '../../util/misc/svgParsing';
import { Pattern } from '../Pattern';

const reLength = new RegExp(`^${reNum}(?:%|px|mm|cm|in|pt|pc|em)?$`);

function parseLength(value: string | null, extent: number, userSpace: boolean) {
  const length = value?.trim() || '0';
  if (!reLength.test(length)) {
    return NaN;
  }
  return isPercent(length)
    ? (parseFloat(length) / 100) * extent
    : parseUnit(length) * (userSpace ? 1 : extent);
}

function rasterSize(width: number, height: number, transform: TMat2D): TSize {
  const { maxCacheSideLimit, perfLimitSizeTotal } = config;
  // Sample fractional periods at least twice per unit, and magnified tiles
  // at their displayed resolution, subject to the same limits as object caches.
  const pixels = (length: number, scale: number) =>
    Math.min(
      maxCacheSideLimit,
      perfLimitSizeTotal,
      Math.ceil(length * Math.max(Number.isInteger(length) ? 1 : 2, scale)),
    );
  const w = pixels(width, calcPlaneZoom(transform));
  const h = pixels(height, calcPlaneScaleY(transform));
  const factor = Math.min(1, Math.sqrt(perfLimitSizeTotal / (w * h)));
  return {
    width: Math.max(1, Math.floor(w * factor)),
    height: Math.max(1, Math.floor(h * factor)),
  };
}

/** Establish the tile's content coordinates before parsing its descendants. */
function setContentTransform(
  el: Element,
  target: TSize,
  { width, height }: TSize,
  scaleX: number,
  scaleY: number,
): ParsedViewboxTransform | null {
  // The tile origin affects placement, not the coordinate system of its children.
  el.removeAttribute('x');
  el.removeAttribute('y');
  const viewBox = el.getAttribute('viewBox');
  let viewport: ParsedViewboxTransform = {};
  if (viewBox && reViewBoxAttrValue.test(viewBox)) {
    el.setAttribute('transform', `scale(${scaleX} ${scaleY})`);
    el.setAttribute('width', String(width));
    el.setAttribute('height', String(height));
    viewport = applyViewboxTransform(el);
    if (!(viewport.viewBoxWidth! > 0 && viewport.viewBoxHeight! > 0)) {
      return null;
    }
  } else {
    if (el.getAttribute('patternContentUnits') === 'objectBoundingBox') {
      if (!target.width || !target.height) {
        return null;
      }
      scaleX *= target.width;
      scaleY *= target.height;
    }
    el.setAttribute('transform', `scale(${scaleX} ${scaleY})`);
  }
  // Do not let shapes with omitted dimensions inherit the tile's size.
  el.removeAttribute('width');
  el.removeAttribute('height');
  return viewport;
}

function renderTile(
  size: TSize,
  objects: (FabricObject | null)[],
  opacity: number,
) {
  const source = createCanvasElementFor(size);
  const ctx = source.getContext('2d')!;
  for (const object of objects) {
    if (object) {
      // A second raster pass through the object cache blurs fine tile details.
      // Isolate opacity and shadows so they apply once to the whole child.
      object.objectCaching = object.opacity < 1 || !!object.shadow;
      object.render(ctx);
      object.dispose();
    }
  }
  // Apply paint opacity once, including where children overlap.
  if (opacity < 1) {
    ctx.save();
    ctx.globalCompositeOperation = 'destination-in';
    ctx.globalAlpha = opacity;
    ctx.fillRect(0, 0, size.width, size.height);
    ctx.restore();
  }
  return source;
}

/** Resolve an isolated pattern template in the referencing element's user space. */
export async function parsePattern(
  el: Element,
  instance: FabricObject & { transformMatrix?: TMat2D },
  viewport: ParsedViewboxTransform,
  opacity: number,
  parseChildren: (
    root: Element,
    viewport: ParsedViewboxTransform,
  ) => Promise<(FabricObject | null)[]>,
): Promise<Pattern | null> {
  const userSpace = el.getAttribute('patternUnits') === 'userSpaceOnUse';
  const w = userSpace
    ? viewport.viewBoxWidth || viewport.width || 0
    : instance.width;
  const h = userSpace
    ? viewport.viewBoxHeight || viewport.height || 0
    : instance.height;
  const x = parseLength(el.getAttribute('x'), w, userSpace);
  const y = parseLength(el.getAttribute('y'), h, userSpace);
  const width = parseLength(el.getAttribute('width'), w, userSpace);
  const height = parseLength(el.getAttribute('height'), h, userSpace);
  const transform = parseTransformAttribute(
    el.getAttribute('patternTransform') || '',
  );
  if (
    !(width > 0 && height > 0) ||
    ![x, y, width, height, ...transform].every(Number.isFinite) ||
    transform[0] * transform[3] === transform[1] * transform[2]
  ) {
    return null;
  }

  // The object transform affects raster density, not the local tile origin.
  const size = rasterSize(
    width,
    height,
    multiplyTransformMatrices(instance.transformMatrix || iMatrix, transform),
  );
  const scaleX = size.width / width;
  const scaleY = size.height / height;
  if (!Number.isFinite(scaleX) || !Number.isFinite(scaleY)) {
    return null;
  }

  const contentViewport = setContentTransform(
    el,
    instance,
    { width, height },
    scaleX,
    scaleY,
  );
  if (!contentViewport) {
    return null;
  }
  const objects = await parseChildren(el, contentViewport);
  const source = renderTile(size, objects, opacity);

  // SVG transforms the tile origin too. Fabric translates relative to the
  // top-left corner *before* applying the pattern matrix, for fill and stroke.
  const topLeft = instance
    ._findCenterFromElement()
    .subtract(new Point(instance.width / 2, instance.height / 2));
  const origin = new Point(x, y);
  const offset = (userSpace ? origin : origin.add(topLeft))
    .transform(transform, true)
    .subtract(topLeft);
  return new Pattern({
    source,
    offsetX: offset.x,
    offsetY: offset.y,
    // Undo integer rounding and cache limits without changing the repeat period.
    patternTransform: multiplyTransformMatrices(
      transform,
      createScaleMatrix(1 / scaleX, 1 / scaleY),
    ),
  });
}
