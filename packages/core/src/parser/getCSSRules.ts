import type { CSSRules } from './typedefs';

/** Collect top-level SVG style rules, skipping at-rules and their contents. */
export function getCSSRules(doc: Document) {
  const rules: CSSRules = {};
  for (const style of doc.getElementsByTagName('style')) {
    const css = (style.textContent || '').replace(/\/\*[\s\S]*?\*\//g, '');
    let selectors = '';
    let properties: Record<string, string> = {};
    let quote = '';
    let parentheses = 0;
    let depth = 0;
    let start = 0;

    for (let i = 0; i < css.length; i++) {
      const char = css[i];
      if (char === '\\') {
        i++;
      } else if (quote) {
        if (char === quote || /[\n\r\f]/.test(char)) quote = '';
      } else if (char === '"' || char === "'") {
        quote = char;
      } else if (char === '(') {
        parentheses++;
      } else if (parentheses) {
        if (char === ')') parentheses--;
      } else if (char === '{') {
        if (!depth) selectors = css.slice(start, i).trim();
        depth++;
        start = i + 1;
      } else if (char === ';' || char === '}') {
        if (depth === 1 && !selectors.startsWith('@')) {
          const part = css.slice(start, i).trim();
          // Capture everything after the first colon, including any URL scheme.
          const [name, value] = part.split(/:\s*(.*)/s);
          if (name && value) properties[name.trim()] = value;
          if (char === '}') {
            for (const selector of selectors.split(',')) {
              const key = selector.replace(/^svg/i, '').trim();
              if (key) rules[key] = { ...rules[key], ...properties };
            }
            properties = {};
          }
        }
        if (char === '}' && depth) depth--;
        start = i + 1;
      }
    }
  }
  return rules;
}
