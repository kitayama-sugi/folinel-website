import { afterEach, beforeEach, expect, test } from "bun:test";
import { setSessionToken } from "../src/features/auth/session";
import { watchLibraryEvents } from "../src/features/library/api";

const originalFetch = globalThis.fetch;
const originalWindow = Object.getOwnPropertyDescriptor(globalThis, "window");
const stops: Array<() => void> = [];
let pendingTimers: Set<ReturnType<typeof setTimeout>>;
const tick = () => new Promise<void>((resolve) => setTimeout(resolve, 15));
const encoder = new TextEncoder();

beforeEach(() => {
  pendingTimers = new Set();
  const storage = new Map<string, string>();
  const provider = {
    getItem: (key: string) => storage.get(key) ?? null,
    setItem: (key: string, value: string) => {
      storage.set(key, value);
    },
    removeItem: (key: string) => {
      storage.delete(key);
    },
  };
  Object.defineProperty(globalThis, "window", {
    configurable: true,
    value: {
      localStorage: provider,
      sessionStorage: provider,
      setTimeout: (callback: () => void) => {
        const timer = setTimeout(() => {
          pendingTimers.delete(timer);
          callback();
        }, 5);
        pendingTimers.add(timer);
        return timer;
      },
      clearTimeout: (timer: ReturnType<typeof setTimeout>) => {
        pendingTimers.delete(timer);
        clearTimeout(timer);
      },
    },
  });
  setSessionToken("events-account-a");
});

afterEach(() => {
  stops.splice(0).forEach((stop) => stop());
  setSessionToken(null);
  globalThis.fetch = originalFetch;
  if (originalWindow)
    Object.defineProperty(globalThis, "window", originalWindow);
  else Reflect.deleteProperty(globalThis, "window");
});

function stream(chunks: string[]) {
  return new ReadableStream<Uint8Array>({
    start(controller) {
      chunks.forEach((chunk) => controller.enqueue(encoder.encode(chunk)));
    },
  });
}

test("SSE accepts split CRLF, LF, CR, comments, optional spaces, and only update events", async () => {
  let updates = 0;
  let init: RequestInit | undefined;
  globalThis.fetch = (async (path, options) => {
    expect(String(path)).toBe("/api/v1/account/library/crdt/events");
    init = options;
    return new Response(
      stream([
        ": heartbeat\r",
        "\nevent:update\r",
        "\ndata: {}\r\n\r",
        "\nevent: other\n\n",
        "event: update\n\n",
        "event:update\r\r",
        ": next\r\n",
        "event:update\r\r",
      ]),
    );
  }) as typeof fetch;
  stops.push(
    watchLibraryEvents(() => {
      updates++;
    }),
  );
  await tick();
  expect(updates).toBe(4);
  expect(init?.headers).toMatchObject({
    Authorization: "Bearer events-account-a",
    Accept: "text/event-stream",
  });
  expect(init?.credentials).toBe("omit");
  expect(init?.cache).toBe("no-store");
});

test("temporary HTTP failures reconnect, but a terminal auth error stops", async () => {
  let calls = 0;
  let updates = 0;
  globalThis.fetch = (async () => {
    calls++;
    if (calls === 1) return new Response(null, { status: 503 });
    return new Response(stream(["event: update\n\n"]));
  }) as typeof fetch;
  const stop = watchLibraryEvents(() => {
    updates++;
  });
  stops.push(stop);
  await tick();
  expect(calls).toBe(2);
  expect(updates).toBe(1);
  stop();
  calls = 0;
  globalThis.fetch = (async () => {
    calls++;
    return new Response(null, { status: 401 });
  }) as typeof fetch;
  stops.push(
    watchLibraryEvents(() => {
      updates++;
    }),
  );
  await tick();
  expect(calls).toBe(1);
});

test("unsubscribe before a fulfilled read continuation suppresses update and reconnect", async () => {
  let controller: ReadableStreamDefaultController<Uint8Array>;
  let updates = 0;
  let calls = 0;
  let cancelled = false;
  globalThis.fetch = (async () => {
    calls++;
    return new Response(
      new ReadableStream<Uint8Array>({
        start(value) {
          controller = value;
        },
        cancel() {
          cancelled = true;
        },
      }),
    );
  }) as typeof fetch;
  const stop = watchLibraryEvents(() => {
    updates++;
  });
  stops.push(stop);
  await tick();
  controller!.enqueue(encoder.encode("event: update\n\n"));
  stop();
  await tick();
  expect(updates).toBe(0);
  expect(calls).toBe(1);
  expect(cancelled).toBe(true);
});

test("old account events never notify or reconnect as the new account", async () => {
  let controller: ReadableStreamDefaultController<Uint8Array>;
  let updates = 0;
  let calls = 0;
  globalThis.fetch = (async () => {
    calls++;
    return new Response(
      new ReadableStream<Uint8Array>({
        start(value) {
          controller = value;
        },
      }),
    );
  }) as typeof fetch;
  stops.push(
    watchLibraryEvents(() => {
      updates++;
    }),
  );
  await tick();
  setSessionToken("events-account-b");
  controller!.enqueue(encoder.encode("event: update\n\n"));
  await tick();
  expect(updates).toBe(0);
  expect(calls).toBe(1);
});

test("completed backoff removes its abort listener and stop clears pending timer", async () => {
  let signal: AbortSignal | undefined;
  globalThis.fetch = (async (_path, options) => {
    signal = options?.signal ?? undefined;
    return new Response(null, { status: 503 });
  }) as typeof fetch;
  const stop = watchLibraryEvents(() => {});
  stops.push(stop);
  await Promise.resolve();
  await Promise.resolve();
  const originalRemove = signal!.removeEventListener.bind(signal!);
  let removed = 0;
  signal!.removeEventListener = (...args) => {
    removed++;
    originalRemove(...args);
  };
  await tick();
  expect(removed).toBeGreaterThan(0);
  stop();
  await tick();
  expect(pendingTimers.size).toBe(0);
});

test("without a session the watcher makes no request", async () => {
  setSessionToken(null);
  let calls = 0;
  globalThis.fetch = (async () => {
    calls++;
    return new Response(null);
  }) as typeof fetch;
  stops.push(watchLibraryEvents(() => {}));
  await tick();
  expect(calls).toBe(0);
});
