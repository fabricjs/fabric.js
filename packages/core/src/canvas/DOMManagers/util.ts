import { BOTTOM, LEFT, NONE, RIGHT, TOP } from '../../constants';
import type { TSize } from '../../typedefs';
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

const parsePx = (value?: string) => parseFloat(value || '') || 0;

/**
 * Estimates positive, axis-aligned CSS transform scale by comparing visual
 * border-box bounds to untransformed integer layout dimensions.
 * Does not account for rotation, skew, or negative scale, and may have slight
 * subpixel error when layout dimensions are fractional.
 */
const getBorderBoxScale = (
  element: HTMLElement,
  boundsWidth: number,
  boundsHeight: number,
) => {
  const { offsetWidth, offsetHeight } = element;
  return {
    x: offsetWidth && boundsWidth ? boundsWidth / offsetWidth : 1,
    y: offsetHeight && boundsHeight ? boundsHeight / offsetHeight : 1,
  };
};

/**
 * Returns the visual content-box origin (document-relative, border and padding
 * excluded) and size for a given element.
 */
export function getElementContentBox(element: HTMLElement) {
  const doc = element && getDocumentFromElement(element);
  if (!doc) {
    return { left: 0, top: 0, width: 0, height: 0 };
  }

  let bounds: Partial<DOMRect> = { left: 0, top: 0, width: 0, height: 0 };
  if (typeof element.getBoundingClientRect !== 'undefined') {
    bounds = element.getBoundingClientRect();
  }

  let width = bounds.width || 0;
  let height = bounds.height || 0;
  if (!width && RIGHT in bounds && LEFT in bounds) {
    width = Math.abs((bounds.right ?? 0) - (bounds.left ?? 0));
  }
  if (!height && TOP in bounds && BOTTOM in bounds) {
    height = Math.abs((bounds.top ?? 0) - (bounds.bottom ?? 0));
  }

  const elemStyle = getWindowFromElement(element)?.getComputedStyle(
    element,
    null,
  );
  let leftInset = 0;
  let topInset = 0;
  let rightInset = 0;
  let bottomInset = 0;
  if (elemStyle) {
    leftInset =
      parsePx(elemStyle.borderLeftWidth) + parsePx(elemStyle.paddingLeft);
    topInset =
      parsePx(elemStyle.borderTopWidth) + parsePx(elemStyle.paddingTop);
    rightInset =
      parsePx(elemStyle.borderRightWidth) + parsePx(elemStyle.paddingRight);
    bottomInset =
      parsePx(elemStyle.borderBottomWidth) + parsePx(elemStyle.paddingBottom);
  }

  const horizontalInset = leftInset + rightInset;
  const verticalInset = topInset + bottomInset;
  let offsetLeft = 0;
  let offsetTop = 0;

  if (horizontalInset || verticalInset) {
    const scale = getBorderBoxScale(element, width, height);
    offsetLeft = leftInset * scale.x;
    offsetTop = topInset * scale.y;
    if (width) {
      width = Math.max(width - horizontalInset * scale.x, 0);
    }
    if (height) {
      height = Math.max(height - verticalInset * scale.y, 0);
    }
  }

  const docElem = doc.documentElement;
  const scrollLeftTop = getScrollLeftTop(element);

  return {
    left:
      (bounds.left || 0) +
      scrollLeftTop.left -
      (docElem.clientLeft || 0) +
      offsetLeft,
    top:
      (bounds.top || 0) +
      scrollLeftTop.top -
      (docElem.clientTop || 0) +
      offsetTop,
    width,
    height,
  };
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
