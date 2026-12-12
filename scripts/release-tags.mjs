export function releaseTagNames(version) {
  const compact = version.replace(/^(\d+)\.(\d+)\.(\d+)/, '$1$2$3');
  return [`v${version}`, version, `v${compact}`];
}
