import { afterEach, beforeEach, expect, test } from "bun:test";
import { ApiError } from "../src/lib/api";
import { getSessionToken, setSessionToken } from "../src/features/auth/session";
import {
  authCompletionDestination,
  decideExtensionLogin,
  extensionErrorMessage,
  reviewExtensionLogin,
  validateExtensionCode,
} from "../src/features/extension-login/api";

const code = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
const originalFetch = globalThis.fetch;
const originalWindow = Object.getOwnPropertyDescriptor(globalThis, "window");
let response: Response;
const calls: { path: string; init: RequestInit }[] = [];
const review = {
  userCode: code,
  clientName: "Lateron 浏览器扩展",
  status: "pending",
  expiresAt: "2027-01-01T00:00:00Z",
};
beforeEach(() => {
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
    value: { localStorage: provider, sessionStorage: provider },
  });
  setSessionToken("website-only-token");
  calls.length = 0;
  response = Response.json({ data: review });
  globalThis.fetch = (async (
    input: string | URL | Request,
    init?: RequestInit,
  ) => {
    calls.push({ path: String(input), init: init ?? {} });
    return response.clone();
  }) as typeof fetch;
});
afterEach(() => {
  setSessionToken(null);
  globalThis.fetch = originalFetch;
  if (originalWindow)
    Object.defineProperty(globalThis, "window", originalWindow);
  else Reflect.deleteProperty(globalThis, "window");
});

