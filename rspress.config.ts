import * as path from 'node:path';
import { defineConfig } from '@rspress/core';

const PKG_NAME = '@jswork/fullscreen';
const BASE = process.env.DOC_BASE || '/';
// 配置文件在仓库根，文档源（mdx / 静态资源 / PWA 组件）仍在 __sites__/
const SITE_ROOT = path.join(__dirname, '__sites__');

export default defineConfig({
  root: SITE_ROOT,
  title: 'fullscreen',
  description: 'Fullscreen API.',
  lang: 'zh',
  base: BASE,
  // __sites__/README.md 是维护说明，不作为站点页面发布
  route: {
    exclude: ['README.md']
  },
  head: [
    ['link', { rel: 'manifest', href: `${BASE}manifest.webmanifest` }],
    ['link', { rel: 'icon', type: 'image/png', href: `${BASE}icon-192.png` }],
    ['link', { rel: 'apple-touch-icon', href: `${BASE}icon-192.png` }],
    ['meta', { name: 'theme-color', content: '#0b1020' }],
    ['meta', { name: 'mobile-web-app-capable', content: 'yes' }],
    ['meta', { name: 'apple-mobile-web-app-capable', content: 'yes' }],
    ['meta', { name: 'apple-mobile-web-app-status-bar-style', content: 'black-translucent' }],
    ['meta', { name: 'apple-mobile-web-app-title', content: 'fullscreen' }],
  ],
  globalUIComponents: [path.join(SITE_ROOT, '_pwa-update.tsx')],
  builderConfig: {
    source: {
      define: {
        __DOC_BASE__: JSON.stringify(BASE),
      },
    },
    resolve: {
      alias: {
        [PKG_NAME]: path.join(__dirname, 'src'),
      },
    },
  },
  themeConfig: {
    socialLinks: [
      {
        icon: 'github',
        mode: 'link',
        content: 'https://github.com/afeiship/fullscreen',
      },
    ],
  },
});
