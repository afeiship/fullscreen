// @thanks to: https://wohugb.gitbooks.io/javascript/content/htmlapi/fullscreen.html
import type {
  FullscreenChangeDetail,
  FullscreenChangeHandler,
  FullscreenDocument,
  FullscreenListener,
  FullscreenRequestOptions,
  FullscreenResult,
  FullscreenVia,
  WebkitFullscreenVideo
} from './types';

export * from './types';

const REQUEST_METHODS = [
  'requestFullscreen',
  'mozRequestFullScreen',
  'msRequestFullscreen',
  'webkitRequestFullscreen',
  'webkitRequestFullScreen'
] as const;

const EXIT_METHODS = [
  'exitFullscreen',
  'msExitFullscreen',
  'mozCancelFullScreen',
  'webkitExitFullscreen',
  'webkitCancelFullScreen'
] as const;

const CHANGE_EVENTS = [
  'fullscreenchange',
  'webkitfullscreenchange',
  'mozfullscreenchange',
  'MSFullscreenChange'
] as const;

/**
 * iOS video-native fullscreen events. They are dispatched on the `<video>`
 * element itself and never bubble to `document`, so they must be observed on
 * the video and normalized into the document-level `fullscreenchange` event.
 */
const VIDEO_BEGIN_EVENT = 'webkitbeginfullscreen';
const VIDEO_END_EVENT = 'webkitendfullscreen';

type AnyMethod = (...args: any[]) => Promise<void> | void;

/** A video that actually exposes the iOS native enter-fullscreen entry. */
type NativeVideo = WebkitFullscreenVideo & {
  webkitEnterFullscreen: () => void;
};

/** Returns `document` in a browser environment, or `null` during SSR. */
function getDoc(): FullscreenDocument | null {
  return typeof document === 'undefined' ? null : (document as unknown as FullscreenDocument);
}

/** Returns the active fullscreen element across standard and vendor-prefixed APIs. */
function getFullscreenElement(doc: FullscreenDocument): Element | null {
  return (
    doc.fullscreenElement ||
    doc.webkitFullscreenElement ||
    doc.webkitCurrentFullScreenElement ||
    doc.mozFullScreenElement ||
    doc.msFullscreenElement ||
    null
  );
}

/** Narrows an unknown value to a video exposing `webkitEnterFullscreen`. */
function getNativeVideo(element: unknown): NativeVideo | null {
  if (!element || typeof element !== 'object') return null;
  const video = element as WebkitFullscreenVideo;
  return typeof video.webkitEnterFullscreen === 'function'
    ? (video as NativeVideo)
    : null;
}

/**
 * Resolves the `<video>` used for the iOS native-player fallback.
 *
 * Priority: explicit `options.video` > target itself > first `video`
 * descendant of the target container.
 */
function resolveVideoTarget(
  target: HTMLElement | null,
  explicitVideo?: FullscreenRequestOptions['video']
): NativeVideo | null {
  const explicit = getNativeVideo(explicitVideo);
  if (explicit) return explicit;

  if (!target) return null;

  const self = getNativeVideo(target);
  if (self) return self;

  if (typeof target.querySelector === 'function') {
    return getNativeVideo(target.querySelector('video'));
  }

  return null;
}

/** Strips the library-only `video` option before forwarding to the DOM API. */
function nativeOptionsOf(options?: FullscreenRequestOptions): FullscreenOptions | undefined {
  if (!options) return undefined;
  return { navigationUI: options.navigationUI };
}

/**
 * Dispatches a normalized document-level `fullscreenchange` for video-native
 * transitions so existing `on()` subscribers receive them unchanged.
 * The event detail carries the originating channel.
 */
function emitChange(via: FullscreenVia, target?: Element | null): void {
  const doc = getDoc();
  if (!doc || typeof doc.dispatchEvent !== 'function') return;
  const event = new CustomEvent<FullscreenChangeDetail>('fullscreenchange', {
    detail: { via, target: target ?? null }
  });
  doc.dispatchEvent(event);
}

