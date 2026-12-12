import assert from 'node:assert/strict';
import cp from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { test } from 'node:test';
import {
  bumpAndBuild,
  createVersionBumpPlan,
  releaseTagNames,
  validateVersion,
} from './versionbump.mjs';

function fixtureDirectory(t) {
  const tmp = fs.mkdtempSync(
    path.join(os.tmpdir(), 'fabric-versionbump-test-'),
  );
  t.after(() => fs.rmSync(tmp, { recursive: true, force: true }));
  return tmp;
}

function fixtures(t, versions) {
  const tmp = fixtureDirectory(t);
  return versions.map((version, index) => {
    const dir = path.join(tmp, String(index));
    const importName = index === 0 ? 'fabric' : `@fabricjs/package-${index}`;
    fs.mkdirSync(dir);
    fs.writeFileSync(
      path.join(dir, 'package.json'),
      JSON.stringify({ name: importName, version }),
    );
    return { dir, importName };
  });
}

test('accepts stable and prerelease SemVer values', () => {
  assert.equal(validateVersion('7.5.0'), '7.5.0');
  assert.equal(validateVersion('7.5.0-beta.2'), '7.5.0-beta.2');
  assert.throws(() => validateVersion('v7.5.0'), /valid SemVer/);
  assert.throws(() => validateVersion('7.5'), /valid SemVer/);
  assert.throws(() => validateVersion('7.5.0-beta.01'), /valid SemVer/);
});

test('creates a bump plan for aligned packages', (t) => {
  assert.deepEqual(
    createVersionBumpPlan(
      '7.5.0-beta.2',
      fixtures(t, ['7.5.0-beta.1', '7.5.0-beta.1']),
    ),
    [
      { importName: 'fabric', from: '7.5.0-beta.1', to: '7.5.0-beta.2' },
      {
        importName: '@fabricjs/package-1',
        from: '7.5.0-beta.1',
        to: '7.5.0-beta.2',
      },
    ],
  );
});

test('rejects unaligned or unchanged package versions', (t) => {
  assert.throws(
    () =>
      createVersionBumpPlan('7.5.0', fixtures(t, ['7.5.0-beta.1', '7.4.0'])),
    /not aligned/,
  );
  assert.throws(
    () => createVersionBumpPlan('7.5.0-beta.1', fixtures(t, ['7.5.0-beta.1'])),
    /already at version/,
  );
});

test('supports both accepted release tag forms', () => {
  assert.deepEqual(releaseTagNames('7.5.0-beta.2'), [
    'v7.5.0-beta.2',
    '7.5.0-beta.2',
  ]);
});

test('prepares the changelog after a successful bump and before building', (t) => {
  const changelogPath = path.join(fixtureDirectory(t), 'CHANGELOG.md');
  const original = '## [next]\r\n\r\n- Pending fix\r\n\r\n## [7.4.0]\r\n';
  const updated =
    '## [next]\r\n\r\n## [7.5.0-beta.2]\r\n\r\n- Pending fix\r\n\r\n## [7.4.0]\r\n';
  fs.writeFileSync(changelogPath, original);

  let bumpStatus = 3;
  const spawn = t.mock.method(cp, 'spawnSync', (command) => {
    if (command === 'npm') {
      assert.equal(fs.readFileSync(changelogPath, 'utf8'), updated);
      return { status: 2 };
    }
    return { status: bumpStatus };
  });

  assert.equal(bumpAndBuild('7.5.0-beta.2', changelogPath), 3);
  assert.equal(spawn.mock.calls.length, 1);
  assert.equal(fs.readFileSync(changelogPath, 'utf8'), original);

  bumpStatus = 0;
  spawn.mock.resetCalls();
  assert.equal(bumpAndBuild('7.5.0-beta.2', changelogPath), 2);
  assert.equal(spawn.mock.calls[0].arguments[0], 'pnpm');
  assert.deepEqual(spawn.mock.calls[1].arguments.slice(0, 2), [
    'npm',
    ['run', 'build'],
  ]);

  assert.equal(bumpAndBuild('7.5.0-beta.2', changelogPath), 2);
  assert.equal(fs.readFileSync(changelogPath, 'utf8'), updated);
});
