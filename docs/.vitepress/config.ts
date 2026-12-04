import {fileURLToPath} from 'node:url';
import {defineConfig} from 'vitepress';

const source = (path: string) => fileURLToPath(new URL(`../../src/${path}`, import.meta.url));

const samples = [
  ['Basic', 'basic'],
  ['Choosing bins', 'bins'],
  ['Statistics', 'statistics'],
  ['Cumulative', 'cumulative'],
  ['Styling', 'styling'],
  ['Horizontal', 'horizontal'],
  ['Ticks', 'ticks'],
  ['Tooltips and interaction', 'interaction'],
  ['Several datasets', 'datasets'],
  ['Shared bins', 'groups'],
  ['Values from another dataset', 'source'],
  ['Weights', 'weights'],
  ['Pre-binned data', 'prebinned'],
  ['With a line', 'mixed'],
  ['Density curves', 'density'],
  ['Selecting bins', 'selection'],
  ['Number formats', 'locale']
] as const;

const recipes = [
  ['Mean and median lines', 'mean-median'],
  ['Other plugins', 'plugins'],
  ['React and Vue', 'frameworks'],
  ['Server-side rendering', 'server-side']
] as const;

export default defineConfig({
  title: 'chartjs-chart-histogram',
  description:
    'Histogram chart type for Chart.js: binning with numpy-compatible rules, bars on the true bin edges.',
  base: '/chartjs-chart-histogram/',
  lang: 'en-US',
  cleanUrls: true,
  lastUpdated: true,
  // Developer notes stay in the repository.
  srcExclude: ['dev/**', 'README.md'],
  head: [['link', {rel: 'icon', href: '/chartjs-chart-histogram/favicon.svg'}]],
  themeConfig: {
    logo: '/favicon.svg',
    nav: [
      {text: 'Guide', link: '/guide/', activeMatch: '/guide/'},
      {text: 'Samples', link: '/samples/basic', activeMatch: '/samples/'},
      {text: 'Recipes', link: '/recipes/mean-median', activeMatch: '/recipes/'},
      {text: 'API', link: '/api/', activeMatch: '/api/'},
      {
        text: 'Links',
        items: [
          {text: 'npm', link: 'https://www.npmjs.com/package/chartjs-chart-histogram'},
          {
            text: 'Changelog',
            link: 'https://github.com/adrianbrs/chartjs-chart-histogram/releases'
          },
          {text: 'Chart.js', link: 'https://www.chartjs.org/docs/latest/'}
        ]
      }
    ],
    sidebar: {
      '/guide/': [
        {
          text: 'Guide',
          items: [
            {text: 'Getting started', link: '/guide/'},
            {text: 'Options', link: '/guide/options'},
            {text: 'Choosing bins', link: '/guide/bins'},
            {text: 'Data', link: '/guide/data'},
            {text: 'Binning without a chart', link: '/guide/core'},
            {text: 'Warnings', link: '/guide/warnings'},
            {text: 'FAQ', link: '/guide/faq'},
            {text: 'Differences from numpy and others', link: '/guide/differences'},
            {text: 'Migrating to 2.0', link: '/guide/migration'}
          ]
        }
      ],
      '/samples/': [
        {text: 'Samples', items: samples.map(([text, page]) => ({text, link: `/samples/${page}`}))}
      ],
      '/recipes/': [
        {text: 'Recipes', items: recipes.map(([text, page]) => ({text, link: `/recipes/${page}`}))}
      ],
      '/api/': [{text: 'API', items: [{text: 'Reference', link: '/api/'}]}]
    },
    socialLinks: [{icon: 'github', link: 'https://github.com/adrianbrs/chartjs-chart-histogram'}],
    search: {provider: 'local'},
    editLink: {
      pattern: 'https://github.com/adrianbrs/chartjs-chart-histogram/edit/main/docs/:path',
      text: 'Edit this page on GitHub'
    },
    footer: {
      message: 'Released under the MIT License.',
      copyright: 'Copyright © Adrian Cerbaro'
    },
    outline: {level: [2, 3]}
  },
  vite: {
    resolve: {
      // The examples import the package by name, as user code does; the docs build
      // runs them against the workspace source.
      alias: [
        {find: /^chartjs-chart-histogram\/core$/, replacement: source('core/index.ts')},
        {find: /^chartjs-chart-histogram$/, replacement: source('index.ts')}
      ]
    }
  }
});
