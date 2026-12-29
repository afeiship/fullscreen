/**
 * Options forwarded to the standard `requestFullscreen` method.
 */
export type FullscreenRequestOptions = FullscreenOptions;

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
  documentElement?: Element | null;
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
