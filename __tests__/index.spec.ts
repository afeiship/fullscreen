import { afterEach, beforeEach, describe, expect, it, mock } from 'bun:test';

type Handler = (event: Event) => void;
type Vendor = 'standard' | 'webkit' | 'moz' | 'ms' | 'none';

const CHANGE_EVENTS = [
  'fullscreenchange',
  'webkitfullscreenchange',
  'mozfullscreenchange',
  'MSFullscreenChange'
] as const;

const VIDEO_BEGIN_EVENT = 'webkitbeginfullscreen';
const VIDEO_END_EVENT = 'webkitendfullscreen';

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
    dispatchEvent(event: Event) {
      for (const fn of listeners.get(event.type) ?? []) {
        fn(event);
      }
      return true;
    },
    emit(type: string) {
      doc.dispatchEvent(new Event(type));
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

function createVideoMock(options: { withExit?: boolean } = {}) {
  const listeners = new Map<string, Set<Handler>>();
  const enter = mock(() => {});
  const exit = mock(() => {});
  const video: Record<string, any> = {
    tagName: 'VIDEO',
    src: 'https://example.com/a.mp4',
    webkitDisplayingFullscreen: false,
    webkitEnterFullscreen: enter,
    addEventListener(type: string, fn: Handler) {
      if (!listeners.has(type)) listeners.set(type, new Set());
      listeners.get(type)!.add(fn);
    },
    removeEventListener(type: string, fn: Handler) {
      listeners.get(type)?.delete(fn);
    },
    emit(type: string) {
      for (const fn of listeners.get(type) ?? []) fn(new Event(type));
    },
    listenerCount(type: string) {
      return listeners.get(type)?.size ?? 0;
    }
  };
  if (options.withExit) video.webkitExitFullscreen = exit;
  return { video, enter, exit };
}

function createContainer(video: unknown | null) {
  return {
    tagName: 'DIV',
    querySelector(selector: string) {
      return selector === 'video' ? video : null;
    }
  };
}

const mockDoc = installMockDocument();
const { default: Fullscreen } = await import('../src/index');

beforeEach(() => {
  mockDoc.setMode('standard');
  Fullscreen.sync();
});

describe('Fullscreen', () => {
  it('should report isEnabled and initial isFullscreen state', () => {
    expect(Fullscreen.isEnabled).toBe(true);
    expect(Fullscreen.isFullscreen).toBe(false);
  });

  it('should request fullscreen on documentElement by default', async () => {
    const result = await Fullscreen.request();
    expect(mockDoc.doc.fullscreenElement).toBe(mockDoc.root);
    expect(Fullscreen.isFullscreen).toBe(true);
    expect(result).toMatchObject({ ok: true, via: 'element' });
  });

  it('should forward the target element and options to requestFullscreen', async () => {
    const target: any = { requestFullscreen: mockDoc.root.requestFullscreen };
    const result = await Fullscreen.request(target, { navigationUI: 'hide' });
    expect(mockDoc.doc.fullscreenElement).toBe(target);
    expect(mockDoc.getOptions()).toEqual({ navigationUI: 'hide' });
    expect(result).toMatchObject({ ok: true, via: 'element', target });
  });

  it('should skip request when already fullscreen', async () => {
    let calls = 0;
    mockDoc.root.requestFullscreen = () => {
      calls += 1;
      mockDoc.doc.fullscreenElement = mockDoc.root;
      mockDoc.doc.emit('fullscreenchange');
      return Promise.resolve();
    };
    await Fullscreen.request();
    await Fullscreen.request();
    expect(calls).toBe(1);
  });

  it('should exit fullscreen and skip exit when not fullscreen', async () => {
    await Fullscreen.to(true);
    expect(Fullscreen.isFullscreen).toBe(true);
    const exited = await Fullscreen.exit();
    expect(mockDoc.doc.fullscreenElement).toBe(null);
    expect(Fullscreen.isFullscreen).toBe(false);
    expect(exited).toMatchObject({ ok: true, via: 'element' });

    let calls = 0;
    mockDoc.doc.exitFullscreen = () => {
      calls += 1;
      return Promise.resolve();
    };
    const skipped = await Fullscreen.exit();
    expect(calls).toBe(0);
    expect(skipped).toMatchObject({ ok: true, via: 'none', reason: 'not-fullscreen' });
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
    mockDoc.doc.fullscreenElement = mockDoc.root;
    Fullscreen.sync();
    expect(Fullscreen.isFullscreen).toBe(true);
    mockDoc.doc.fullscreenElement = null;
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
      expect(mockDoc.listenerCount(event)).toBeGreaterThanOrEqual(1);
    }
    await Fullscreen.toggle();
    expect(count).toBe(1);
    subscription.destroy();
    // Only the internal state-sync listener remains on each event.
    for (const event of CHANGE_EVENTS) {
      expect(mockDoc.listenerCount(event)).toBe(1);
    }
    await Fullscreen.toggle();
    expect(count).toBe(1);
  });

  for (const vendor of ['webkit', 'moz', 'ms'] as const) {
    it(`should support the ${vendor} prefixed API`, async () => {
      mockDoc.setMode(vendor);
      const cfg = VENDOR_CONFIG[vendor];
      expect(Fullscreen.isEnabled).toBe(true);
      await Fullscreen.request();
      expect(mockDoc.doc[cfg.element]).toBe(mockDoc.root);
      expect(Fullscreen.isFullscreen).toBe(true);
      await Fullscreen.exit();
      expect(mockDoc.doc[cfg.element]).toBe(null);
      expect(Fullscreen.isFullscreen).toBe(false);
    });
  }

  it('should resolve with an unsupported result when the Fullscreen API is missing', async () => {
    mockDoc.setMode('none');
    expect(Fullscreen.isEnabled).toBe(false);
    await expect(Fullscreen.request()).resolves.toMatchObject({
      ok: false,
      via: 'none',
      reason: 'unsupported'
    });
    await expect(Fullscreen.exit()).resolves.toMatchObject({
      ok: true,
      via: 'none',
      reason: 'not-fullscreen'
    });
    await expect(Fullscreen.toggle()).resolves.toMatchObject({
      ok: false,
      via: 'none',
      reason: 'unsupported'
    });
    expect(Fullscreen.isFullscreen).toBe(false);
  });

  it('should be SSR-safe when document is unavailable', async () => {
    const saved = (globalThis as any).document;
    delete (globalThis as any).document;
    try {
      expect(Fullscreen.isEnabled).toBe(false);
      await expect(Fullscreen.request()).resolves.toMatchObject({ ok: false, via: 'none' });
      await expect(Fullscreen.exit()).resolves.toMatchObject({ ok: false, via: 'none' });
      await expect(Fullscreen.toggle()).resolves.toMatchObject({ ok: false, via: 'none' });
      await expect(Fullscreen.to(true)).resolves.toMatchObject({ ok: false, via: 'none' });
      const subscription = Fullscreen.on(() => {});
      subscription.destroy();
      Fullscreen.sync();
      expect(Fullscreen.isFullscreen).toBe(false);
    } finally {
      (globalThis as any).document = saved;
    }
  });
});

