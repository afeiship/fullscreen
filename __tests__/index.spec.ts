import { beforeEach, describe, expect, it } from 'bun:test';

type Handler = (event: Event) => void;
type Vendor = 'standard' | 'webkit' | 'moz' | 'ms' | 'none';

const CHANGE_EVENTS = [
  'fullscreenchange',
  'webkitfullscreenchange',
  'mozfullscreenchange',
  'MSFullscreenChange'
] as const;

const VENDOR_CONFIG: Record<
  Exclude<Vendor, 'none'>,
  { element: string; enabled: string; request: string; exit: string; event: string }
> = {
  standard: {
    element: 'fullscreenElement',
    enabled: 'fullscreenEnabled',
    request: 'requestFullscreen',
    exit: 'exitFullscreen',
    event: 'fullscreenchange'
  },
  webkit: {
    element: 'webkitFullscreenElement',
    enabled: 'webkitFullscreenEnabled',
    request: 'webkitRequestFullscreen',
    exit: 'webkitExitFullscreen',
    event: 'webkitfullscreenchange'
  },
  moz: {
    element: 'mozFullScreenElement',
    enabled: 'mozFullScreenEnabled',
    request: 'mozRequestFullScreen',
    exit: 'mozCancelFullScreen',
    event: 'mozfullscreenchange'
  },
  ms: {
    element: 'msFullscreenElement',
    enabled: 'msFullscreenEnabled',
    request: 'msRequestFullscreen',
    exit: 'msExitFullscreen',
    event: 'MSFullscreenChange'
  }
};

function installMockDocument() {
  const listeners = new Map<string, Set<Handler>>();
  const root: Record<string, any> = {};
  const doc: Record<string, any> = {
    documentElement: root,
    addEventListener(type: string, fn: Handler) {
      if (!listeners.has(type)) listeners.set(type, new Set());
      listeners.get(type)!.add(fn);
    },
    removeEventListener(type: string, fn: Handler) {
      listeners.get(type)?.delete(fn);
    },
    emit(type: string) {
      for (const fn of listeners.get(type) ?? []) {
        fn(new Event(type));
      }
    }
  };

  let currentOptions: any;

  function setMode(mode: Vendor) {
    for (const key of [
      'requestFullscreen',
      'webkitRequestFullscreen',
      'webkitRequestFullScreen',
      'mozRequestFullScreen',
      'msRequestFullscreen'
    ]) {
      delete root[key];
    }
    for (const key of [
      'exitFullscreen',
      'webkitExitFullscreen',
      'webkitCancelFullScreen',
      'mozCancelFullScreen',
      'msExitFullscreen'
    ]) {
      delete doc[key];
    }
    for (const key of [
      'fullscreenElement',
      'webkitFullscreenElement',
      'webkitCurrentFullScreenElement',
      'mozFullScreenElement',
      'msFullscreenElement',
      'fullscreenEnabled',
      'webkitFullscreenEnabled',
      'mozFullScreenEnabled',
      'msFullscreenEnabled'
    ]) {
      doc[key] = null;
    }
    currentOptions = undefined;

    if (mode === 'none') return;
    const cfg = VENDOR_CONFIG[mode];
    doc[cfg.enabled] = true;
    root[cfg.request] = function (this: any, options?: any) {
      currentOptions = options;
      doc[cfg.element] = this;
      doc.emit(cfg.event);
      return Promise.resolve();
    };
    doc[cfg.exit] = function () {
      doc[cfg.element] = null;
      doc.emit(cfg.event);
      return Promise.resolve();
    };
  }

  setMode('standard');
  (globalThis as any).document = doc;
  return {
    doc,
    root,
    setMode,
    getOptions: () => currentOptions,
    listenerCount: (type: string) => listeners.get(type)?.size ?? 0
  };
}

const mock = installMockDocument();
const { default: Fullscreen } = await import('../src/index');

beforeEach(() => {
  mock.setMode('standard');
  Fullscreen.sync();
});

