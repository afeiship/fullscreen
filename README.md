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

const result = await fullscreen.request();   // enter fullscreen on document.documentElement
result.via;                                   // 'element' | 'video-native' | 'none'

await fullscreen.exit();                       // exit fullscreen
await fullscreen.toggle();                     // toggle current state
await fullscreen.to(true);                     // explicitly enter fullscreen

fullscreen.isEnabled;                          // document-level element API switch
fullscreen.isFullscreen;                       // current state (element or iOS video player)
fullscreen.via;                                // active channel
fullscreen.canRequest(player, { video });      // any available path for the target

const res = fullscreen.on((e) => console.log(e));
res.destroy();                                 // unregister
```

Request a specific element and forward `FullscreenOptions`:

```ts
const player = document.querySelector<HTMLElement>('#player')!;
await fullscreen.request(player, { navigationUI: 'hide' });
```

### iPhone / iOS WKWebView video fallback

iPhone Safari and every iOS WKWebView (WeChat / mini-program web-view / embedded apps) do **not** support the element-level Fullscreen API for plain `<div>` containers: `requestFullscreen` is missing, `document.fullscreenEnabled` is unavailable and no document `fullscreenchange` event fires.

When no `requestFullscreen*` method exists on the target, `request()` falls back to `HTMLVideoElement.webkitEnterFullscreen()`, which opens the **iOS system video player**. The video is resolved from `options.video`, the target itself when it is a `<video>`, or the first `video` descendant of the container.

- The native call must stay inside the click/touch handler's **synchronous call stack** — do not `await` anything before `request()`.
- Custom DOM controls are taken over by the system player. After the user taps **Done**, align your custom UI with `video.paused` / `video.currentTime`.
- `webkitbeginfullscreen` / `webkitendfullscreen` are normalized into a document-level `fullscreenchange`; the synthesized `CustomEvent.detail` is `{ via: 'video-native', target }`.
- iPhone Safari usually has no `webkitExitFullscreen()`; `exit()` best-effort calls it when present and otherwise resolves with `reason: 'unsupported'`, waiting for the end event to reset state.

```ts
const stage = document.querySelector<HTMLElement>('.player-stage')!;
const video = stage.querySelector<HTMLVideoElement>('video')!;

const result = await fullscreen.request(stage, { video });
if (!result.ok) {
  // Neither element fullscreen nor a usable video native player is available.
  console.warn('fullscreen unavailable:', result.reason);
}
```

## API

| Member | Type | Description |
| --- | --- | --- |
| `isFullscreen` | `boolean` | Current fullscreen state, synced on change events |
| `isEnabled` | `boolean` (getter) | Whether the document-level element Fullscreen API is supported and permitted |
| `via` | `FullscreenVia` (getter) | Active channel: `element`, `video-native` or `none` |
| `sync()` | `() => void` | Re-sync `isFullscreen` from the document and video-native state |
| `canRequest(el?, options?)` | `boolean` | Whether an element or video-native fullscreen path exists for the target |
| `request(el?, options?)` | `Promise<FullscreenResult>` | Enter fullscreen; auto-falls back to the iOS video player |
| `exit()` | `Promise<FullscreenResult>` | Exit fullscreen |
| `toggle(el?, options?)` | `Promise<FullscreenResult>` | Toggle state |
| `to(value, el?, options?)` | `Promise<FullscreenResult>` | Set state explicitly |
| `on(handler)` | `FullscreenListener` | Subscribe to change events; call `destroy()` to unsubscribe |

`FullscreenResult` is `{ ok: boolean; via: FullscreenVia; target?: Element | null; reason?: 'unsupported' | 'already-fullscreen' | 'not-fullscreen' | 'error'; error?: unknown }`. Since 1.2.0, unsupported environments resolve with `{ ok: false, via: 'none', reason: 'unsupported' }` instead of silently resolving `undefined`; callers that ignore the return value need no changes.

Exported types: `FullscreenRequestOptions` (DOM `FullscreenOptions` plus optional `video`), `FullscreenResult`, `FullscreenVia`, `FullscreenChangeDetail`, `FullscreenChangeEvent`, `WebkitFullscreenVideo`, `FullscreenCapableElement`, `FullscreenDocument`, `FullscreenChangeHandler`, `FullscreenListener`.

Supports standard and vendor-prefixed (`webkit` / `moz` / `ms`) Fullscreen APIs, the iOS video-native fallback, and safely degrades in SSR environments where `document` is unavailable.

## Docs

- [介绍](./__sites__/index.mdx): overview and quick start
- [基础用法](./__sites__/basic-usage.mdx): request, exit, toggle, events, iOS fallback and SSR
- [API](./__sites__/api.mdx): exports and type definitions
- [迁移说明](./__sites__/migration.mdx): 1.2.0 changes and the legacy tsup/UMD migration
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

MIT

[version-image]: https://img.shields.io/npm/v/@jswork/fullscreen
[version-url]: https://npmjs.org/package/@jswork/fullscreen
[license-image]: https://img.shields.io/npm/l/@jswork/fullscreen
[license-url]: https://github.com/afeiship/fullscreen/blob/master/LICENSE.txt
[download-image]: https://img.shields.io/npm/dm/@jswork/fullscreen
[download-url]: https://www.npmjs.com/package/@jswork/fullscreen
