import {
  svgNS,
  svgViewBoxElementsRegEx,
  reViewBoxAttrValue,
} from './constants';
import {
  parsePreserveAspectRatioAttribute,
  parseUnit,
  type MinMidMax,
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

const align = (mode: MinMidMax, extra: number) =>
  mode === 'Min' ? 0 : mode === 'Mid' ? extra / 2 : extra;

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
  const get = (name: string) => element.getAttribute(name) || '';
  // Resolve percentages in the nearest viewport's user units.
  const parent = parentViewport || {};
  const parentWidth = parent.viewBoxWidth ?? parent.width;
  const parentHeight = parent.viewBoxHeight ?? parent.height;
  const widthAttr = get('width') || '100%';
  const heightAttr = get('height') || '100%';
  const xAttr = get('x');
  const yAttr = get('y');
  const x = parseLength(xAttr || '0', parentWidth);
  const y = parseLength(yAttr || '0', parentHeight);
  const viewBox = get('viewBox').match(reViewBoxAttrValue);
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

  let matrix =
    element.parentElement && (xAttr || yAttr) ? ` translate(${x} ${y}) ` : '';
  const parsedDim: ParsedViewboxTransform = {
    ...(parentViewport && { x, y }),
    width,
    height,
  };

  if (viewBox) {
    const minX = -parseFloat(viewBox[1]);
    const minY = -parseFloat(viewBox[2]);
    parsedDim.minX = minX;
    parsedDim.minY = minY;
    parsedDim.viewBoxWidth = viewBoxWidth;
    parsedDim.viewBoxHeight = viewBoxHeight;
    let scaleX = missingDimAttr ? 1 : width / viewBoxWidth;
    let scaleY = missingDimAttr ? 1 : height / viewBoxHeight;
    const { alignX, alignY, meetOrSlice } = parsePreserveAspectRatioAttribute(
      get('preserveAspectRatio'),
    );
    let widthDiff = 0;
    let heightDiff = 0;
    if (alignX !== NONE) {
      if (meetOrSlice === 'meet') {
        scaleX = scaleY = Math.min(scaleX, scaleY);
      } else if (meetOrSlice === 'slice') {
        scaleX = scaleY = Math.max(scaleX, scaleY);
      }
      widthDiff = align(alignX, width - viewBoxWidth * scaleX);
      heightDiff = align(alignY, height - viewBoxHeight * scaleY);
    }
    if (
      scaleX !== 1 ||
      scaleY !== 1 ||
      minX ||
      minY ||
      xAttr ||
      yAttr ||
      (parentViewport && (widthDiff || heightDiff))
    ) {
      const offsetX = minX * scaleX + widthDiff;
      const offsetY = minY * scaleY + heightDiff;
      matrix += ` matrix(${scaleX} 0 0 ${scaleY} ${offsetX} ${offsetY}) `;
    }
  }

  if (!matrix) {
    return parsedDim;
  }
  // On a nested svg, an explicit clip-path uses the same user space as its children.
  if (viewBox && element.nodeName === 'svg' && !parentViewport) {
    const el = element.ownerDocument.createElementNS(svgNS, 'g');
    while (element.firstChild) {
      el.appendChild(element.firstChild);
    }
    el.setAttribute('transform', matrix);
    element.appendChild(el);
  } else {
    element.removeAttribute('x');
    element.removeAttribute('y');
    element.setAttribute('transform', get('transform') + matrix);
  }
  return parsedDim;
}
