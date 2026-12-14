const gradientsAttrs = [
  'gradientTransform',
  'x1',
  'x2',
  'y1',
  'y2',
  'gradientUnits',
  'cx',
  'cy',
  'r',
  'fx',
  'fy',
];
const xlinkAttr = 'xlink:href';
const hrefAttr = 'href';

/**
 * SVG2 plain `href` takes precedence over the deprecated `xlink:href`
 * @see https://www.w3.org/TR/SVG2/linking.html#XLinkRefAttrs
 */
export const getGradientHref = (gradient: Element) =>
  gradient.getAttribute(hrefAttr) || gradient.getAttribute(xlinkAttr);

export function recursivelyParseGradientsXlink(
  doc: NonElementParentNode,
  initialGradient: Element,
) {
  const links = new Map<Element, Element | null>();
  let current: Element | null = initialGradient;
  while (current && !links.has(current)) {
    const href = getGradientHref(current);
    if (!href) {
      break;
    }
    const next = doc.getElementById(href.slice(1));
    links.set(current, next);
    current = next;
  }

  // When walking backward, skip inheritance until all cyclic links are cleared.
  let inCycle = current !== null && links.has(current);
  for (const [gradient, referencedGradient] of Array.from(links).reverse()) {
    if (referencedGradient && !inCycle) {
      gradientsAttrs.forEach((attr) => {
        const value = referencedGradient.getAttribute(attr);
        if (!gradient.hasAttribute(attr) && value) {
          gradient.setAttribute(attr, value);
        }
      });
      if (!gradient.children.length) {
        const referenceClone = referencedGradient.cloneNode(true);
        while (referenceClone.firstChild) {
          gradient.appendChild(referenceClone.firstChild);
        }
      }
    }
    gradient.removeAttribute(xlinkAttr);
    gradient.removeAttribute(hrefAttr);
    if (gradient === current) {
      inCycle = false;
    }
  }
}
