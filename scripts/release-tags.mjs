export function releaseTagNames(version) {
  const compact = version.replace(/^(\d+)\.(\d+)\.(\d+)/, '$1$2$3');
  const compactPrerelease = compact.replace(
    /^(\d+)-([^+]+)/,
    (_, core, prerelease) => `${core}-${prerelease.replaceAll('.', '')}`,
  );
  return [
    ...new Set([
      `v${version}`,
      version,
      `v${compact}`,
      `v${compactPrerelease}`,
      `v${compactPrerelease.replace(/^(\d+)-/, '$1')}`,
    ]),
  ];
}
