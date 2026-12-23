import { afterEach, beforeEach, describe, expect, test } from "bun:test";
import { ApiError, apiRequest, errorMessage } from "../src/lib/api";
import {
  getSessionEmail,
  getSessionToken,
  setSessionEmail,
  setSessionToken,
  subscribeSession,
} from "../src/features/auth/session";
import {
  confirmPasswordReset,
  getAccountSession,
  requestPasswordReset,
  requestRegistration,
  resendRegistration,
  signIn,
  signOut,
  verifyRegistration,
} from "../src/features/auth/api";
import {
  changePassword,
  confirmEmailChange,
  currentMembership,
  formatAccountDate,
  formatPoints,
  getAiPoints,
  getMemberships,
  redeemMembership,
  requestEmailChange,
} from "../src/features/account/api";

const originalFetch = globalThis.fetch;
const originalWindow = Object.getOwnPropertyDescriptor(globalThis, "window");
const calls: Array<{ path: string; init: RequestInit }> = [];
let storage: Map<string, string>;
let response: Response;

beforeEach(() => {
  calls.length = 0;
  storage = new Map();
  const createMockStorage = (backing: Map<string, string>) => ({
    getItem: (key: string) => backing.get(key) ?? null,
    setItem: (key: string, value: string) => {
      backing.set(key, value);
    },
    removeItem: (key: string) => {
      backing.delete(key);
    },
  });
  const legacySessionStorage = new Map<string, string>();
  Object.defineProperty(globalThis, "window", {
    configurable: true,
    value: {
      location: new URL("https://example.org/en/account"),
      localStorage: createMockStorage(storage),
      sessionStorage: createMockStorage(legacySessionStorage),
    },
  });
  setSessionToken(null);
  response = Response.json({ data: {} });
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
const lastBody = () => JSON.parse(String(calls.at(-1)!.init.body));
const delivery = { expiresAt: "2026-12-17T14:10:00Z", resendAfter: 60 };

describe("website API transport", () => {
  test("authenticated requests use the signed Bearer, omit cookies and disable caches", async () => {
    setSessionToken("signed-token");
    await apiRequest("/api/v1/account/memberships", { authenticated: true });
    expect(calls[0].init.headers).toMatchObject({
      Authorization: "Bearer signed-token",
    });
    expect(calls[0].init.credentials).toBe("omit");
    expect(calls[0].init.cache).toBe("no-store");
    expect(calls[0].init.signal).toBeInstanceOf(AbortSignal);
  });
  test("protected requests never run without a session", async () => {
    await expect(getMemberships()).rejects.toMatchObject({
      status: 401,
      code: "UNAUTHORIZED",
    });
    expect(calls).toHaveLength(0);
  });
  test("tokens are never sent to public endpoints or arbitrary origins", async () => {
    setSessionToken("signed-token");
    await apiRequest("/api/v1/auth/password-reset/request", {
      method: "POST",
      body: { email: "reader@example.com" },
    });
    expect(calls[0].init.headers).not.toHaveProperty("Authorization");
    await expect(apiRequest("https://example.com/api")).rejects.toThrow("同源");
  });
  test("business and native auth errors preserve code and retry delay without retrying", async () => {
    response = Response.json(
      { error: { code: "RATE_LIMITED", message: "请求过于频繁。" } },
      { status: 429, headers: { "Retry-After": "60" } },
    );
    try {
      await apiRequest("/api/v1/auth/register");
      throw new Error("Expected rejection");
    } catch (error) {
      expect(error).toBeInstanceOf(ApiError);
      expect(error).toMatchObject({ code: "RATE_LIMITED", retryAfter: 60 });
      expect(errorMessage(error)).toContain("60 秒");
    }
    expect(calls).toHaveLength(1);
    response = Response.json(
      { code: "INVALID_EMAIL_OR_PASSWORD", message: "邮箱或密码不正确。" },
      { status: 401 },
    );
    await expect(
      signIn("reader@example.com", "password123"),
    ).rejects.toMatchObject({ code: "INVALID_EMAIL_OR_PASSWORD" });
  });
  test("an expired session is cleared, but a late old-session response cannot clear a new login", async () => {
    setSessionToken("old-token");
    response = Response.json(
      { error: { code: "UNAUTHORIZED", message: "请先登录。" } },
      { status: 401 },
    );
    await expect(getMemberships()).rejects.toMatchObject({ status: 401 });
    expect(getSessionToken()).toBeNull();
    setSessionToken("old-token");
    globalThis.fetch = (async () => {
      setSessionToken("new-token");
      return response;
    }) as typeof fetch;
    await expect(getMemberships()).rejects.toMatchObject({ status: 401 });
    expect(getSessionToken()).toBe("new-token");
  });
  test("HTML from a missing proxy and network failures are not treated as successful submissions", async () => {
    response = new Response("<!doctype html><html>Website</html>", {
      headers: { "Content-Type": "text/html" },
    });
    await expect(
      requestRegistration("reader@example.com", "password123"),
    ).rejects.toMatchObject({ code: "INVALID_RESPONSE" });
    globalThis.fetch = (async () => {
      throw new Error("private backend details");
    }) as typeof fetch;
    await expect(
      requestRegistration("reader@example.com", "password123"),
    ).rejects.toMatchObject({ code: "NETWORK_ERROR" });
  });
  test("query cancellation is propagated rather than shown as a network failure", async () => {
    const controller = new AbortController();
    const reason = new Error("cancelled");
    controller.abort(reason);
    globalThis.fetch = (async () => {
      throw reason;
    }) as typeof fetch;
    await expect(
      apiRequest("/api/auth/get-session", { signal: controller.signal }),
    ).rejects.toBe(reason);
  });
  test("cancellation during body consumption keeps the caller's reason", async () => {
    const controller = new AbortController();
    const reason = new Error("cancelled while reading");
    globalThis.fetch = (async () => {
      const result = Response.json({});
      result.json = async () => {
        controller.abort(reason);
        throw reason;
      };
      return result;
    }) as typeof fetch;
    await expect(
      apiRequest("/api/auth/get-session", { signal: controller.signal }),
    ).rejects.toBe(reason);
  });
});

describe("authentication contracts", () => {
  test("login saves the signed response header, never the native raw body token", async () => {
    response = Response.json(
      { token: "raw-token", user: { id: "u1" } },
      { headers: { "set-auth-token": "signed-token" } },
    );
    expect(await signIn(" Reader@Example.COM ", " password123 ")).toBe(
      "signed-token",
    );
    expect(calls[0].path).toBe("/api/auth/sign-in/email");
    expect(lastBody()).toEqual({
      email: "reader@example.com",
      password: " password123 ",
      rememberMe: false,
    });
    response = Response.json({ token: "raw-token" });
    await expect(
      signIn("reader@example.com", "password123"),
    ).rejects.toMatchObject({ code: "AUTH_TOKEN_MISSING" });
  });
  test("registration sends the password only to request and confirmation, not resend", async () => {
    response = Response.json({ data: delivery });
    expect(
      await requestRegistration(" Reader@Example.COM ", " password123 "),
    ).toEqual(delivery);
    expect(lastBody()).toEqual({
      email: "reader@example.com",
      password: " password123 ",
    });
    await resendRegistration("Reader@Example.COM");
    expect(calls.at(-1)!.path).toBe("/api/v1/auth/resend");
    expect(lastBody()).toEqual({ email: "reader@example.com" });
    response = Response.json({ data: { token: "signed-registration-token" } });
    expect(
      await verifyRegistration("Reader@Example.COM", "012345", " password123 "),
    ).toBe("signed-registration-token");
    expect(lastBody()).toEqual({
      email: "reader@example.com",
      otp: "012345",
      password: " password123 ",
    });
  });
  test("password reset uses the same request endpoint for resends and does not auto-login", async () => {
    response = Response.json({ data: delivery });
    expect(await requestPasswordReset(" Reader@Example.COM ")).toEqual(
      delivery,
    );
    expect(calls[0].path).toBe("/api/v1/auth/password-reset/request");
    response = Response.json({ data: { reset: true } });
    await confirmPasswordReset(
      "Reader@Example.COM",
      "012345",
      " new-password ",
    );
    expect(calls[1].path).toBe("/api/v1/auth/password-reset/confirm");
    expect(lastBody()).toEqual({
      email: "reader@example.com",
      otp: "012345",
      password: " new-password ",
    });
    expect(getSessionToken()).toBeNull();
  });
  test("session lookup treats null as expired and rejects malformed successful responses", async () => {
    setSessionToken("signed-token");
    response = Response.json({
      user: { id: "u1", email: "reader@example.com" },
      session: { id: "s1" },
    });
    expect((await getAccountSession()).user.id).toBe("u1");
    response = Response.json(null);
    await expect(getAccountSession()).rejects.toMatchObject({ status: 401 });
    expect(getSessionToken()).toBeNull();
    setSessionToken("signed-token");
    response = Response.json({ unexpected: true });
    await expect(getAccountSession()).rejects.toMatchObject({
      code: "INVALID_RESPONSE",
    });
    expect(getSessionToken()).toBe("signed-token");
  });
  test("logout calls the protected native sign-out endpoint", async () => {
    setSessionToken("signed-token");
    response = Response.json({ success: true });
    await signOut();
    expect(calls[0].path).toBe("/api/auth/sign-out");
    expect(lastBody()).toEqual({});
  });
});

describe("account management contracts", () => {
  beforeEach(() => setSessionToken("signed-token"));
  test("membership and AI values come from the actual account endpoints", async () => {
    const memberships = {
      userId: "u1",
      memberships: [{ plan: "pro", active: true, expiresAt: null }],
    };
    response = Response.json({ data: memberships });
    expect(await getMemberships()).toEqual(memberships);
    response = Response.json({
      data: { eligible: false, period: null, unitScale: 1000 },
    });
    expect(await getAiPoints()).toMatchObject({
      eligible: false,
      period: null,
    });
    expect(calls.map((call) => call.path)).toEqual([
      "/api/v1/account/memberships",
      "/api/v1/account/ai-points",
    ]);
  });
  test("redemption never retries or invents purchase endpoints", async () => {
    response = Response.json({
      data: { userId: "u1", memberships: [], replayed: true, codeId: "c1" },
    });
    expect((await redeemMembership(" FLN-TEST ")).replayed).toBe(true);
    expect(calls[0].path).toBe("/api/v1/account/memberships/redeem");
    expect(lastBody()).toEqual({ code: "FLN-TEST" });
  });
  test("password changes preserve exact passwords and never submit user IDs or revocation options", async () => {
    await changePassword(" current-password ", " new-password ");
    expect(calls[0].init.method).toBe("PATCH");
    expect(calls[0].path).toBe("/api/v1/account/password");
    expect(lastBody()).toEqual({
      currentPassword: " current-password ",
      newPassword: " new-password ",
    });
  });
  test("email change has separate request and confirmation with a leading-zero OTP", async () => {
    response = Response.json({
      data: { newEmail: "new@example.com", expiresAt: delivery.expiresAt },
    });
    expect((await requestEmailChange(" New@Example.COM ")).newEmail).toBe(
      "new@example.com",
    );
    expect(lastBody()).toEqual({ newEmail: "new@example.com" });
    response = Response.json({
      data: { id: "u1", email: "new@example.com", emailVerified: true },
    });
    expect(
      (await confirmEmailChange(" New@Example.COM ", "012345")).email,
    ).toBe("new@example.com");
    expect(calls[1].path).toBe("/api/v1/account/email-change/confirm");
    expect(lastBody()).toEqual({ newEmail: "new@example.com", otp: "012345" });
  });
  test("display selects actual active membership and converts server units, including reserved fractions", () => {
    expect(
      currentMembership({
        userId: "u1",
        memberships: [
          { plan: "pro", active: true, expiresAt: null },
          { plan: "pro_plus", active: true, expiresAt: "2027-01-01" },
        ],
      }),
    ).toEqual({ label: "Pro+", expiresAt: "2027-01-01" });
    expect(
      currentMembership({
        userId: "u1",
        memberships: [
          { plan: "pro_plus", active: false, expiresAt: "2026-01-01" },
        ],
      }).label,
    ).toBe("Free");
    expect(formatPoints(1234, 1000)).toBe("1.234");
    expect(formatAccountDate("2026-12-17T23:30:00Z")).toBe("2026/12/18");
  });
});

describe("browser session isolation", () => {
  for (const key of ["localStorage", "sessionStorage"] as const) {
    test(`blocked ${key} getter does not interrupt session notifications`, () => {
      const original = Object.getOwnPropertyDescriptor(window, key)!;
      if (key === "localStorage") {
        window.sessionStorage.setItem("lateron.website.session.v1", "legacy");
      }
      let notifications = 0;
      const unsubscribe = subscribeSession(() => notifications++);
      Object.defineProperty(window, key, {
        configurable: true,
        get() {
          throw new DOMException("blocked", "SecurityError");
        },
      });
      try {
        setSessionToken("signed-token", "reader@example.com");
        expect(getSessionToken()).toBe("signed-token");
        expect(getSessionEmail()).toBe("reader@example.com");
        setSessionToken(null);
        expect(getSessionToken()).toBeNull();
        expect(getSessionEmail()).toBeNull();
        expect(notifications).toBe(2);
        if (key === "localStorage") {
          expect(
            window.sessionStorage.getItem("lateron.website.session.v1"),
          ).toBeNull();
        }
      } finally {
        unsubscribe();
        Object.defineProperty(window, key, original);
      }
    });
  }
  test("persists session token and email in localStorage and clears both on sign-out", () => {
    setSessionToken("signed-token", "reader@example.com");
    expect(getSessionToken()).toBe("signed-token");
    expect(getSessionEmail()).toBe("reader@example.com");
    expect(storage.get("lateron.website.session.v1")).toBe("signed-token");
    expect(storage.get("lateron.website.session-email.v1")).toBe(
      "reader@example.com",
    );

    setSessionEmail("updated@example.com");
    expect(getSessionEmail()).toBe("updated@example.com");

    setSessionToken(null);
    expect(getSessionToken()).toBeNull();
    expect(getSessionEmail()).toBeNull();
    expect(storage.size).toBe(0);
  });
  test("storage failures fall back to memory and logout clears it", () => {
    window.localStorage.setItem = () => {
      throw new Error("blocked");
    };
    window.localStorage.removeItem = () => {
      throw new Error("blocked");
    };
    let notifications = 0;
    const unsubscribe = subscribeSession(() => {
      notifications++;
    });
    setSessionToken("signed-token", "reader@example.com");
    expect(getSessionToken()).toBe("signed-token");
    expect(getSessionEmail()).toBe("reader@example.com");
    expect(storage.size).toBe(0);
    setSessionToken(null);
    expect(getSessionToken()).toBeNull();
    expect(getSessionEmail()).toBeNull();
    expect(notifications).toBe(2);
    unsubscribe();
  });
  test("server rendering never reads or writes a browser session", () => {
    setSessionToken("signed-token", "reader@example.com");
    Reflect.deleteProperty(globalThis, "window");
    expect(getSessionToken()).toBeNull();
    expect(getSessionEmail()).toBeNull();
    setSessionToken("server-token", "server@example.com");
    expect(getSessionToken()).toBeNull();
    expect(getSessionEmail()).toBeNull();
  });
});
