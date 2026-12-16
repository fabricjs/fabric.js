import cp from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { wd } from './dirname.mjs';
import { publishablePackages } from './workspace-packages.mjs';

export function npmDistTag(isPrerelease, versions) {
  const hasPrereleaseVersion = versions.some((version) =>
    version.split('+')[0].includes('-'),
  );
  return isPrerelease || hasPrereleaseVersion ? 'beta' : 'latest';
}

if (import.meta.main) {
  try {
    const [mode, ...extra] = process.argv.slice(2);
    if (!['--dry-run', '--publish'].includes(mode) || extra.length) {
      throw new Error('Usage: node scripts/publish.mjs --dry-run|--publish');
    }
    const versions = publishablePackages.map(
      ({ dir }) =>
        JSON.parse(fs.readFileSync(path.join(dir, 'package.json'), 'utf8'))
          .version,
    );
    const npmTag = npmDistTag(process.env.IS_PRERELEASE === 'true', versions);
    console.log(`Checking for unpublished packages (npm dist-tag: ${npmTag}).`);
    const args = [
      ...publishablePackages.flatMap(({ importName }) => [
        '--filter',
        importName,
      ]),
      '-r',
      'publish',
      '--tag',
      npmTag,
      '--access',
      'public',
      '--no-git-checks',
      ...(mode === '--dry-run' ? ['--dry-run'] : []),
    ];
    const result = cp.spawnSync('pnpm', args, { cwd: wd, stdio: 'inherit' });
    if (result.error) {
      throw result.error;
    }
    process.exitCode = result.status ?? 1;
  } catch (error) {
    console.error(error.message);
    process.exitCode = 1;
  }
}
