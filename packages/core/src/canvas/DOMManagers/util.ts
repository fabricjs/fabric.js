import { NONE } from '../../constants';
import type { TSize } from '../../typedefs';
import { findScaleToCover, findScaleToFit } from '../../util/misc/findScaleTo';
import {
  getDocumentFromElement,
  getWindowFromElement,
  getScrollLeftTop,
} from '../../util/dom_misc';

export const setCanvasDimensions = (
  el: HTMLCanvasElement,
  ctx: CanvasRenderingContext2D,
  { width, height }: TSize,
  retinaScaling = 1,
) => {
  el.width = width;
  el.height = height;
  if (retinaScaling > 1) {
    el.setAttribute('width', (width * retinaScaling).toString());
    el.setAttribute('height', (height * retinaScaling).toString());
    ctx.scale(retinaScaling, retinaScaling);
  }
};

export type CSSDimensions = {
  width: number | string;
  height: number | string;
};

export const setCSSDimensions = (
  el: HTMLElement,
  { width, height }: Partial<CSSDimensions>,
) => {
  width && (el.style.width = typeof width === 'number' ? `${width}px` : width);
  height &&
    (el.style.height = typeof height === 'number' ? `${height}px` : height);
};

const inset = (border: string, padding: string) =>
  (parseFloat(border) || 0) + (parseFloat(padding) || 0);

// Computed object-position uses percentages of the remaining space and CSS
// pixels. An offset from the right or bottom can combine both in calc().
function positionOffset(value = '50%', space: number) {
  if (value.endsWith('%')) {
    return (space * parseFloat(value)) / 100;
  }
  if (value.endsWith('px')) {
    return parseFloat(value);
  }
  const calc = /^calc\(([-\d.]+)% ([+-]) ([\d.]+)px\)$/.exec(value);
  return calc
    ? (space * Number(calc[1])) / 100 + Number(calc[2] + calc[3])
    : space / 2;
}

function getFitScale(fit: string, source: TSize, box: TSize) {
  switch (fit) {
    case 'cover':
      return findScaleToCover(source, box);
    case 'contain':
      return findScaleToFit(source, box);
    case 'scale-down':
      return Math.min(1, findScaleToFit(source, box));
    default:
      return 1;
  }
}

/**
 * Returns the document-relative box of the displayed content, including
 * canvas object fitting and axis-aligned CSS scaling.
 */
export function getElementContentBox(element: HTMLElement) {
  const doc = element && getDocumentFromElement(element);
  if (!doc) {
    return { left: 0, top: 0, width: 0, height: 0 };
  }

  const { left, top, width, height } = element.getBoundingClientRect();
  const view = getWindowFromElement(element);
  const style = view?.getComputedStyle(element) || ({} as CSSStyleDeclaration);
  const x = inset(style.borderLeftWidth, style.paddingLeft);
  const y = inset(style.borderTopWidth, style.paddingTop);
  const horizontal = x + inset(style.borderRightWidth, style.paddingRight);
  const vertical = y + inset(style.borderBottomWidth, style.paddingBottom);

  const fit =
    style.objectFit &&
    style.objectFit !== 'fill' &&
    view &&
    element instanceof view.HTMLCanvasElement;
  const layoutWidth = (horizontal || fit) && element.offsetWidth;
  const layoutHeight = (vertical || fit) && element.offsetHeight;
  const scaleX = width && layoutWidth ? width / layoutWidth : 1;
  const scaleY = height && layoutHeight ? height / layoutHeight : 1;
  const root = doc.documentElement;
  const scroll = getScrollLeftTop(element);

  const box = {
    left: left + scroll.left - (root.clientLeft || 0) + x * scaleX,
    top: top + scroll.top - (root.clientTop || 0) + y * scaleY,
    width: Math.max(0, width - horizontal * scaleX),
    height: Math.max(0, height - vertical * scaleY),
  };
  if (fit && box.width && box.height && element.width && element.height) {
    // Fit in layout coordinates before applying any non-uniform CSS transform.
    const size = { width: box.width / scaleX, height: box.height / scaleY };
    const scale = getFitScale(style.objectFit, element, size);
    const [posX, posY] = style.objectPosition.match(/\w+\([^)]+\)|\S+/g) || [];
    const w = element.width * scale;
    const h = element.height * scale;
    box.left += positionOffset(posX, size.width - w) * scaleX;
    box.top += positionOffset(posY, size.height - h) * scaleY;
    box.width = w * scaleX;
    box.height = h * scaleY;
  }
  return box;
}

/**
 * Returns offset for a given element
 * @param {HTMLElement} element Element to get offset for
 * @return {Object} Object with "left" and "top" properties
 */
export function getElementOffset(element: HTMLElement) {
  const { left, top } = getElementContentBox(element);
  return { left, top };
}

/**
 * Makes element unselectable
 * @param {HTMLElement} element Element to make unselectable
 * @return {HTMLElement} Element that was passed in
 */
export function makeElementUnselectable(element: HTMLElement) {
  if (typeof element.onselectstart !== 'undefined') {
    element.onselectstart = () => false;
  }
  element.style.userSelect = NONE;
  return element;
}
