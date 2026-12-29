const patternAttributes = [
  'x',
  'y',
  'width',
  'height',
  'patternUnits',
  'patternContentUnits',
  'patternTransform',
  'viewBox',
  'preserveAspectRatio',
];

export function getPatternDefs(doc: Document) {
  const defs: Record<string, Element> = Object.create(null);
  for (const pattern of doc.getElementsByTagNameNS('*', 'pattern')) {
    const id = pattern.getAttribute('id');
    if (id) {
      defs[id] ??= pattern;
    }
  }
  return defs;
}

/** Resolve only the requested template, leaving shared definitions untouched. */
export function resolvePatternTemplate(
  pattern: Element,
  defs: Record<string, Element>,
) {
  const chain = new Set<Element>();
  let current: Element | undefined = pattern;
  while (current && !chain.has(current)) {
    chain.add(current);
    const href: string | null =
      current.getAttribute('href') || current.getAttribute('xlink:href');
    current = href?.startsWith('#') ? defs[href.slice(1)] : undefined;
  }

  const result = pattern.cloneNode(false) as Element;
  for (const template of chain) {
    for (const attr of patternAttributes) {
      if (!result.hasAttribute(attr) && template.hasAttribute(attr)) {
        result.setAttribute(attr, template.getAttribute(attr)!);
      }
    }
    if (!result.children.length && template.children.length) {
      for (const child of template.children) {
        result.appendChild(child.cloneNode(true));
      }
    }
    // As for gradients, do not inherit across links within a cycle.
    if (template === current) {
      break;
    }
  }
  return result;
}
