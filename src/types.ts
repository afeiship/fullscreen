/**
 * Options forwarded to the standard `requestFullscreen` method.
 *
 * The extra `video` field is consumed by this library's iOS fallback and is
 * never forwarded to the native Fullscreen API.
 */
export interface FullscreenRequestOptions extends FullscreenOptions {
  /**
   * Explicit `<video>` used for the iOS Safari / WKWebView native player
   * fallback (`video.webkitEnterFullscreen()`).
   *
   * When omitted, the library uses the target itself if it is a video,
   * otherwise looks up the first `video` descendant of the target element.
   */
  video?: HTMLVideoElement | WebkitFullscreenVideo | null;
}

/**
 * How a fullscreen request was actually fulfilled.
 *
 * - `element`: element-level Fullscreen API (desktop, Android, iPadOS 16.4+).
 * - `video-native`: iOS Safari / WKWebView system video player via
 *   `HTMLVideoElement.webkitEnterFullscreen()`; custom DOM controls are taken
 *   over by the system player.
 * - `none`: no usable fullscreen path in the current environment.
 */
export type FullscreenVia = 'element' | 'video-native' | 'none';

/**
 * Result of a `request` / `exit` / `toggle` / `to` call.
 *
 * The library resolves with this object instead of silently resolving
 * `undefined` when the platform has no fullscreen capability, so callers can
 * distinguish a real fullscreen transition from an unsupported no-op.
 */
export interface FullscreenResult {
  /** Whether the requested state was reached or the action was accepted. */
  ok: boolean;
  /** Channel used for this operation (or the current active channel). */
  via: FullscreenVia;
  /** Fullscreen target: the container element for `element`, the video for `video-native`. */
  target?: Element | null;
  /** Machine-readable reason when `ok` is `false` (or for early-return cases). */
  reason?:
    | 'unsupported'
    | 'already-fullscreen'
    | 'not-fullscreen'
    | 'error';
  /** Underlying error when `reason` is `error`. */
  error?: unknown;
}

/**
 * Detail attached to the synthetic `fullscreenchange` event dispatched for
 * iOS video-native fullscreen transitions.
 */
export interface FullscreenChangeDetail {
  /** Channel that produced this change event. */
  via: FullscreenVia;
  /** The element that entered or left fullscreen. */
  target?: Element | null;
}

/**
 * The event delivered to `Fullscreen.on` listeners.
 *
 * Standard vendor events are plain `Event`; iOS video-native transitions are
 * synthesized as a `CustomEvent<'fullscreenchange', FullscreenChangeDetail>`.
 */
export type FullscreenChangeEvent = CustomEvent<FullscreenChangeDetail>;

/**
 * An element exposing standard and vendor-prefixed fullscreen request methods.
 * All methods are optional so unsupported environments can be detected safely.
 */
export interface FullscreenCapableElement {
  requestFullscreen?: (options?: FullscreenRequestOptions) => Promise<void> | void;
  webkitRequestFullscreen?: (options?: FullscreenRequestOptions) => Promise<void> | void;
  webkitRequestFullScreen?: () => Promise<void> | void;
  mozRequestFullScreen?: () => Promise<void> | void;
  msRequestFullscreen?: () => Promise<void> | void;
}

/**
 * `Document` properties used by the Fullscreen API, including vendor prefixes.
 * All fields are optional so unsupported environments can be detected safely.
 */
export interface FullscreenDocument {
  fullscreenEnabled?: boolean;
  webkitFullscreenEnabled?: boolean;
  mozFullScreenEnabled?: boolean;
  msFullscreenEnabled?: boolean;

  fullscreenElement?: Element | null;
  webkitFullscreenElement?: Element | null;
  webkitCurrentFullScreenElement?: Element | null;
  mozFullScreenElement?: Element | null;
  msFullscreenElement?: Element | null;

  exitFullscreen?: () => Promise<void> | void;
  webkitExitFullscreen?: () => Promise<void> | void;
  webkitCancelFullScreen?: () => Promise<void> | void;
  mozCancelFullScreen?: () => Promise<void> | void;
  msExitFullscreen?: () => Promise<void> | void;

  addEventListener?: (type: string, listener: FullscreenChangeHandler) => void;
  removeEventListener?: (type: string, listener: FullscreenChangeHandler) => void;
  dispatchEvent?: (event: Event) => boolean;
  documentElement?: Element | null;
}

/**
 * `HTMLVideoElement` extensions for iOS Safari / WKWebView native fullscreen.
 * These are not part of the standard TypeScript DOM typings (verified against
 * the bundled `lib.dom.d.ts`), so they are declared here explicitly.
 */
export interface WebkitFullscreenVideo extends HTMLVideoElement {
  webkitEnterFullscreen?: () => void;
  webkitExitFullscreen?: () => void;
  webkitDisplayingFullscreen?: boolean;
}

/**
 * Handler invoked when a fullscreen change event fires.
 */
export type FullscreenChangeHandler = (event: Event) => void;

/**
 * Subscription handle returned by `Fullscreen.on`.
 */
export interface FullscreenListener {
  /** Removes the registered handler from all fullscreen change events. */
  destroy: () => void;
}