/** Videos whose iOS native events have already been bound (prevents duplicate listeners). */
const boundVideos = new WeakSet<object>();

/** The video currently presented by the iOS system player. */
let activeVideo: NativeVideo | null = null;

/** Optimistic flag for video-native fullscreen; some iOS versions do not update `webkitDisplayingFullscreen`. */
let videoNativeActive = false;

/** Binds the iOS video fullscreen events once per video element. */
function bindVideo(video: NativeVideo): void {
  if (boundVideos.has(video)) return;
  boundVideos.add(video);

  video.addEventListener(VIDEO_BEGIN_EVENT, () => {
    if (videoNativeActive && Fullscreen.isFullscreen) return;
    activeVideo = video;
    videoNativeActive = true;
    Fullscreen.isFullscreen = true;
    emitChange('video-native', video);
  });

  video.addEventListener(VIDEO_END_EVENT, () => {
    if (!videoNativeActive && !Fullscreen.isFullscreen) return;
    videoNativeActive = false;
    activeVideo = null;
    Fullscreen.isFullscreen = false;
    // The detail keeps `video-native` even though the current channel is now `none`,
    // so subscribers can align custom controls with the video after the system player closes.
    emitChange('video-native', video);
  });
}

/** Enters the iOS system player. Must be called synchronously from a user gesture. */
function enterVideoNative(video: NativeVideo): FullscreenResult {
  bindVideo(video);
  try {
    // No `await` before this call: iOS requires it inside the click/touch handler stack.
    video.webkitEnterFullscreen();
  } catch (error) {
    return { ok: false, via: 'video-native', target: video, reason: 'error', error };
  }

  // Optimistic state: the `webkitbeginfullscreen` event may arrive asynchronously
  // or be missing on some WKWebView versions; its handler is de-duplicated.
  activeVideo = video;
  videoNativeActive = true;
  Fullscreen.isFullscreen = true;
  emitChange('video-native', video);
  return { ok: true, via: 'video-native', target: video };
}

function unsupportedResult(target?: Element | null): FullscreenResult {
  return { ok: false, via: 'none', target: target ?? null, reason: 'unsupported' };
}

/**
 * A small, SSR-safe wrapper around the Fullscreen API.
 *
 * On iPhone Safari / iOS WKWebView, where element-level Fullscreen API is
 * unavailable, `request()` falls back to `HTMLVideoElement.webkitEnterFullscreen()`
 * (the system player). The fallback is reported via the returned result and
 * the `detail.via` of change events.
 *
 * @example
 * ```ts
 * import fullscreen from '@jswork/fullscreen';
 *
 * const result = await fullscreen.request(playerStage, { video: playerVideo });
 * result.via; // 'element' | 'video-native' | 'none'
 *
 * fullscreen.isFullscreen; // true
 * await fullscreen.exit();
 * ```
 */
class Fullscreen {
  /** Whether the document is currently in fullscreen mode. */
  static isFullscreen = false;

  /** Whether the document-level element Fullscreen API is enabled and permitted. */
  static get isEnabled(): boolean {
    const doc = getDoc();
    if (!doc) return false;
    return Boolean(
      doc.fullscreenEnabled ||
        doc.webkitFullscreenEnabled ||
        doc.mozFullScreenEnabled ||
        doc.msFullscreenEnabled
    );
  }

  /**
   * The channel of the current fullscreen session:
   * `element` for the DOM API, `video-native` for the iOS system player,
   * or `none` when not fullscreen.
   */
  static get via(): FullscreenVia {
    const doc = getDoc();
    if (doc && getFullscreenElement(doc)) return 'element';
    if (videoNativeActive || activeVideo?.webkitDisplayingFullscreen) return 'video-native';
    return 'none';
  }

