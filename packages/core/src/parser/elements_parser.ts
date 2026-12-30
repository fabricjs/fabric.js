import { Gradient } from '../gradient/Gradient';
import { parsePattern } from '../Pattern/parser/parsePattern';
import { Group } from '../shapes/Group';
import { FabricImage } from '../shapes/Image';
import { Rect } from '../shapes/Rect';
import { classRegistry } from '../ClassRegistry';
import {
  invertTransform,
  multiplyTransformMatrices,
  qrDecompose,
} from '../util/misc/matrix';
import { removeTransformMatrixForSvgParsing } from '../util/transform_matrix_removal';
import { sendObjectToPlane } from '../util/misc/planeChange';
import type { FabricObject } from '../shapes/Object/FabricObject';
import type { FabricObject as BaseFabricObject } from '../shapes/Object/Object';
import type { TBBox, TMat2D } from '../typedefs';
import { Point } from '../Point';
import { CENTER, FILL, LEFT, STROKE, TOP } from '../constants';
import { getGradientDefs } from './getGradientDefs';
import { getPatternDefs, resolvePatternTemplate } from './getPatternDefs';
import { getSvgElements, hasInvalidAncestor } from './hasInvalidAncestor';
import type { LoadImageOptions } from '../util';
import type { CSSRules, TSvgReviverCallback } from './typedefs';
import type { ParsedViewboxTransform } from './applyViewboxTransform';
import type { SVGOptions } from '../gradient';
import { getTagName } from './getTagName';
import { parseTransformAttribute } from './parseTransformAttribute';

const findTag = (el: Element) =>
  classRegistry.getSVGClass(getTagName(el).toLowerCase());

type NotParsedFabricObject = FabricObject & {
  clipPath?: string | FabricObject['clipPath'];
  clipRule?: CanvasFillRule;
  fillOpacity?: number;
  strokeOpacity?: number;
};

export type ViewportClip = TBBox & { transformMatrix?: TMat2D };

export class ElementsParser {
  declare elements: Element[];
  declare options: LoadImageOptions & ParsedViewboxTransform;
  declare reviver?: TSvgReviverCallback;
  declare regexUrl: RegExp;
  declare doc: Document;
  declare clipPaths: Record<string, Element[]>;
  declare gradientDefs: Record<string, SVGGradientElement>;
  declare patternDefs: Record<string, Element>;
  declare cssRules: CSSRules;
  declare viewportClips: Map<Element, ViewportClip>;

  constructor(
    elements: Element[],
    options: LoadImageOptions & ParsedViewboxTransform,
    reviver: TSvgReviverCallback | undefined,
    doc: Document,
    clipPaths: Record<string, Element[]>,
    cssRules: CSSRules,
    viewportClips: Map<Element, ViewportClip>,
  ) {
    this.elements = elements;
    this.options = options;
    this.reviver = reviver;
    this.regexUrl = /^url\(['"]?#([^'"]+)['"]?\)/g;
    this.doc = doc;
    this.clipPaths = clipPaths;
    this.gradientDefs = getGradientDefs(doc);
    this.patternDefs = getPatternDefs(doc);
    this.cssRules = cssRules;
    this.viewportClips = viewportClips;
  }

  parse(
    elements = this.elements,
    processedPatterns?: Set<string>,
    options = this.options,
  ): Promise<Array<FabricObject | null>> {
    return Promise.all(
      elements.map((element) =>
        this.createObject(element, processedPatterns, options),
      ),
    );
  }

  async createObject(
    el: Element,
    processedPatterns?: Set<string>,
    options = this.options,
  ): Promise<FabricObject | null> {
    const klass = findTag(el);
    if (klass) {
      const obj: NotParsedFabricObject | null = await klass.fromElement(
        el,
        options,
        this.cssRules,
      );
      if (!obj) {
        return null;
      }
      for (const property of [FILL, STROKE] as const) {
        this.resolveGradient(obj, el, property, options);
        const paint = obj[property];
        if (typeof paint === 'string' && paint.startsWith('url(')) {
          await this.resolvePattern(obj, property, options, processedPatterns);
        }
      }
      if (obj instanceof FabricImage && obj._originalElement) {
        removeTransformMatrixForSvgParsing(
          obj,
          obj.parsePreserveAspectRatioAttribute(),
        );
      } else {
        removeTransformMatrixForSvgParsing(obj);
      }
      await this.resolveClipPath(obj, el);
      if (this.viewportClips.size) {
        this.applyViewportClips(obj, el);
      }
      if (!processedPatterns) {
        this.reviver && this.reviver(el, obj);
      }
      return obj;
    }
    return null;
  }

