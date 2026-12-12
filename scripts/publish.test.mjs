import assert from 'node:assert/strict';
import { test } from 'node:test';
import { npmDistTag } from './publish.mjs';

test('uses beta for GitHub prereleases and latest for regular stable releases', () => {
  assert.equal(npmDistTag(true, ['7.5.0']), 'beta');
  assert.equal(npmDistTag(false, ['7.5.0', '7.5.0+build-1']), 'latest');
});

test('keeps prerelease versions on beta even for regular GitHub releases', () => {
  assert.equal(npmDistTag(false, ['7.5.0', '7.5.0-beta.2+build-1']), 'beta');
});
