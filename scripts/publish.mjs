import cp from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { wd } from './dirname.mjs';
import { releaseTagNames } from './release-tags.mjs';
import { publishablePackages } from './workspace-packages.mjs';

export function validateRelease(
  tagName,
  isPrerelease,
  packages = publishablePackages,
) {
  if (isPrerelease !== 'true' && isPrerelease !== 'false') {
    throw new Error('Prerelease must be true or false.');
  }
  const manifests = packages.map(({ dir, importName }) => {
    const pkg = JSON.parse(
      fs.readFileSync(path.join(dir, 'package.json'), 'utf8'),
    );
    if (pkg.name !== importName || pkg.private) {
      throw new Error(`Expected a public ${importName} package in ${dir}.`);
    }
    return pkg;
  });
  const version = manifests[0].version;
  const tags = releaseTagNames(version);
  if (!tags.includes(tagName)) {
    throw new Error(`Release tag must be one of ${tags.join(', ')}.`);
  }
  for (const pkg of manifests) {
    if (pkg.version !== version) {
      throw new Error(`${pkg.name} is ${pkg.version}; expected ${version}.`);
    }
  }
  if (version.split('+')[0].includes('-') !== (isPrerelease === 'true')) {
    throw new Error(`Prerelease flag does not match version ${version}.`);
  }
  return isPrerelease === 'true' ? 'beta' : 'latest';
}

if (import.meta.main) {
  try {
    const [tagName, isPrerelease, mode = '--check', ...extra] =
      process.argv.slice(2);
    if (!['--check', '--dry-run', '--publish'].includes(mode) || extra.length) {
      throw new Error(
        'Usage: node scripts/publish.mjs <tag> <true|false> [--check|--dry-run|--publish]',
      );
    }
    const releaseDir = path.resolve(process.env.FABRIC_RELEASE_DIR ?? wd);
    const packages = publishablePackages.map(({ dir, importName }) => ({
      dir: path.resolve(releaseDir, path.relative(wd, dir)),
      importName,
    }));
    const npmTag = validateRelease(tagName, isPrerelease, packages);
    console.log(
      `Validated ${packages.length} packages for ${tagName} (${npmTag}).`,
    );
    if (mode !== '--check') {
      const args = [
        ...packages.flatMap(({ importName }) => ['--filter', importName]),
        '-r',
        'publish',
        '--tag',
        npmTag,
        '--access',
        'public',
        '--no-git-checks',
        ...(mode === '--dry-run' ? ['--dry-run'] : []),
      ];
      const result = cp.spawnSync('pnpm', args, {
        cwd: releaseDir,
        stdio: 'inherit',
      });
      if (result.error) {
        throw result.error;
      }
      process.exitCode = result.status ?? 1;
    }
  } catch (error) {
    console.error(error.message);
    process.exitCode = 1;
  }
}
