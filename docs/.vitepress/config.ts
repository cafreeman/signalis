import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { defineConfig, type DefaultTheme } from 'vitepress';
import { redirectPage, redirects } from './redirects.js';
import llmsPlugin, { copyOrDownloadAsMarkdownButtons } from 'vitepress-plugin-llms';

// The API reference is generated from the source's doc comments by TypeDoc (`pnpm docs:api`), and
// it also writes the sidebar for it. Reading it here keeps the sidebar in step with the code.
type SidebarItem = DefaultTheme.SidebarItem;

function apiSidebar(): SidebarItem[] {
  const file = fileURLToPath(new URL('../api/typedoc-sidebar.json', import.meta.url));
  let modules: SidebarItem[];
  try {
    modules = JSON.parse(readFileSync(file, 'utf8')) as SidebarItem[];
  } catch {
    throw new Error('docs/api is missing. Generate it first with `pnpm docs:api`.');
  }

  // TypeDoc links straight to its `.md` files; the site uses clean URLs
  const clean = (items: SidebarItem[]): SidebarItem[] =>
    items.map((item) => ({
      ...item,
      ...(item.link ? { link: item.link.replace(/\.md$/, '') } : {}),
      ...(item.items ? { items: clean(item.items) } : {}),
    }));

  return [
    { text: 'Overview', link: '/api/' },
    ...clean(modules).map((module) => ({
      ...module,
      text: module.text === 'core' ? '@signalis/core' : '@signalis/react',
      collapsed: false,
    })),
  ];
}

// https://vitepress.dev/reference/site-config
export default defineConfig({
  title: 'Signalis',
  description:
    'Small, fast, composable reactivity for JavaScript, with first-class React bindings.',
  base: '/signalis/',
  cleanUrls: true,
  lastUpdated: true,

  head: [
    ['link', { rel: 'icon', type: 'image/svg+xml', href: '/signalis/logo.svg' }],
    ['meta', { name: 'theme-color', content: '#0f766e' }],
  ],

  themeConfig: {
    logo: '/logo.svg',

    nav: [
      { text: 'Guide', link: '/guide/', activeMatch: '/guide/' },
      { text: 'Examples', link: '/examples/', activeMatch: '/examples/' },
      { text: 'API', link: '/api/', activeMatch: '/api/' },
    ],

    sidebar: {
      '/guide/': [
        {
          text: 'Getting started',
          items: [
            { text: 'Introduction', link: '/guide/' },
            { text: 'Installation', link: '/guide/installation' },
            { text: 'Quick start', link: '/guide/quick-start' },
          ],
        },
        {
          text: 'Understanding Signalis',
          items: [
            { text: 'Core concepts', link: '/guide/core-concepts' },
            { text: 'Error handling', link: '/guide/error-handling' },
            { text: 'Using it with React', link: '/guide/react' },
          ],
        },
      ],
      '/examples/': [{ text: 'Examples', items: [{ text: 'Overview', link: '/examples/' }] }],
      '/api/': apiSidebar(),
    },

    socialLinks: [
      { icon: 'github', link: 'https://github.com/cafreeman/signalis' },
      { icon: 'npm', link: 'https://www.npmjs.com/package/@signalis/core' },
    ],

    editLink: {
      pattern: 'https://github.com/cafreeman/signalis/edit/main/docs/:path',
      text: 'Edit this page on GitHub',
    },

    search: { provider: 'local' },

    outline: { level: [2, 3] },

    footer: {
      message: 'Released under the MIT License.',
      copyright: 'Copyright © 2025-present Chris Freeman',
    },
  },

  markdown: {
    config(md) {
      // The plugin is typed against a different copy of markdown-it than VitePress ships
      md.use(copyOrDownloadAsMarkdownButtons as never);
    },
  },

  buildEnd({ outDir, site }) {
    for (const [from, to] of Object.entries(redirects)) {
      const file = join(outDir, `${from}.html`);
      mkdirSync(dirname(file), { recursive: true });
      writeFileSync(file, redirectPage(`${site.base}${to}`));
    }
  },

  sitemap: { hostname: 'https://cafreeman.github.io/signalis/' },

  vite: {
    plugins: [llmsPlugin({}) as never],
    ssr: { noExternal: ['vitepress-plugin-llms'] },
  },
});
