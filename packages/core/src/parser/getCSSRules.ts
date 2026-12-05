import type { CSSRules } from './typedefs';

/**
 * Splits a stylesheet in its top level rules, returned in the form `selector { style code`
 * Statements that have no block, like `@import` or `@charset`, are dropped.
 * Braces and semicolons inside strings and parentheses, like in `url(...)`, do not count.
 */
const splitRules = (css: string): string[] => {
  const rules: string[] = [];
  let start = 0;
  let depth = 0;
  let closing = '';
  for (let i = 0; i < css.length; i++) {
    const char = css[i];
    if (char === '\\') {
      i++;
    } else if (closing) {
      if (char === closing) {
        closing = '';
      }
    } else if (char === '"' || char === "'") {
      closing = char;
    } else if (char === '(') {
      closing = ')';
    } else if (char === '{') {
      depth++;
    } else if (char === '}' || (char === ';' && depth === 0)) {
      if (depth > 1) {
        depth--;
        continue;
      }
      if (depth === 1) {
        rules.push(css.slice(start, i));
      }
      depth = 0;
      start = i + 1;
    }
  }
  return rules;
};

/**
 * Returns CSS rules for a given SVG document
 * @param {HTMLElement} doc SVG document to parse
 * @return {Object} CSS rules of this document
 */
export function getCSSRules(doc: Document) {
  const styles = doc.getElementsByTagName('style');
  const allRules: CSSRules = {};

  // very crude parsing of style contents
  for (let i = 0; i < styles.length; i++) {
    const styleContents = (styles[i].textContent || '').replace(
      // remove comments
      /\/\*[\s\S]*?\*\//g,
      '',
    );

    if (styleContents.trim() === '') {
      continue;
    }
    splitRules(styleContents)
      // at-rules like @font-face, @media, @supports, @scope, etc. are ignored
      .filter((rule) => !rule.trim().startsWith('@'))
      // at this point we have hopefully an array of rules `body { style code... `
      .forEach((rule) => {
        const match = rule.split('{');
        const ruleObj: Record<string, string> = {};
        const declaration = match[1].trim();
        const propertyValuePairs = declaration
          .split(';')
          .filter(function (pair) {
            return pair.trim();
          });

        for (let j = 0; j < propertyValuePairs.length; j++) {
          const [property, value] = propertyValuePairs[j].split(':');
          // skip invalid declarations
          if (value !== undefined) {
            ruleObj[property.trim()] = value.trim();
          }
        }
        rule = match[0].trim();
        rule.split(',').forEach((_rule) => {
          _rule = _rule.replace(/^svg/i, '').trim();
          if (_rule === '') {
            return;
          }
          allRules[_rule] = {
            ...(allRules[_rule] || {}),
            ...ruleObj,
          };
        });
      });
  }
  return allRules;
}
