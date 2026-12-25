// Runs only in the isolated profile created by check-library.ts.
(() => {
  const send = window.fetch.bind(window);
  const layoutObservers = new Set();
  const NativeResizeObserver = window.ResizeObserver;
  window.ResizeObserver = class extends NativeResizeObserver {
    observe(target, options) {
      if (target.matches(".library-content-wrap")) layoutObservers.add(this);
      super.observe(target, options);
    }
    disconnect() {
      layoutObservers.delete(this);
      super.disconnect();
    }
  };
  const session = "lateron.website.session.v1";
  const config = "lateron.reader.ai.config.v1";
  const historyKey = "lateron.reader.ai.history.v1";
  const key = `s1:${"0".repeat(64)}`;
  const markdown = Array.from(
    { length: 120 },
    (_, i) => `Paragraph ${i} with words.`,
  ).join("\n\n");
  const article = {
    entry: {
      id: "example",
      title: "Test",
      author: "Author",
      canonical_url: "https://example.org/",
      is_read: true,
      saved_at: 1700000000,
      summary: "",
    },
    content: { body_key: key, result_json: "{}" },
    marks: [
      {
        id: "first",
        quote: "Paragraph",
        color: "purple",
        style: "underline",
        has_highlight: true,
        note: "first only",
        anchors_json: JSON.stringify([
          { block: 0, text: "Paragraph 0 with words. ", start: 0, end: 9 },
        ]),
      },
    ],
  };
  const mutableArticle = {
    ...article,
    entry: {
      ...article.entry,
      id: "mutable",
      title: "Mutable body",
      saved_at: 1699999999,
    },
    content: { body_key: "mutable-body", result_json: "{}" },
  };
  const operations = [];
  let slowSnapshot = false;
  let failSnapshot = false;
  let failBody = false;
  let pendingCompletion;
  let snapshots = 0,
    bodies = 0,
    events,
    blockWrites = false,
    changes = 0;
  const errors = [];
  addEventListener("error", (e) => errors.push(e.message));
  addEventListener("unhandledrejection", (e) => errors.push(String(e.reason)));
  localStorage.setItem(session, "first");
  localStorage.setItem(config, JSON.stringify({ apiKey: "unassigned" }));
  const store = Storage.prototype.setItem;
  Storage.prototype.setItem = function (k, v) {
    if (blockWrites && k.startsWith("lateron.reader.ai."))
      throw new DOMException("Full", "QuotaExceededError");
    store.call(this, k, v);
  };
  addEventListener("lateron-ai-config-change", () => changes++);
  window.fetch = async (url, options) => {
    const id = localStorage.getItem(session);
    const endpoint = String(url).split("/").pop();
    switch (endpoint) {
      case "get-session":
        return Response.json({
          user: { id, email: `${id}@example.org` },
          session: { id },
        });
      case "memberships":
        return Response.json({ data: { userId: id, memberships: [] } });
      case "events":
        return new Response(
          new ReadableStream({
            start(c) {
              events = c;
            },
          }),
        );
      case "extension": {
        const { operation } = JSON.parse(options.body);
        if (operation) {
          operations.push({ ...operation, keepalive: options.keepalive, id });
          return Response.json({ changed: true });
        }
        snapshots++;
        if (slowSnapshot) await wait(200);
        if (failSnapshot)
          return Response.json({ message: "Refresh failed" }, { status: 503 });
        return Response.json({
          version: "1",
          articles: [article, mutableArticle],
        });
      }
      case "get": {
        bodies++;
        if (failBody)
          return Response.json(
            { message: "Body refresh failed" },
            { status: 503 },
          );
        return Response.json({ key: JSON.parse(options.body).key, markdown });
      }
      case "completions":
        if (pendingCompletion) {
          pendingCompletion.signal = options.signal;
          return new Response(
            new ReadableStream({
              start(controller) {
                pendingCompletion.controller = controller;
              },
            }),
            { headers: { "content-type": "text/event-stream" } },
          );
        }
        return new Response(
          'data: {"choices":[{"delta":{"content":"hello"}}]}\n\ndata: [DONE]\n\n',
          { headers: { "content-type": "text/event-stream" } },
        );
      default:
        throw new Error(`Unexpected request: ${endpoint}`);
    }
  };
  const $ = (selector) => document.querySelector(selector);
  const wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
  const checks = [];
  const assert = (ok, name) => {
    if (!ok) throw new Error(name);
    checks.push(name);
  };
  async function until(read, name) {
    for (let i = 0; i < 200; i++) {
      const result = read();
      if (result) return result;
      await wait(20);
    }
    throw new Error(`Missing ${name}`);
  }
  const find = (selector) => until(() => $(selector), selector);
  async function click(selector) {
    (await find(selector)).click();
    await wait(35);
  }
  const press = (key, shiftKey = false) =>
    document.activeElement.dispatchEvent(
      new KeyboardEvent("keydown", {
        key,
        shiftKey,
        bubbles: true,
        cancelable: true,
      }),
    );
  async function settings() {
    if (innerWidth <= 1024) await click(".library-mobile-open");
    await click(".library-account-card");
    await click(".library-account-menu-item");
    await find(".preferences-modal");
    await click("#preferences-ai");
    return await find(".ai-key-input input");
  }
  async function run() {
    await find(".library-item-title-btn");
    await until(() => events, "event listener");
    events.enqueue(new TextEncoder().encode("event: update\n\n".repeat(6)));
    await until(() => snapshots >= 2, "refresh");
    await wait(100);
    assert(snapshots === 2 && bodies === 0, "batched refresh");
    slowSnapshot = true;
    const notify = () =>
      events.enqueue(new TextEncoder().encode("event: update\n\n"));
    notify();
    await until(() => snapshots === 3, "in-flight refresh");
    slowSnapshot = false;
    notify();
    notify();
    await until(() => snapshots === 4, "follow-up refresh");
    await wait(120);
    assert(snapshots === 4 && bodies === 0, "refresh during load");
    await click(".library-view-toggle button:last-child");
    await find(".library-list");
    assert(
      layoutObservers.size === 0 && !$(".library-masonry"),
      "list skips grid observation",
    );
    assert(
      document.querySelectorAll(".library-item-title-btn").length === 2,
      "list preserves articles",
    );
    await click(".library-view-toggle button:first-child");
    await find(".library-masonry");
    await until(() => layoutObservers.size === 1, "grid observation restored");
    assert(
      document.querySelectorAll(".library-item-title-btn").length === 2,
      "grid restores articles",
    );
    if (innerWidth <= 1024) await click(".library-mobile-open");
    await click(".library-account-card");
    await click(".library-account-menu-item");
    const modal = await find(".preferences-modal");
    assert(modal.contains(document.activeElement), "initial focus");
    press("ArrowRight");
    await wait(25);
    assert(
      document.activeElement.id === "preferences-library",
      "keyboard tabs",
    );
    await click("#preferences-reading");
    await click(".reader-stepper button:last-child");
    assert($(".reader-stepper-value").textContent === "18px", "appearance");
    await click("#preferences-ai");
    const input = await find(".ai-key-input input");
    assert(input.value === "", "legacy key hidden");
    Object.getOwnPropertyDescriptor(
      HTMLInputElement.prototype,
      "value",
    ).set.call(input, "mock");
    input.dispatchEvent(new Event("input", { bubbles: true }));
    await wait(25);
    blockWrites = true;
    await click(".preferences-ai-actions .cta-primary");
    assert(
      changes === 0 &&
        $(".preferences-ai [role=alert]") &&
        input.value === "mock",
      "failed save retains draft",
    );
    blockWrites = false;
    await click(".preferences-ai-actions .cta-primary");
    assert(
      changes === 1 &&
        JSON.parse(localStorage.getItem(config + ":first")).apiKey === "mock",
      "retry save",
    );
    $(".preferences-ai-actions .cta-primary").focus();
    press("Tab");
    assert(
      modal.contains(document.activeElement) &&
        document.activeElement !== $(".preferences-ai-actions .cta-primary"),
      "focus loop",
    );
    press("Escape");
    await wait(60);
    assert(!$(".preferences-modal"), "close dialog");
    assert(
      document.activeElement.matches(
        innerWidth <= 1024 ? ".library-mobile-open" : ".library-account-card",
      ),
      "focus restored",
    );
    await click(".library-item-title-btn");
    const scroll = await find(".reader-scroll");
    await document.fonts.ready;
    await find(".reader-hl-underline");
    assert(bodies === 1, "on-demand body fetch");
    assert(
      getComputedStyle($(".reader-markdown"))
        .getPropertyValue("--reader-size")
        .trim() === "18px",
      "reading preference retained",
    );
    const p = document.querySelectorAll(".reader-block p")[1];
    const rect = p.getBoundingClientRect();
    p.dispatchEvent(
      new PointerEvent("pointerdown", {
        bubbles: true,
        detail: 2,
        pointerType: "mouse",
        clientX: rect.left + 10,
        clientY: rect.top + 12,
      }),
    );
    await find(".selection-actions");
    assert(
      !$(".selection-thought-preview") &&
        !$(".selection-action-btn.is-destructive"),
      "repeated quote",
    );
    await click(".selection-action-btn[aria-pressed]");
    assert(
      (await find(".selection-translate-text")).textContent.trim() === "hello",
      "translation",
    );
    await click(".selection-translate-foot-btn:nth-child(2)");
    const draft = await find(".composer textarea");
    assert(
      draft.value === "hello" && document.activeElement === draft,
      "translation draft focus",
    );
    failSnapshot = true;
    notify();
    await find(".library-banner-notice");
    failSnapshot = false;
    await click(".library-banner-notice button");
    await until(() => !$(".library-banner-notice"), "recovery");
    assert(bodies === 1, "cached body survives refresh");
    assert(
      draft.isConnected && draft.value === "hello",
      "draft survives failed refresh",
    );
    press("Escape");
    await wait(60);
    assert(!$(".composer textarea"), "close composer");
    p.dispatchEvent(
      new PointerEvent("pointerdown", {
        bubbles: true,
        detail: 2,
        pointerType: "mouse",
        clientX: rect.left + 10,
        clientY: rect.top + 12,
      }),
    );
    await find(".selection-actions");
    await click(".selection-action-btn");
    assert(
      operations.at(-1)?.type === "highlight" &&
        operations.at(-1).anchors[0].block === 2,
      "second anchor",
    );
    press("Escape");
    await wait(80);
    await click(
      innerWidth <= 1024
        ? ".reader-mobile-dock button:nth-last-child(2)"
        : ".reader-toolbar-actions > button[aria-expanded]",
    );
    await find(".ai-quick-chip");
    blockWrites = true;
    await click(".ai-quick-chip");
    await find(".ai-md");
    assert(
      $(".ai-composer-notice[role=alert]") &&
        !localStorage.getItem(historyKey + ":first"),
      "history error",
    );
    blockWrites = false;
    await click(".ai-msg-actions button:last-child");
    await until(
      () =>
        JSON.parse(
          localStorage.getItem(historyKey + ":first"),
        )?.[0].messages.at(-1).content === "hello",
      "stored chat",
    );
    assert(!$(".ai-composer-notice"), "history retry");
    pendingCompletion = {};
    await click(".ai-msg-actions button:last-child");
    await find(".ai-send-btn.is-stop");
    const delta = (content) =>
      pendingCompletion.controller.enqueue(
        new TextEncoder().encode(
          `data: ${JSON.stringify({ choices: [{ delta: { content } }] })}\n\n`,
        ),
      );
    delta("partial");
    await find(".ai-md");
    await click(".ai-send-btn.is-stop");
    delta("late");
    pendingCompletion.controller.close();
    await wait(50);
    assert(
      pendingCompletion.signal.aborted &&
        JSON.parse(localStorage.getItem(historyKey + ":first"))[0].messages.at(
          -1,
        ).content === "partial",
      "stop flushes partial response",
    );
    press("Escape");
    await wait(80);
    scroll.scrollTop = (scroll.scrollHeight - scroll.clientHeight) * 0.4;
    await wait(80);
    window.dispatchEvent(new Event("pagehide"));
    assert(
      operations.at(-1)?.keepalive && operations.at(-1).progress > 0.39,
      "pagehide progress",
    );
    scroll.scrollTop = (scroll.scrollHeight - scroll.clientHeight) * 0.8;
    await wait(80);
    await click(".reader-toolbar-left button");
    await find(".library-item-title-btn");
    assert(
      $(".library-masonry") && layoutObservers.size === 1,
      "reader return restores grid",
    );
    const positions = operations.filter((o) => o.type === "position");
    assert(
      positions.length === 2 &&
        positions[1].progress > 0.79 &&
        positions[1].block > 100,
      "quick exit progress",
    );
    const mutableCard = [
      ...document.querySelectorAll(".library-item-title-btn"),
    ].find((button) => button.textContent === "Mutable body");
    assert(mutableCard, "mutable article listed");
    mutableCard.click();
    const mutableScroll = await find(".reader-scroll");
    const cachedMarkdown = await find(".reader-markdown");
    const cachedHighlight = await find(".reader-hl-underline");
    mutableScroll.scrollTop =
      (mutableScroll.scrollHeight - mutableScroll.clientHeight) * 0.2;
    await wait(80);
    const cachedTop = mutableScroll.scrollTop;
    const cachedMaxScroll = mutableScroll.scrollHeight - mutableScroll.clientHeight;
    const cachedProgress = cachedTop / cachedMaxScroll;
    const readingAnchor = [...cachedMarkdown.querySelectorAll("p")].find(
      (paragraph) =>
        paragraph.getBoundingClientRect().top >=
        mutableScroll.getBoundingClientRect().top + 8,
    );
    assert(readingAnchor, "visible reading anchor");
    const cachedAnchorTop = readingAnchor.getBoundingClientRect().top;
    const positionPreserved = () =>
      mutableScroll.scrollTop > 0 &&
      readingAnchor.isConnected &&
      Math.abs(readingAnchor.getBoundingClientRect().top - cachedAnchorTop) < 2;
    failBody = true;
    window.dispatchEvent(new Event("offline"));
    window.dispatchEvent(new Event("online"));
    await find(".reader-body-error");
    assert(
      cachedMarkdown.isConnected &&
        cachedHighlight.isConnected &&
        cachedMarkdown.textContent.includes("Paragraph 119") &&
        positionPreserved(),
      `body refetch failure preserves text, marks and reading anchor: ${JSON.stringify({ markdownConnected: cachedMarkdown.isConnected, highlightConnected: cachedHighlight.isConnected, cachedTop, actualTop: mutableScroll.scrollTop, cachedAnchorTop, actualAnchorTop: readingAnchor.getBoundingClientRect().top })}`,
    );
    const savedDuringFailure = await until(
      () => operations.findLast((operation) => operation.entry === "mutable" && operation.type === "position"),
      "reading progress submitted during body failure",
    );
    assert(
      Math.abs(savedDuringFailure.progress - cachedProgress) < 0.000001,
      `body failure preserves persisted progress: ${JSON.stringify({ expected: cachedProgress, saved: savedDuringFailure.progress })}`,
    );
    assert(mutableScroll.scrollHeight - mutableScroll.clientHeight === cachedMaxScroll, "body notice does not change reading geometry");
    failBody = false;
    await click(".reader-body-error button");
    await until(() => !$(".reader-body-error"), "body retry recovery");
    assert(
      cachedMarkdown.isConnected && positionPreserved(),
      "body retry keeps reader and reading anchor",
    );
    await click(".reader-toolbar-left button");
    await find(".library-item-title-btn");
    localStorage.setItem(session, "second");
    window.dispatchEvent(new StorageEvent("storage", { key: session }));
    await until(
      () => $(".library-account-card")?.title === "second@example.org",
      "second account",
    );
    assert(
      (await settings()).value === "" &&
        JSON.parse(localStorage.getItem(config)).apiKey === "unassigned",
      "account switch",
    );
    assert(errors.length === 0, "runtime errors: " + errors.join(","));
  }
  addEventListener("load", async () => {
    let failure;
    try {
      await run();
    } catch (error) {
      failure = error.stack;
    }
    await send("/result", {
      method: "POST",
      body: JSON.stringify({ ok: !failure, checks, failure, errors }),
    });
  });
})();