  /**
   * Whether any fullscreen path is available for the target: an element-level
   * request method, or the iOS video-native fallback (explicit `options.video`,
   * the target itself, or a `video` descendant).
   *
   * Unlike `isEnabled`, this is element-scoped and stays `true` on iPhone even
   * though `document.fullscreenEnabled` is unavailable.
   */
  static canRequest(
    inElement?: HTMLElement,
    inOptions?: FullscreenRequestOptions
  ): boolean {
    const doc = getDoc();
    if (!doc) return false;
    const target = (inElement ?? doc.documentElement ?? null) as HTMLElement | null;
    if (!target) return false;

    const methods = target as unknown as Record<string, AnyMethod | undefined>;
    if (REQUEST_METHODS.some((method) => typeof methods[method] === 'function')) {
      return true;
    }
    return resolveVideoTarget(target, inOptions?.video) !== null;
  }

  /** Synchronizes `isFullscreen` with the current document/video state. */
  static sync(): void {
    const doc = getDoc();
    if (!doc) {
      Fullscreen.isFullscreen = false;
      return;
    }
    if (getFullscreenElement(doc)) {
      Fullscreen.isFullscreen = true;
      return;
    }
    if (videoNativeActive || activeVideo?.webkitDisplayingFullscreen) {
      Fullscreen.isFullscreen = true;
      return;
    }
    Fullscreen.isFullscreen = false;
  }

  /**
   * Requests fullscreen for an element (defaults to `document.documentElement`).
   *
   * Resolution order:
   * 1. Element-level Fullscreen API (`requestFullscreen` and vendor prefixes).
   * 2. iOS video-native fallback when the target (or `options.video`, or a
   *    `video` descendant) exposes `webkitEnterFullscreen()`.
   * 3. Resolves with `{ ok: false, via: 'none', reason: 'unsupported' }`
   *    instead of silently succeeding.
   *
   * @param inElement - Target element; defaults to the root element.
   * @param inOptions - Options forwarded to `requestFullscreen`, plus the optional `video` fallback.
   */
  static request(
    inElement?: HTMLElement,
    inOptions?: FullscreenRequestOptions
  ): Promise<FullscreenResult> {
    const doc = getDoc();
    if (!doc) return Promise.resolve(unsupportedResult());

    Fullscreen.sync();
    if (Fullscreen.isFullscreen) {
      return Promise.resolve({
        ok: true,
        via: Fullscreen.via,
        target: activeVideo ?? getFullscreenElement(doc),
        reason: 'already-fullscreen'
      });
    }

    const target = (inElement ?? doc.documentElement ?? null) as HTMLElement | null;
    if (!target) return Promise.resolve(unsupportedResult());

    // 1) Element-level Fullscreen API (desktop / Android / iPadOS).
    const methods = target as unknown as Record<string, AnyMethod | undefined>;
    for (const method of REQUEST_METHODS) {
      const fn = methods[method];
      if (typeof fn !== 'function') continue;

      const nativeOptions = nativeOptionsOf(inOptions);
      let pending: unknown;
      try {
        // `fn.call` executes synchronously, preserving the user-gesture stack.
        pending =
          nativeOptions === undefined ? fn.call(target) : fn.call(target, nativeOptions);
      } catch (error) {
        return Promise.resolve({
          ok: false,
          via: 'element',
          target,
          reason: 'error',
          error
        });
      }

      return Promise.resolve(pending).then(
        () => ({ ok: true as const, via: 'element' as const, target }),
        (error: unknown) => ({
          ok: false as const,
          via: 'element' as const,
          target,
          reason: 'error' as const,
          error
        })
      );
    }

    // 2) iPhone Safari / WKWebView: system video player fallback.
    const video = resolveVideoTarget(target, inOptions?.video);
    if (video) {
      return Promise.resolve(enterVideoNative(video));
    }

    // 3) No capability at all: report failure instead of a silent no-op.
    return Promise.resolve(unsupportedResult(target));
  }

