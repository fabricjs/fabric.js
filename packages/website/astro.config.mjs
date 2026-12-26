import { defineConfig } from 'astro/config';
import react from '@astrojs/react';
import starlight from '@astrojs/starlight';
import starlightTypeDoc from 'starlight-typedoc';

import sitemap from '@astrojs/sitemap';

// https://astro.build/config
export default defineConfig({
  site: 'https://fabricjs.com',
  redirects: {
    '/kitchensink': 'https://fabric5.fabricjs.com/kitchensink',
    '/fabric-object-caching': '/docs/fabric-object-caching',
    '/docs/old-docs/fabric-object-caching': '/docs/fabric-object-caching',
  },
  integrations: [
    starlight({
      favicon: '/favicon.ico',
      title: 'Docs and Guides',
      disable404Route: true,
      logo: {
        src: './src/assets/logo.svg',
      },
      components: {
        Header: './src/components/Header/HeaderWithSearch.astro',
        PageTitle: './src/components/PageTitleDocs/PageTitle.astro',
      },
      sidebar: [
        {
          label: 'Docs',
          collapsed: true,
          items: [{ autogenerate: { directory: 'docs' } }],
        },
        {
          label: 'Api',
          collapsed: true,
          items: [{ autogenerate: { directory: 'api' } }],
        },
        {
          label: 'Fabric.js v5',
          link: 'https://fabric5.fabricjs.com/docs',
        },
      ],
      customCss: [
        // Relative path to your custom CSS file
        './src/layouts/colorvars.css',
      ],
      plugins: [
        starlightTypeDoc({
          entryPoints: ['../browser/src/index.ts'],
          tsconfig: './typedoc.config.json',
          typeDoc: {
            // Preserve /api/fabric/namespaces/ URLs with the scoped entry point.
            name: 'fabric',
            plugin: ['typedoc-plugin-no-inherit'],
            readme: 'none',
            gitRemote: 'https://github.com/fabricjs/fabric.js/blob',
            entryFileName: 'index.md',
            includeVersion: true,
            sourceLinkExternal: true,
            sourceLinkTemplate:
              'https://github.com/fabricjs/fabric.js/blob/{gitRevision}/{path}#L{line}',
          },
        }),
      ],
    }),
    react(),
    sitemap(),
  ],
});