describe('Fullscreen', () => {
  it('should report isEnabled and initial isFullscreen state', () => {
    expect(Fullscreen.isEnabled).toBe(true);
    expect(Fullscreen.isFullscreen).toBe(false);
  });

  it('should request fullscreen on documentElement by default', async () => {
    await Fullscreen.request();
    expect(mock.doc.fullscreenElement).toBe(mock.root);
    expect(Fullscreen.isFullscreen).toBe(true);
  });

  it('should forward the target element and options to requestFullscreen', async () => {
    const target: any = { requestFullscreen: mock.root.requestFullscreen };
    await Fullscreen.request(target, { navigationUI: 'hide' });
    expect(mock.doc.fullscreenElement).toBe(target);
    expect(mock.getOptions()).toEqual({ navigationUI: 'hide' });
  });

  it('should skip request when already fullscreen', async () => {
    let calls = 0;
    mock.root.requestFullscreen = () => {
      calls += 1;
      mock.doc.fullscreenElement = mock.root;
      mock.doc.emit('fullscreenchange');
      return Promise.resolve();
    };
    await Fullscreen.request();
    await Fullscreen.request();
    expect(calls).toBe(1);
  });

  it('should exit fullscreen and skip exit when not fullscreen', async () => {
    await Fullscreen.to(true);
    expect(Fullscreen.isFullscreen).toBe(true);
    await Fullscreen.exit();
    expect(mock.doc.fullscreenElement).toBe(null);
    expect(Fullscreen.isFullscreen).toBe(false);

    let calls = 0;
    mock.doc.exitFullscreen = () => {
      calls += 1;
      return Promise.resolve();
    };
    await Fullscreen.exit();
    expect(calls).toBe(0);
  });

  it('should toggle between states', async () => {
    await Fullscreen.toggle();
    expect(Fullscreen.isFullscreen).toBe(true);
    await Fullscreen.toggle();
    expect(Fullscreen.isFullscreen).toBe(false);
  });

  it('should set the state explicitly via to()', async () => {
    await Fullscreen.to(false);
    expect(Fullscreen.isFullscreen).toBe(false);
    await Fullscreen.to(true);
    expect(Fullscreen.isFullscreen).toBe(true);
    await Fullscreen.to(false);
    expect(Fullscreen.isFullscreen).toBe(false);
  });

  it('should sync state from document changes', () => {
    mock.doc.fullscreenElement = mock.root;
    Fullscreen.sync();
    expect(Fullscreen.isFullscreen).toBe(true);
    mock.doc.fullscreenElement = null;
    Fullscreen.sync();
    expect(Fullscreen.isFullscreen).toBe(false);
  });

  it('should notify on() listeners and clean up on destroy()', async () => {
    let count = 0;
    const handler = () => {
      count += 1;
    };
    const subscription = Fullscreen.on(handler);
    for (const event of CHANGE_EVENTS) {
      expect(mock.listenerCount(event)).toBeGreaterThanOrEqual(1);
    }
    await Fullscreen.toggle();
    expect(count).toBe(1);
    subscription.destroy();
    // Only the internal state-sync listener remains on each event.
    for (const event of CHANGE_EVENTS) {
      expect(mock.listenerCount(event)).toBe(1);
    }
    await Fullscreen.toggle();
    expect(count).toBe(1);
  });

  for (const vendor of ['webkit', 'moz', 'ms'] as const) {
    it(`should support the ${vendor} prefixed API`, async () => {
      mock.setMode(vendor);
      const cfg = VENDOR_CONFIG[vendor];
      expect(Fullscreen.isEnabled).toBe(true);
      await Fullscreen.request();
      expect(mock.doc[cfg.element]).toBe(mock.root);
      expect(Fullscreen.isFullscreen).toBe(true);
      await Fullscreen.exit();
      expect(mock.doc[cfg.element]).toBe(null);
      expect(Fullscreen.isFullscreen).toBe(false);
    });
  }

  it('should resolve safely when the Fullscreen API is unsupported', async () => {
    mock.setMode('none');
    expect(Fullscreen.isEnabled).toBe(false);
    await expect(Fullscreen.request()).resolves.toBeUndefined();
    await expect(Fullscreen.exit()).resolves.toBeUndefined();
    await expect(Fullscreen.toggle()).resolves.toBeUndefined();
    expect(Fullscreen.isFullscreen).toBe(false);
  });

  it('should be SSR-safe when document is unavailable', async () => {
    const saved = (globalThis as any).document;
    delete (globalThis as any).document;
    try {
      expect(Fullscreen.isEnabled).toBe(false);
      await expect(Fullscreen.request()).resolves.toBeUndefined();
      await expect(Fullscreen.exit()).resolves.toBeUndefined();
      await expect(Fullscreen.toggle()).resolves.toBeUndefined();
      await expect(Fullscreen.to(true)).resolves.toBeUndefined();
      const subscription = Fullscreen.on(() => {});
      subscription.destroy();
      Fullscreen.sync();
      expect(Fullscreen.isFullscreen).toBe(false);
    } finally {
      (globalThis as any).document = saved;
    }
  });
});