  /**
   * Exits fullscreen mode.
   *
   * For element fullscreen this calls the document-level `exitFullscreen*`
   * methods. For iOS video-native fullscreen it best-effort calls
   * `webkitExitFullscreen()` when available; on iPhone Safari there is usually
   * no such method and the system player's Done button + `webkitendfullscreen`
   * event perform the reset. The state is intentionally not reset eagerly.
   */
  static exit(): Promise<FullscreenResult> {
    const doc = getDoc();
    if (!doc) return Promise.resolve(unsupportedResult());

    Fullscreen.sync();
    const docElement = getFullscreenElement(doc);

    // Element-level fullscreen: exit through the document API.
    if (docElement) {
      const methods = doc as unknown as Record<string, AnyMethod | undefined>;
      for (const method of EXIT_METHODS) {
        const fn = methods[method];
        if (typeof fn !== 'function') continue;
        return Promise.resolve(fn.call(doc)).then(
          () => ({ ok: true as const, via: 'element' as const, target: docElement }),
          (error: unknown) => ({
            ok: false as const,
            via: 'element' as const,
            target: docElement,
            reason: 'error' as const,
            error
          })
        );
      }
    }

    // iOS video-native fullscreen.
    if (videoNativeActive || activeVideo?.webkitDisplayingFullscreen) {
      const video = activeVideo;
      if (video && typeof video.webkitExitFullscreen === 'function') {
        try {
          video.webkitExitFullscreen();
        } catch (error) {
          return Promise.resolve({
            ok: false,
            via: 'video-native',
            target: video,
            reason: 'error',
            error
          });
        }
        // Do not reset eagerly: `webkitendfullscreen` is the source of truth.
        return Promise.resolve({ ok: true, via: 'video-native', target: video });
      }

      // No programmatic exit API (typical iPhone Safari): the user dismisses
      // the system player with Done; the end event resets `isFullscreen`.
      return Promise.resolve({
        ok: false,
        via: 'video-native',
        target: video ?? null,
        reason: 'unsupported'
      });
    }

    return Promise.resolve({ ok: true, via: 'none', reason: 'not-fullscreen' });
  }

  /** Switches between fullscreen and windowed mode. */
  static toggle(
    inElement?: HTMLElement,
    inOptions?: FullscreenRequestOptions
  ): Promise<FullscreenResult> {
    Fullscreen.sync();
    return Fullscreen.isFullscreen
      ? Fullscreen.exit()
      : Fullscreen.request(inElement, inOptions);
  }

  /** Sets the fullscreen state explicitly to `true` or `false`. */
  static to(
    inValue: boolean,
    inElement?: HTMLElement,
    inOptions?: FullscreenRequestOptions
  ): Promise<FullscreenResult> {
    return inValue
      ? Fullscreen.request(inElement, inOptions)
      : Fullscreen.exit();
  }

  /**
   * Listens for fullscreen change events across standard and vendor-prefixed names.
   *
   * iOS video-native transitions are normalized into a synthetic
   * `fullscreenchange` event on `document`; its `CustomEvent.detail` carries
   * `{ via, target }`.
   *
   * @param inHandler - Callback invoked on each change event.
   * @returns A handle whose `destroy()` removes the listener.
   */
  static on(inHandler: FullscreenChangeHandler): FullscreenListener {
    const doc = getDoc();
    const add = doc?.addEventListener;
    const remove = doc?.removeEventListener;
    if (!doc || typeof add !== 'function' || typeof remove !== 'function') {
      return { destroy: () => {} };
    }
    for (const event of CHANGE_EVENTS) {
      add.call(doc, event, inHandler);
    }
    return {
      destroy: () => {
        for (const event of CHANGE_EVENTS) {
          remove.call(doc, event, inHandler);
        }
      }
    };
  }
}

let bound = false;

/** Registers the internal state sync listener once when a document exists. */
function bind(): void {
  const doc = getDoc();
  const add = doc?.addEventListener;
  if (!doc || typeof add !== 'function' || bound) return;
  bound = true;
  for (const event of CHANGE_EVENTS) {
    add.call(doc, event, Fullscreen.sync);
  }
}

if (getDoc()) {
  Fullscreen.sync();
  bind();
}

export default Fullscreen;
