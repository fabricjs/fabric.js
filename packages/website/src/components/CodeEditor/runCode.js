import * as fabric from '@fabricjs/browser';
import * as guidelines from '@fabricjs/aligning-guidelines';
import * as croppingControls from '@fabricjs/cropping-controls';
import * as dataUpdaters from '@fabricjs/data-updaters';
import * as gradientControls from '@fabricjs/gradient-controls';

export const createScope = (canvasEl) => ({
  fabric,
  extensions: {
    ...guidelines,
    ...croppingControls,
    ...dataUpdaters,
    ...gradientControls,
  },
  canvasEl,
});

export const runCode = (code, scope) => {
  // Explicit parameters keep snippet names stable when the bundle is minified.
  const run = new Function(
    ...Object.keys(scope),
    `"use strict";\n${code}\nreturn canvas;`,
  );
  return run(...Object.values(scope));
};