  private applyViewportClips(obj: BaseFabricObject, el: Element) {
    // Chaining relative clips intersects them and keeps them attached when grouped.
    let target = obj;
    let plane = obj.calcTransformMatrix();
    for (let parent = el.parentElement; parent; parent = parent.parentElement) {
      const viewport = this.viewportClips.get(parent);
      if (!viewport) {
        continue;
      }
      while (target.clipPath) {
        target = target.clipPath;
        plane = multiplyTransformMatrices(plane, target.calcOwnMatrix());
      }
      const { transformMatrix, ...bounds } = viewport;
      const clip = new Rect({
        ...bounds,
        originX: LEFT,
        originY: TOP,
        strokeWidth: 0,
      });
      sendObjectToPlane(clip, transformMatrix, plane);
      target.clipPath = clip;
    }
  }

  extractPropertyDefinition<T>(
    obj: NotParsedFabricObject,
    property: 'fill' | 'stroke' | 'clipPath',
    storage: Record<string, T>,
  ): { def: T; id: string } | undefined {
    const value = obj[property];
    if (typeof value !== 'string') {
      return undefined;
    }
    const regex = this.regexUrl;
    if (!regex.test(value)) {
      return undefined;
    }
    // verify: can we remove the 'g' flag? and remove lastIndex changes?
    regex.lastIndex = 0;
    // we passed the regex test, so we know is not null;
    const id = regex.exec(value)![1];
    regex.lastIndex = 0;
    // @todo fix this
    return Object.hasOwn(storage, id) ? { def: storage[id], id } : undefined;
  }

  resolveGradient(
    obj: NotParsedFabricObject,
    el: Element,
    property: 'fill' | 'stroke',
    options: ParsedViewboxTransform,
  ) {
    const gradientDefinition = this.extractPropertyDefinition(
      obj,
      property,
      this.gradientDefs,
    );
    if (gradientDefinition) {
      const opacityAttr = el.getAttribute(property + '-opacity');
      const gradient = Gradient.fromElement(gradientDefinition.def, obj, {
        ...options,
        opacity: opacityAttr,
      } as SVGOptions);
      obj.set(property, gradient);
    }
  }

  async resolvePattern(
    obj: NotParsedFabricObject,
    property: 'fill' | 'stroke',
    options: LoadImageOptions & ParsedViewboxTransform,
    processedPatterns?: Set<string>,
  ) {
    const definition = this.extractPropertyDefinition(
      obj,
      property,
      this.patternDefs,
    );
    if (!definition) {
      return;
    }
    const { id, def } = definition;
    if (processedPatterns?.has(id)) {
      obj.set(property, null);
      return;
    }
    const ancestors = new Set(processedPatterns).add(id);
    const pattern = await parsePattern(
      resolvePatternTemplate(def, this.patternDefs),
      obj,
      options,
      obj[`${property}Opacity`] ?? 1,
      (root, viewport) =>
        this.parse(
          getSvgElements(root).filter(
            (child) => !hasInvalidAncestor(child, root),
          ),
          ancestors,
          { ...options, ...viewport },
        ),
    );
    obj.set(property, pattern);
  }

