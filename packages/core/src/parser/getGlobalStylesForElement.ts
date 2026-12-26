import { elementMatchesRule } from './elementMatchesRule';
import type { CSSRules } from './typedefs';

type RuleIndex = {
  rules: string[];
  positions: Map<string, number[]>;
};

const ruleIndexes = new WeakMap<CSSRules, RuleIndex>();

/** `rect.a.b` => `.b`, `rect#a` => `#a`, `rect` => `rect` */
const getLastPart = (selector: string) =>
  selector.slice(
    Math.max(selector.lastIndexOf('.'), selector.lastIndexOf('#'), 0),
  );

/**
 * Groups the rules by the last part of their rightmost selector.
 * `selectorMatches` only strips whole parts, so a rule can match an element only
 * if that last part ends the element's node name, its id or one of its classes.
 */
function getRuleIndex(cssRules: CSSRules): RuleIndex {
  const rules: string[] = [];
  for (const rule in cssRules) {
    rules.push(rule);
  }
  const cached = ruleIndexes.get(cssRules);
  // cssRules is a public argument, its selectors can change between calls
  if (
    cached &&
    cached.rules.length === rules.length &&
    cached.rules.every((rule, i) => rule === rules[i])
  ) {
    return cached;
  }
  const positions: RuleIndex['positions'] = new Map();
  rules.forEach((rule, i) => {
    const selector = rule.slice(rule.lastIndexOf(' ') + 1).toLowerCase();
    const part = getLastPart(selector);
    const group = positions.get(part);
    if (group) {
      group.push(i);
    } else {
      positions.set(part, [i]);
    }
  });
  const index = { rules, positions };
  ruleIndexes.set(cssRules, index);
  return index;
}

/**
 * @private
 */

export function getGlobalStylesForElement(
  element: HTMLElement | SVGElement,
  cssRules: CSSRules = {},
) {
  let styles: Record<string, string> = {};
  if (!cssRules) {
    return styles;
  }
  const { rules, positions } = getRuleIndex(cssRules);
  if (!rules.length) {
    return styles;
  }

  // an empty selector, from consecutive spaces, matches every element
  const parts = new Set(['', getLastPart(element.nodeName.toLowerCase())]);
  const id = element.getAttribute('id');
  if (id) {
    parts.add(getLastPart(`#${id.toLowerCase()}`));
  }
  const classNames = element.getAttribute('class');
  if (classNames) {
    for (const className of classNames.toLowerCase().split(' ')) {
      parts.add(getLastPart(`.${className}`));
    }
  }

  // later rules override earlier ones, so restore the original order
  const candidates = [...parts]
    .flatMap((part) => positions.get(part) ?? [])
    .sort((a, b) => a - b);
  for (const position of candidates) {
    const rule = rules[position];
    if (elementMatchesRule(element, rule.split(' '))) {
      styles = {
        ...styles,
        ...cssRules[rule],
      };
    }
  }
  return styles;
}
