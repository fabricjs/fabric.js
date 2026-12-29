import assert from 'node:assert/strict';
import test from 'node:test';
import { createScope, runCode } from './runCode.js';

test('snippets use the editor’s canvas and scoped packages without window', () => {
  const code = `
    const canvas = canvasEl;
    canvas.rect = new fabric.Rect({ width: canvas.width });
    canvas.rect.controls = extensions.createImageCroppingControls();
  `;
  const first = runCode(code, createScope({ width: 100 }));
  const second = runCode(code, createScope({ width: 200 }));

  assert.equal(first.rect.width, 100);
  assert.equal(second.rect.width, 200);
  assert.ok(first.rect.controls.mlc);
});
