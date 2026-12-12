import assert from 'node:assert/strict';
import { test } from 'node:test';
import { npmDistTag } from './publish.mjs';

test('uses the package version to select the npm dist-tag', () => {
  assert.equal(npmDistTag('7.5.0-beta.2'), 'beta');
  assert.equal(npmDistTag('7.5.0-beta.2+build-1'), 'beta');
  assert.equal(npmDistTag('7.5.0'), 'latest');
  assert.equal(npmDistTag('7.5.0+build-1'), 'latest');
});