describe('iOS video native fallback', () => {
  let current: ReturnType<typeof createVideoMock> | null = null;

  beforeEach(() => {
    mockDoc.setMode('none');
    Fullscreen.sync();
  });

  afterEach(() => {
    if (current) {
      // Always close the system player so the module-level singleton resets.
      current.video.emit(VIDEO_END_EVENT);
      current = null;
    }
    Fullscreen.sync();
  });

  function setup(options: { withExit?: boolean } = {}) {
    const videoMock = createVideoMock(options);
    current = videoMock;
    const container = createContainer(videoMock.video);
    return { ...videoMock, container };
  }

  it('falls back to video.webkitEnterFullscreen for a container without element API', async () => {
    const { video, container, enter } = setup();

    const result = await Fullscreen.request(container as any);

    expect(enter).toHaveBeenCalledTimes(1);
    expect(result).toMatchObject({ ok: true, via: 'video-native' });
    expect(result.target).toBe(video);
    expect(Fullscreen.isFullscreen).toBe(true);
    expect(Fullscreen.via).toBe('video-native');
  });

  it('accepts the video element itself as the target', async () => {
    const { video, enter } = setup();

    const result = await Fullscreen.request(video);

    expect(enter).toHaveBeenCalledTimes(1);
    expect(result).toMatchObject({ ok: true, via: 'video-native', target: video });
  });

  it('prefers an explicit options.video over the descendant lookup', async () => {
    const descendant = createVideoMock();
    const explicit = createVideoMock();
    current = explicit;
    const container = createContainer(descendant.video);

    const result = await Fullscreen.request(container as any, {
      video: explicit.video
    });

    expect(explicit.enter).toHaveBeenCalledTimes(1);
    expect(descendant.enter).toHaveBeenCalledTimes(0);
    expect(result.target).toBe(explicit.video);
  });

  it('prefers element fullscreen when the container supports it', async () => {
    mockDoc.setMode('standard');
    const { video, container, enter } = setup();
    (container as any).requestFullscreen = function (this: any) {
      mockDoc.doc.fullscreenElement = this;
      mockDoc.doc.emit('fullscreenchange');
      return Promise.resolve();
    };

    const result = await Fullscreen.request(container as any);

    expect(enter).toHaveBeenCalledTimes(0);
    expect(result).toMatchObject({ ok: true, via: 'element' });
    expect(mockDoc.doc.fullscreenElement).toBe(container);
    expect(Fullscreen.via).toBe('element');
  });

  it('normalizes webkit begin/end events into document change notifications', async () => {
    const { video, container } = setup();
    const events: Event[] = [];
    const subscription = Fullscreen.on((event) => events.push(event));

    await Fullscreen.request(container as any);
    expect(events).toHaveLength(1);
    expect(events[0].type).toBe('fullscreenchange');
    expect((events[0] as CustomEvent).detail).toMatchObject({ via: 'video-native' });

    // The real begin event arrives after the optimistic call and must not duplicate.
    video.emit(VIDEO_BEGIN_EVENT);
    expect(events).toHaveLength(1);

    video.emit(VIDEO_END_EVENT);
    expect(events).toHaveLength(2);
    expect(Fullscreen.isFullscreen).toBe(false);
    expect(Fullscreen.via).toBe('none');
    expect((events[1] as CustomEvent).detail).toMatchObject({ via: 'video-native' });

    subscription.destroy();
  });

  it('calls webkitExitFullscreen when available and waits for the end event', async () => {
    const { video, container, exit } = setup({ withExit: true });
    await Fullscreen.request(container as any);

    const result = await Fullscreen.exit();

    expect(exit).toHaveBeenCalledTimes(1);
    expect(result).toMatchObject({ ok: true, via: 'video-native' });
    // State is not reset eagerly; the end event is the source of truth.
    expect(Fullscreen.isFullscreen).toBe(true);

    video.emit(VIDEO_END_EVENT);
    expect(Fullscreen.isFullscreen).toBe(false);
  });

  it('resolves unsupported without an exit API and resets on end', async () => {
    const { video, container } = setup({ withExit: false });
    await Fullscreen.request(container as any);

    const result = await Fullscreen.exit();

    expect(result).toMatchObject({
      ok: false,
      via: 'video-native',
      reason: 'unsupported'
    });
    expect(Fullscreen.isFullscreen).toBe(true);

    video.emit(VIDEO_END_EVENT);
    expect(Fullscreen.isFullscreen).toBe(false);
  });

  it('returns unsupported when neither element nor video fullscreen is available', async () => {
    const container = { querySelector: () => null };

    const result = await Fullscreen.request(container as any);

    expect(result).toMatchObject({ ok: false, via: 'none', reason: 'unsupported' });
    expect(Fullscreen.isFullscreen).toBe(false);
  });

  it('exposes canRequest for both element and video capabilities', () => {
    mockDoc.setMode('none');
    expect(Fullscreen.canRequest(mockDoc.root)).toBe(false);
    expect(Fullscreen.isEnabled).toBe(false);

    const { container } = setup();
    expect(Fullscreen.canRequest(container as any)).toBe(true);
  });

  it('does not bind the same video listeners twice across enter/exit cycles', async () => {
    const { video, container } = setup();

    await Fullscreen.request(container as any);
    video.emit(VIDEO_END_EVENT);
    await Fullscreen.request(container as any);

    expect(video.listenerCount(VIDEO_BEGIN_EVENT)).toBe(1);
    expect(video.listenerCount(VIDEO_END_EVENT)).toBe(1);
  });

  it('invokes webkitEnterFullscreen synchronously within the request call', () => {
    const { video, container, enter } = setup();

    const pending = Fullscreen.request(container as any);
    // The native entry must happen before the first microtask (user-gesture stack).
    expect(enter).toHaveBeenCalledTimes(1);
    return pending.then(() => {
      expect(video).toBeTruthy();
    });
  });

  it('does not re-enter when already in video native fullscreen', async () => {
    const { container, enter } = setup();

    await Fullscreen.request(container as any);
    await Fullscreen.request(container as any);

    expect(enter).toHaveBeenCalledTimes(1);
  });
});
