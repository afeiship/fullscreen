// @thanks to: https://wohugb.gitbooks.io/javascript/content/htmlapi/fullscreen.html
import type {
  FullscreenCapableElement,
  FullscreenChangeHandler,
  FullscreenDocument,
  FullscreenListener,
  FullscreenRequestOptions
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

type AnyMethod = (...args: any[]) => Promise<void> | void;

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

/**
 * A small, SSR-safe wrapper around the Fullscreen API.
 *
 * @example
 * ```ts
 * import fullscreen from '@jswork/fullscreen';
 *
 * await fullscreen.request();
 * fullscreen.isFullscreen; // true
 * await fullscreen.exit();
 * ```
 */
class Fullscreen {
  /** Whether the document is currently in fullscreen mode. */
  static isFullscreen = false;

  /** Whether fullscreen is supported and permitted by the current document. */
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

  /** Synchronizes `isFullscreen` with the current document state. */
  static sync(): void {
    const doc = getDoc();
    Fullscreen.isFullscreen = doc ? Boolean(getFullscreenElement(doc)) : false;
  }

  /**
   * Requests fullscreen for an element (defaults to `document.documentElement`).
   * Resolves immediately when already fullscreen, unsupported, or running in SSR.
   *
   * @param inElement - Target element; defaults to the root element.
   * @param inOptions - Options forwarded to `requestFullscreen`.
   */
  static request(inElement?: HTMLElement, inOptions?: FullscreenRequestOptions): Promise<void> {
    const doc = getDoc();
    if (!doc) return Promise.resolve();
    Fullscreen.sync();
    if (Fullscreen.isFullscreen) return Promise.resolve();

    const target = (inElement || doc.documentElement) as FullscreenCapableElement | null;
    if (!target) return Promise.resolve();

    for (const method of REQUEST_METHODS) {
      const fn = target[method] as AnyMethod | undefined;
      if (typeof fn === 'function') {
        return Promise.resolve(
          inOptions === undefined ? fn.call(target) : fn.call(target, inOptions)
        );
      }
    }
    return Promise.resolve();
  }

  /** Exits fullscreen mode. Resolves immediately when not fullscreen or unsupported. */
  static exit(): Promise<void> {
    const doc = getDoc();
    if (!doc) return Promise.resolve();
    Fullscreen.sync();
    if (!Fullscreen.isFullscreen) return Promise.resolve();

    for (const method of EXIT_METHODS) {
      const fn = doc[method] as AnyMethod | undefined;
      if (typeof fn === 'function') {
        return Promise.resolve(fn.call(doc));
      }
    }
    return Promise.resolve();
  }

  /** Switches between fullscreen and windowed mode. */
  static toggle(inElement?: HTMLElement, inOptions?: FullscreenRequestOptions): Promise<void> {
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
  ): Promise<void> {
    return inValue ? Fullscreen.request(inElement, inOptions) : Fullscreen.exit();
  }

  /**
   * Listens for fullscreen change events across standard and vendor-prefixed names.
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