test("严格接受32位授权码，不进行修剪或大小写转换", () => {
  expect(validateExtensionCode(code)).toBe(code);
  for (const invalid of [
    undefined,
    null,
    [code],
    123,
    "",
    code.slice(1),
    code + "A",
    code.toLowerCase(),
    " " + code,
    code + "\n",
    "I".repeat(32),
    "O".repeat(32),
    "0".repeat(32),
    "1".repeat(32),
  ])
    expect(validateExtensionCode(invalid)).toBeUndefined();
});
test("登录仅返回固定授权页面，正常登录保持账号页面", () => {
  expect(authCompletionDestination(code)).toEqual({
    to: "/extension-authorize",
    search: { user_code: code },
  });
  for (const invalid of [
    undefined,
    "https://example.com",
    "//example.com",
    "/account",
    code + "&token=secret",
  ])
    expect(authCompletionDestination(invalid)).toEqual({ to: "/account" });
  expect(JSON.stringify(authCompletionDestination(code))).not.toContain(
    "token",
  );
});
test("查看请求仅向同源API发送本人Bearer和授权码，不批准", async () => {
  expect(await reviewExtensionLogin(code)).toEqual(review);
  expect(calls).toHaveLength(1);
  expect(calls[0].path).toBe("/api/v1/account/extension-login/review");
  expect(calls[0].init.method).toBe("POST");
  expect(calls[0].init.headers).toMatchObject({
    Authorization: "Bearer website-only-token",
  });
  expect(JSON.parse(String(calls[0].init.body))).toEqual({ userCode: code });
  expect(calls[0].init.credentials).toBe("omit");
  expect(calls[0].init.cache).toBe("no-store");
});
for (const decision of ["approve", "deny"] as const) {
  test(`显式${decision}只提交授权码，不返回或转交官网token`, async () => {
    const status = decision === "approve" ? "approved" : "denied";
    response = Response.json({ data: { status } });
    expect(await decideExtensionLogin(code, decision)).toBe(status);
    expect(calls[0].path).toBe(`/api/v1/account/extension-login/${decision}`);
    expect(JSON.parse(String(calls[0].init.body))).toEqual({ userCode: code });
    expect(getSessionToken()).toBe("website-only-token");
  });
}
test("无效码和未登录不访问网络", async () => {
  await expect(reviewExtensionLogin("invalid")).rejects.toMatchObject({
    code: "EXTENSION_LOGIN_INVALID",
  });
  await expect(
    decideExtensionLogin("invalid", "approve"),
  ).rejects.toMatchObject({ code: "EXTENSION_LOGIN_INVALID" });
  setSessionToken(null);
  await expect(reviewExtensionLogin(code)).rejects.toMatchObject({
    status: 401,
  });
  expect(calls).toHaveLength(0);
});
for (const invalid of [
  null,
  {},
  { ...review, userCode: "A".repeat(32) },
  { ...review, clientName: "" },
  { ...review, status: "other" },
  { ...review, expiresAt: "invalid" },
]) {
  test(`拒绝不可信查看响应：${JSON.stringify(invalid)}`, async () => {
    response = Response.json({ data: invalid });
    await expect(reviewExtensionLogin(code)).rejects.toMatchObject({
      code: "INVALID_RESPONSE",
    });
  });
}
test("批准不能把待处理或拒绝响应当作成功", async () => {
  for (const status of ["pending", "denied", undefined]) {
    response = Response.json({ data: { status } });
    await expect(decideExtensionLogin(code, "approve")).rejects.toMatchObject({
      code: "INVALID_RESPONSE",
    });
  }
});
for (const [errorCode, status] of [
  ["EXTENSION_LOGIN_INVALID", 404],
  ["EXTENSION_LOGIN_EXPIRED", 410],
  ["EXTENSION_LOGIN_CLAIMED", 403],
  ["EXTENSION_LOGIN_DENIED", 403],
  ["EXTENSION_LOGIN_APPROVAL_INVALID", 403],
  ["EXTENSION_LOGIN_PROCESSED", 409],
  ["RATE_LIMITED", 429],
  ["UNAUTHORIZED", 401],
  ["FORBIDDEN", 403],
] as const) {
  test(`错误${errorCode}保留语义，无自动重试或确认`, async () => {
    response = Response.json(
      { error: { code: errorCode, message: "private server details" } },
      { status, headers: { "Retry-After": "30" } },
    );
    try {
      await reviewExtensionLogin(code);
      throw new Error("expected failure");
    } catch (failure) {
      expect(failure).toBeInstanceOf(ApiError);
      expect(failure).toMatchObject({
        code: errorCode,
        status,
        retryAfter: 30,
      });
      expect(extensionErrorMessage(failure)).not.toContain(
        "private server details",
      );
    }
    expect(calls).toHaveLength(1);
  });
}
test("网络失败不重试决定，取消信号保留", async () => {
  globalThis.fetch = (async () => {
    throw new Error("private details");
  }) as typeof fetch;
  await expect(decideExtensionLogin(code, "approve")).rejects.toMatchObject({
    code: "NETWORK_ERROR",
  });
  const controller = new AbortController();
  const reason = new Error("cancelled");
  controller.abort(reason);
  await expect(reviewExtensionLogin(code, controller.signal)).rejects.toBe(
    reason,
  );
  expect(extensionErrorMessage(new Error("private details"))).not.toContain(
    "private details",
  );
});
test("页面静态配置保持隐私、显式决定和本地化静态发布", async () => {
  const root = new URL("../", import.meta.url);
  const route = await Bun.file(
    new URL("src/routes/extension-authorize.tsx", root),
  ).text();
  const ui = await Bun.file(
    new URL("src/features/extension-login/ExtensionAuthorization.tsx", root),
  ).text();
  const vite = await Bun.file(new URL("vite.config.ts", root)).text();
  expect(route).toContain('content: "no-referrer"');
  expect(route).toContain('content: "noindex, nofollow"');
  expect(route).toContain('key={`${token ?? ""}:${user_code ?? ""}`}');
  expect(ui).toContain('onClick={() => void decide("approve")}');
  expect(ui).toContain('onClick={() => void decide("deny")}');
  expect(ui).toContain("getSessionToken() === token");
  expect(ui).toContain("controller.current?.abort()");
  expect(ui).not.toContain("postMessage");
  expect(vite).toContain('"/extension-authorize"');
  expect(vite).toContain("LOCALES.flatMap");
});
