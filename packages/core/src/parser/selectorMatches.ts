function stripSelectorPart(selector: string, part: string) {
  let start = selector.indexOf(part);
  while (start !== -1) {
    const end = start + part.length;
    const next = selector.charAt(end);
    if (!next || next === '.' || next === '#') {
      return selector.slice(0, start) + selector.slice(end);
    }
    start = selector.indexOf(part, start + 1);
  }
  return selector;
}

export function selectorMatches(
  element: HTMLElement | SVGElement,
  selector: string,
) {
  selector = selector.toLowerCase();
  const nodeName = element.nodeName.toLowerCase();
  if (selector.startsWith(nodeName)) {
    selector = selector.slice(nodeName.length);
  }

  const id = element.getAttribute('id');
  if (id && selector) {
    selector = stripSelectorPart(selector, `#${id.toLowerCase()}`);
  }
  const classNames = element.getAttribute('class');
  if (classNames && selector) {
    const classes = classNames.toLowerCase().split(' ');
    for (let i = classes.length - 1; i >= 0 && selector; i--) {
      selector = stripSelectorPart(selector, `.${classes[i]}`);
    }
  }
  return selector.length === 0;
}
