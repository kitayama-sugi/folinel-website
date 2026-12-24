import { afterEach, beforeEach, describe, expect, test } from "bun:test";
import { acquireBodyScrollLock } from "../src/features/library/useBodyScrollLock";

const previousWindow = Object.getOwnPropertyDescriptor(globalThis, "window");
const previousDocument = Object.getOwnPropertyDescriptor(
  globalThis,
  "document",
);

function createMockStyle(initial: Record<string, string> = {}) {
  return {
    overflow: initial.overflow ?? "",
    overscrollBehavior: initial.overscrollBehavior ?? "",
    scrollBehavior: initial.scrollBehavior ?? "",
    position: initial.position ?? "",
    top: initial.top ?? "",
    left: initial.left ?? "",
    right: initial.right ?? "",
    width: initial.width ?? "",
    paddingRight: initial.paddingRight ?? "",
  };
}

let htmlStyle: ReturnType<typeof createMockStyle>;
let bodyStyle: ReturnType<typeof createMockStyle>;
let scrollCalls: Array<[number, number]>;
let mockScrollY = 0;

beforeEach(() => {
  htmlStyle = createMockStyle({ scrollBehavior: "smooth" });
  bodyStyle = createMockStyle({ paddingRight: "" });
  scrollCalls = [];
  mockScrollY = 320;

  Object.defineProperty(globalThis, "document", {
    configurable: true,
    value: {
      documentElement: {
        clientWidth: 390,
        style: htmlStyle,
      },
      body: {
        style: bodyStyle,
      },
    },
  });

  Object.defineProperty(globalThis, "window", {
    configurable: true,
    value: {
      innerWidth: 390,
      scrollX: 0,
      get scrollY() {
        return mockScrollY;
      },
      getComputedStyle: () => ({ paddingRight: "0px" }),
      scrollTo: (x: number, y: number) => {
        scrollCalls.push([x, y]);
      },
    },
  });
});

afterEach(() => {
  if (previousWindow) Object.defineProperty(globalThis, "window", previousWindow);
  else Reflect.deleteProperty(globalThis, "window");
  if (previousDocument)
    Object.defineProperty(globalThis, "document", previousDocument);
  else Reflect.deleteProperty(globalThis, "document");
});

describe("acquireBodyScrollLock", () => {
  test("locks html and body at current scroll position and restores cleanly on release", () => {
    const release = acquireBodyScrollLock();

    expect(htmlStyle.overflow).toBe("hidden");
    expect(htmlStyle.overscrollBehavior).toBe("none");
    expect(htmlStyle.scrollBehavior).toBe("auto");
    expect(bodyStyle.overflow).toBe("hidden");
    expect(bodyStyle.position).toBe("fixed");
    expect(bodyStyle.top).toBe("-320px");
    expect(bodyStyle.width).toBe("100%");

    release();

    expect(htmlStyle.overflow).toBe("");
    expect(htmlStyle.overscrollBehavior).toBe("");
    expect(htmlStyle.scrollBehavior).toBe("smooth");
    expect(bodyStyle.overflow).toBe("");
    expect(bodyStyle.position).toBe("");
    expect(bodyStyle.top).toBe("");
    expect(scrollCalls).toEqual([[0, 320]]);
  });

  test("supports overlapping locks and idempotent release calls", () => {
    const releaseFirst = acquireBodyScrollLock();
    const releaseSecond = acquireBodyScrollLock();

    releaseFirst();
    releaseFirst(); // idempotent
    expect(bodyStyle.position).toBe("fixed");
    expect(scrollCalls).toEqual([]);

    releaseSecond();
    expect(bodyStyle.position).toBe("");
    expect(scrollCalls).toEqual([[0, 320]]);
  });
});