  // TODO: resolveClipPath could be run once per clippath with minor work per object.
  // is a refactor that i m not sure is worth on this code
  async resolveClipPath(
    obj: NotParsedFabricObject,
    usingElement: Element,
    exactOwner?: Element,
    processedClipPaths: Set<string> = new Set(),
  ) {
    // clipPath already resolved to a FabricObject — nothing to do
    if (typeof obj.clipPath !== 'string') {
      return;
    }
    const clipPathDefinition = this.extractPropertyDefinition(
      obj,
      'clipPath',
      this.clipPaths,
    );
    if (clipPathDefinition && !processedClipPaths.has(clipPathDefinition.id)) {
      let clipPathElements = clipPathDefinition.def;
      if (!clipPathElements.length) {
        delete obj.clipPath;
        return;
      }
      const objTransformInv = invertTransform(obj.calcTransformMatrix());
      let clipPathTag: Element = clipPathElements[0].parentElement!;
      // A detached pattern tile must not reparent a shared clip definition.
      if (!usingElement.isConnected) {
        clipPathTag = clipPathTag.cloneNode(true) as Element;
        clipPathElements = getSvgElements(clipPathTag);
      }
      let clipPathOwner = usingElement;
      while (
        !exactOwner &&
        clipPathOwner.parentElement &&
        clipPathOwner.getAttribute('clip-path') !== obj.clipPath
      ) {
        clipPathOwner = clipPathOwner.parentElement;
      }
      // move the clipPath tag as sibling to the real element that is using it
      clipPathOwner.parentElement!.appendChild(clipPathTag);

      // this multiplication order could be opposite.
      // but i don't have an svg to test it
      // at the first SVG that has a transform on both places and is misplaced
      // try to invert this multiplication order
      const finalTransform = parseTransformAttribute(
        `${clipPathOwner.getAttribute('transform') || ''} ${
          clipPathTag.getAttribute('originalTransform') || ''
        }`,
      );

      clipPathTag.setAttribute(
        'transform',
        `matrix(${finalTransform.join(',')})`,
      );

      const updatedProcessedClipPaths = new Set(processedClipPaths);
      updatedProcessedClipPaths.add(clipPathDefinition.id);

      const clipPathObjects = await Promise.all(
        clipPathElements.map(async (clipPathElement) => {
          const enlivedClippath: NotParsedFabricObject | null = await findTag(
            clipPathElement,
          ).fromElement(clipPathElement, this.options, this.cssRules);
          if (!enlivedClippath) {
            return null;
          }
          removeTransformMatrixForSvgParsing(enlivedClippath);
          enlivedClippath.fillRule = enlivedClippath.clipRule!;
          delete enlivedClippath.clipRule;

          // Resolve clipPath on elements inside the clipPath definition
          // This prevents nested elements from having unresolved clipPath strings
          await this.resolveClipPath(
            enlivedClippath,
            clipPathElement,
            undefined,
            updatedProcessedClipPaths,
          );

          return enlivedClippath;
        }),
      );
      const container = clipPathObjects.filter((object) => object !== null);
      const clipPath =
        container.length === 1 ? container[0] : new Group(container);
      const gTransform = multiplyTransformMatrices(
        objTransformInv,
        clipPath.calcTransformMatrix(),
      );
      // When the same clipPath id is referenced by an outer ancestor too
      // (e.g. <g clip-path="#m"><g clip-path="#m" transform="..."></g></g>),
      // it must be applied as a chained clipPath on the materialized group so
      // the two coord contexts both contribute to the final clip region.
      let outerClipPathOwner: Element | null = clipPathOwner.parentElement;
      while (
        outerClipPathOwner &&
        outerClipPathOwner.getAttribute('clip-path') !== obj.clipPath
      ) {
        outerClipPathOwner = outerClipPathOwner.parentElement;
      }
      if (outerClipPathOwner && !clipPath.clipPath) {
        clipPath.clipPath = obj.clipPath;
      }
      if (clipPath.clipPath) {
        await this.resolveClipPath(
          clipPath,
          outerClipPathOwner ?? clipPathOwner,
          outerClipPathOwner ??
            (clipPathTag.getAttribute('clip-path') ? clipPathOwner : undefined),
          outerClipPathOwner ? processedClipPaths : updatedProcessedClipPaths,
        );
      }
      const { scaleX, scaleY, angle, skewX, translateX, translateY } =
        qrDecompose(gTransform);
      clipPath.set({
        flipX: false,
        flipY: false,
      });
      clipPath.set({
        scaleX,
        scaleY,
        angle,
        skewX,
        skewY: 0,
      });
      clipPath.setPositionByOrigin(
        new Point(translateX, translateY),
        CENTER,
        CENTER,
      );
      obj.clipPath = clipPath;
    } else {
      // if clip-path does not resolve to any element, delete the property.
      delete obj.clipPath;
      return;
    }
  }
}
