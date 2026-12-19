import { Page } from '@playwright/test';
import { existsSync, readFileSync } from 'fs';
import path from 'path';

const packageRoot = process.cwd();
const repoRoot = path.resolve(packageRoot, '..', '..');

export async function setupApp(page: Page, file: string, html?: string) {
  await page.addInitScript(() => {
    globalThis.getAssetName = (name: string) => `/test/visual/assets/${name}`;
    globalThis.getFixtureName = (name: string) => `/test/fixtures/${name}`;
    globalThis.getAsset = async function (name: string) {
      const finalName = globalThis.getAssetName(name);
      const res = await fetch(finalName);
      return res.text();
    };
  });

  await page.goto('/packages/e2e/site/index.html');

  // add test script
  const testDir = path.relative(
    path.resolve(packageRoot, 'tests'),
    path.resolve(file, '..'),
  );
  const pathToHTML = path.resolve(packageRoot, 'tests', testDir, 'index.html');
  const customHTML =
    html ??
    (existsSync(pathToHTML) ? readFileSync(pathToHTML, 'utf8') : undefined);
  if (customHTML !== undefined) {
    await page.evaluate((markup) => {
      const doc = new DOMParser().parseFromString(markup, 'text/html');
      const styles = doc.head.querySelectorAll('style');
      if (styles.length) {
        document.head.append(...styles);
      }
      if (doc.body.innerHTML.trim()) {
        document.body.innerHTML = doc.body.innerHTML;
      }
    }, customHTML);
  }
  const pathToApp = path.resolve(packageRoot, 'tests', testDir, 'index.ts');
  if (existsSync(pathToApp)) {
    const scriptUrl = `/${path
      .relative(repoRoot, pathToApp)
      .replaceAll('\\', '/')}`;
    // addScriptTag with url resolves after the module is loaded and executed
    await page.addScriptTag({ type: 'module', url: scriptUrl });
    await page.evaluate(() => window.__setupFabricHook());
  }
}
