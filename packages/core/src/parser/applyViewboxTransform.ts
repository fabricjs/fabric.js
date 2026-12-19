import {
  svgNS,
  svgViewBoxElementsRegEx,
  reViewBoxAttrValue,
} from './constants';
import {
  parsePreserveAspectRatioAttribute,
  parseUnit,
} from '../util/misc/svgParsing';
import { NONE } from '../constants';
import { isPercent } from './percent';

export type ParsedViewboxTransform = Partial<{
  x: number;
  y: number;
  width: number;
  height: number;
  minX: number;
  minY: number;
  viewBoxWidth: number;
  viewBoxHeight: number;
}>;

function parseLength(value: string, reference?: number) {
  return reference && isPercent(value)
    ? (parseFloat(value) * reference) / 100
    : parseUnit(value);
}

/**
 * Apply the viewport translation and viewBox transform to the element's content.
 */
export function applyViewboxTransform(
  element: Element,
  parentViewport?: ParsedViewboxTransform,
): ParsedViewboxTransform {
  if (!svgViewBoxElementsRegEx.test(element.nodeName)) {
    return {};
  }
  // Percentages refer to the nearest viewport's user units, not canvas pixels.
  const parentWidth = parentViewport?.viewBoxWidth ?? parentViewport?.width;
  const parentHeight = parentViewport?.viewBoxHeight ?? parentViewport?.height;
  const widthAttr = element.getAttribute('width') || '100%';
  const heightAttr = element.getAttribute('height') || '100%';
  const xAttr = element.getAttribute('x');
  const yAttr = element.getAttribute('y');
  const x = parseLength(xAttr || '0', parentWidth);
  const y = parseLength(yAttr || '0', parentHeight);
  const viewBox = element.getAttribute('viewBox')?.match(reViewBoxAttrValue);
  const viewBoxWidth = viewBox ? parseFloat(viewBox[3]) : 0;
  const viewBoxHeight = viewBox ? parseFloat(viewBox[4]) : 0;
  const missingDimAttr =
    (!parentWidth && widthAttr === '100%') ||
    (!parentHeight && heightAttr === '100%');
  const width = missingDimAttr
    ? viewBoxWidth
    : parseLength(widthAttr, parentWidth);
  const height = missingDimAttr
    ? viewBoxHeight
    : parseLength(heightAttr, parentHeight);

  const translateMatrix =
    element.parentElement && (xAttr || yAttr) ? ` translate(${x} ${y}) ` : '';
  const parsedDim: ParsedViewboxTransform = {
    ...(parentViewport && { x, y }),
    width,
    height,
  };

  if (!viewBox) {
    if (translateMatrix) {
      element.setAttribute(
        'transform',
        (element.getAttribute('transform') || '') + translateMatrix,
      );
      element.removeAttribute('x');
      element.removeAttribute('y');
    }
    return parsedDim;
  }

  const minX = -parseFloat(viewBox[1]);
  const minY = -parseFloat(viewBox[2]);
  parsedDim.minX = minX;
  parsedDim.minY = minY;
  parsedDim.viewBoxWidth = viewBoxWidth;
  parsedDim.viewBoxHeight = viewBoxHeight;
  let scaleX = missingDimAttr ? 1 : width / viewBoxWidth;
  let scaleY = missingDimAttr ? 1 : height / viewBoxHeight;
  let widthDiff = 0;
  let heightDiff = 0;

  // default is to preserve aspect ratio
  const preserveAspectRatio = parsePreserveAspectRatioAttribute(
    element.getAttribute('preserveAspectRatio') || '',
  );
  if (preserveAspectRatio.alignX !== NONE) {
    //translate all container for the effect of Mid, Min, Max
    if (preserveAspectRatio.meetOrSlice === 'meet') {
      scaleY = scaleX = scaleX > scaleY ? scaleY : scaleX;
      // calculate additional translation to move the viewbox
    }
    if (preserveAspectRatio.meetOrSlice === 'slice') {
      scaleY = scaleX = scaleX > scaleY ? scaleX : scaleY;
      // calculate additional translation to move the viewbox
    }
    widthDiff = width - viewBoxWidth * scaleX;
    heightDiff = height - viewBoxHeight * scaleX;
    if (preserveAspectRatio.alignX === 'Mid') {
      widthDiff /= 2;
    }
    if (preserveAspectRatio.alignY === 'Mid') {
      heightDiff /= 2;
    }
    if (preserveAspectRatio.alignX === 'Min') {
      widthDiff = 0;
    }
    if (preserveAspectRatio.alignY === 'Min') {
      heightDiff = 0;
    }
  }

  if (
    scaleX === 1 &&
    scaleY === 1 &&
    minX === 0 &&
    minY === 0 &&
    !xAttr &&
    !yAttr &&
    (!parentViewport || (widthDiff === 0 && heightDiff === 0))
  ) {
    return parsedDim;
  }

  const offsetX = minX * scaleX + widthDiff;
  const offsetY = minY * scaleY + heightDiff;
  const matrix = `${translateMatrix} matrix(${scaleX} 0 0 ${scaleY} ${offsetX} ${offsetY}) `;
  // On a nested svg, an explicit clip-path uses the same user space as its children.
  if (element.nodeName === 'svg' && !parentViewport) {
    const el = element.ownerDocument.createElementNS(svgNS, 'g');
    while (element.firstChild) {
      el.appendChild(element.firstChild);
    }
    el.setAttribute('transform', matrix);
    element.appendChild(el);
  } else {
    element.removeAttribute('x');
    element.removeAttribute('y');
    element.setAttribute(
      'transform',
      (element.getAttribute('transform') || '') + matrix,
    );
  }
  return parsedDim;
}
