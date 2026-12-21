import { svgInvalidAncestors, svgValidTagNamesRegEx } from './constants';
import { getSvgRegex } from './getSvgRegex';
import { getTagName } from './getTagName';

const svgInvalidAncestorsRegEx = getSvgRegex(svgInvalidAncestors);

export const isValidSvgTag = (el: Element) =>
  svgValidTagNamesRegEx.test(getTagName(el));

export const getSvgElements = (root: Element) =>
  Array.from(root.getElementsByTagName('*')).filter(isValidSvgTag);

export function hasInvalidAncestor(element: Element, root?: Element) {
  let _element: Element | null = element;
  while (_element && (_element = _element.parentElement) && _element !== root) {
    if (
      _element &&
      _element.nodeName &&
      svgInvalidAncestorsRegEx.test(getTagName(_element)) &&
      !_element.getAttribute('instantiated_by_use')
    ) {
      return true;
    }
  }
  return false;
}
