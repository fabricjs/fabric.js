import {
  applyViewboxTransform,
  type ParsedViewboxTransform,
} from './applyViewboxTransform';
import { svgValidTagNamesRegEx } from './constants';
import { hasInvalidAncestor } from './hasInvalidAncestor';
import { parseUseDirectives } from './parseUseDirectives';
import type { SVGParsingOutput, TSvgReviverCallback } from './typedefs';
import type { LoadImageOptions } from '../util/misc/objectEnlive';
import { ElementsParser, type ViewportClip } from './elements_parser';
import { log, SignalAbortedError } from '../util/internals/console';
import { getTagName } from './getTagName';
import { getCSSRules } from './getCSSRules';
import { getGlobalStylesForElement } from './getGlobalStylesForElement';
import { parseStyleAttribute } from './parseStyleAttribute';
import { parseAttributes } from './parseAttributes';
import { parseTransformAttribute } from './parseTransformAttribute';

const isValidSvgTag = (el: Element) =>
  svgValidTagNamesRegEx.test(getTagName(el));

export const createEmptyResponse = (): SVGParsingOutput => ({
  objects: [],
  elements: [],
  options: {},
  allElements: [],
});

/**
 * Parses an SVG document, converts it to an array of corresponding fabric.* instances and passes them to a callback
 * @param {HTMLElement} doc SVG document to parse
 * @param {TSvgParsedCallback} callback Invoked when the parsing is done, with null if parsing wasn't possible with the list of svg nodes.
 * @param {TSvgReviverCallback} [reviver] Extra callback for further parsing of SVG elements, called after each fabric object has been created.
 * Takes as input the original svg element and the generated `FabricObject` as arguments. Used to inspect extra properties not parsed by fabric,
 * or extra custom manipulation
 * @param {Object} [options] Object containing options for parsing
 * @param {String} [options.crossOrigin] crossOrigin setting to use for external resources
 * @param {AbortSignal} [options.signal] handle aborting, see https://developer.mozilla.org/en-US/docs/Web/API/AbortController/signal
 * @param {(url: string) => boolean | Promise<boolean>} [options.resourceValidator] validates embedded resource URLs before loading
 * @return {SVGParsingOutput}
 * {@link SVGParsingOutput} also receives `allElements` array as the last argument. This is the full list of svg nodes available in the document.
 * You may want to use it if you are trying to regroup the objects as they were originally grouped in the SVG. ( This was the reason why it was added )
 */
export async function parseSVGDocument(
  doc: Document,
  reviver?: TSvgReviverCallback,
  { crossOrigin, signal, resourceValidator }: LoadImageOptions = {},
): Promise<SVGParsingOutput> {
  if (signal && signal.aborted) {
    log('log', new SignalAbortedError('parseSVGDocument'));
    // this is an unhappy path, we dont care about speed
    return createEmptyResponse();
  }
  // Viewport transforms and clip-path resolution modify the working tree.
  if (doc.documentElement.getElementsByTagNameNS('*', 'svg').length) {
    doc = doc.cloneNode(true) as Document;
  }
  const documentElement = doc.documentElement;
  parseUseDirectives(doc);

  const descendants = Array.from(documentElement.getElementsByTagName('*'));
  const options = {
    ...applyViewboxTransform(documentElement),
    crossOrigin,
    signal,
  };
  const cssRules = getCSSRules(doc);
  const viewports = new Map<Element, ParsedViewboxTransform>([
    [documentElement, options],
  ]);
  const viewportClips = new Map<Element, ViewportClip>();
  // Process parents first, without adding synthetic definitions to the SVG.
  for (const el of descendants) {
    if (el.localName !== 'svg') {
      applyViewboxTransform(el);
      continue;
    }
    const svg = el as SVGSVGElement;
    const { transform, overflow = svg.getAttribute('overflow') } = {
      ...getGlobalStylesForElement(svg, cssRules),
      ...parseStyleAttribute(svg),
    };
    const clipsOverflow = overflow?.trim().toLowerCase() !== 'visible';
    // Missing dimensions can also resolve to zero when the parent size is unknown.
    if (
      clipsOverflow &&
      (parseFloat(svg.getAttribute('width') ?? '') === 0 ||
        parseFloat(svg.getAttribute('height') ?? '') === 0)
    ) {
      svg.setAttribute(
        'style',
        `${svg.getAttribute('style') ?? ''};display:none`,
      );
      continue;
    }
    const parent = svg.parentElement!.closest('svg') ?? documentElement;
    // Capture the viewport plane before adding the content transform.
    const transformMatrix = clipsOverflow
      ? parseAttributes(svg, ['transform'], cssRules).transformMatrix
      : undefined;
    if (transform) {
      // CSS overrides the transform attribute, but not the viewport transform.
      svg.setAttribute(
        'transform',
        `matrix(${parseTransformAttribute(transform)})`,
      );
    }
    const viewport = applyViewboxTransform(svg, viewports.get(parent));
    if (transform) {
      const matrix = parseTransformAttribute(svg.getAttribute('transform')!);
      svg.setAttribute(
        'style',
        `${svg.getAttribute('style') ?? ''};transform:matrix(${matrix})`,
      );
    }
    viewports.set(svg, viewport);
    const { x = 0, y = 0, width, height } = viewport;
    if (width && height && clipsOverflow) {
      viewportClips.set(svg, {
        left: x,
        top: y,
        width,
        height,
        transformMatrix,
      });
    }
  }
  const elements = descendants.filter(
    (el) => isValidSvgTag(el) && !hasInvalidAncestor(el), // http://www.w3.org/TR/SVG/struct.html#DefsElement
  );
  if (!elements.length) {
    return {
      ...createEmptyResponse(),
      options,
      allElements: descendants,
    };
  }
  const localClipPaths: Record<string, Element[]> = {};
  descendants
    .filter((el) => getTagName(el) === 'clipPath')
    .forEach((el) => {
      el.setAttribute('originalTransform', el.getAttribute('transform') || '');
      const id = el.getAttribute('id')!;
      localClipPaths[id] = Array.from(el.getElementsByTagName('*')).filter(
        (el) => isValidSvgTag(el),
      );
    });

  // Precedence of rules:   style > class > attribute
  const elementParser = new ElementsParser(
    elements,
    { ...options, resourceValidator },
    reviver,
    doc,
    localClipPaths,
    cssRules,
    viewportClips,
  );

  const instances = await elementParser.parse();

  return {
    objects: instances,
    elements,
    options,
    allElements: descendants,
  };
}
