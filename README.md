# fullscreen

> Fullscreen API.

[![version][version-image]][version-url]
[![license][license-image]][license-url]
[![download][download-image]][download-url]

## Installation

```shell
pnpm add @jswork/fullscreen
```

## Quick Start

```ts
import fullscreen from '@jswork/fullscreen';

await fullscreen.request();                    // enter fullscreen on document.documentElement
await fullscreen.exit();                       // exit fullscreen
await fullscreen.toggle();                     // toggle current state
await fullscreen.to(true);                     // explicitly enter fullscreen

fullscreen.isEnabled;                          // boolean
fullscreen.isFullscreen;                       // boolean

const res = fullscreen.on((e) => console.log(e));
res.destroy();                                 // unregister
```

Request a specific element and forward `FullscreenOptions`:

```ts
const player = document.querySelector<HTMLElement>('#player')!;
await fullscreen.request(player, { navigationUI: 'hide' });
```

Supports standard and vendor-prefixed (`webkit` / `moz` / `ms`) Fullscreen APIs, and safely degrades in SSR environments where `document` is unavailable.

## API

| Member | Type | Description |
| --- | --- | --- |
| `isFullscreen` | `boolean` | Current fullscreen state, synced on change events |
| `isEnabled` | `boolean` (getter) | Whether fullscreen is supported and permitted |
| `sync()` | `() => void` | Re-sync state from `document.fullscreenElement` |
| `request(el?, options?)` | `Promise<void>` | Enter fullscreen |
| `exit()` | `Promise<void>` | Exit fullscreen |
| `toggle(el?, options?)` | `Promise<void>` | Toggle state |
| `to(value, el?, options?)` | `Promise<void>` | Set state explicitly |
| `on(handler)` | `FullscreenListener` | Subscribe to change events; call `destroy()` to unsubscribe |

Exported types: `FullscreenRequestOptions`, `FullscreenCapableElement`, `FullscreenDocument`, `FullscreenChangeHandler`, `FullscreenListener`.

## Docs

- [介绍](./__sites__/index.mdx): overview and quick start
- [基础用法](./__sites__/basic-usage.mdx): request, exit, toggle, events and SSR
- [API](./__sites__/api.mdx): exports and type definitions
- [迁移说明](./__sites__/migration.mdx): changes from the legacy tsup/UMD setup
- [文档站维护说明](./__sites__/README.md): `__sites__` structure, page conventions and PWA build

## Development

```shell
pnpm install
pnpm typecheck
pnpm test      # bun test
pnpm build     # rslib -> dist/index.esm.js, dist/index.cjs.js, dist/index.d.ts
pnpm docs:dev
```

## CommonJS

`require('@jswork/fullscreen')` returns the module namespace; the class is `require('@jswork/fullscreen').default`.

## License

Code released under the MIT license in [LICENSE.txt](./LICENSE.txt).

[version-image]: https://img.shields.io/npm/v/@jswork/fullscreen
[version-url]: https://npmjs.org/package/@jswork/fullscreen

[license-image]: https://img.shields.io/npm/l/@jswork/fullscreen
[license-url]: https://github.com/afeiship/fullscreen/blob/master/LICENSE.txt

[download-image]: https://img.shields.io/npm/dm/@jswork/fullscreen
[download-url]: https://www.npmjs.com/package/@jswork/fullscreen
