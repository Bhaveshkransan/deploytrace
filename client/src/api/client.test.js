import { afterEach, describe, expect, it, vi } from "vitest";
import { ApiError, apiRequest } from "./client.js";

afterEach(() => {
  vi.unstubAllGlobals();
});

describe("API client", () => {
  it("sends cookie credentials and returns the standard data envelope", async () => {
    const fetch = vi.fn().mockResolvedValue({
      ok: true,
      status: 200,
      text: async () => JSON.stringify({ data: { user: { name: "Ari" } } }),
    });
    vi.stubGlobal("fetch", fetch);

    await expect(
      apiRequest("/auth/login", {
        method: "POST",
        body: { email: "ari@example.test", password: "secure-password" },
      }),
    ).resolves.toEqual({ user: { name: "Ari" } });

    expect(fetch).toHaveBeenCalledWith(
      expect.stringMatching(/\/api\/auth\/login$/),
      expect.objectContaining({
        method: "POST",
        credentials: "include",
        body: JSON.stringify({
          email: "ari@example.test",
          password: "secure-password",
        }),
      }),
    );
  });

  it("preserves structured API errors for the user interface", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue({
        ok: false,
        status: 401,
        text: async () =>
          JSON.stringify({
            error: {
              code: "INVALID_CREDENTIALS",
              message: "Email or password is incorrect.",
              details: [],
            },
          }),
      }),
    );

    await expect(apiRequest("/auth/login")).rejects.toMatchObject({
      name: "ApiError",
      status: 401,
      code: "INVALID_CREDENTIALS",
      message: "Email or password is incorrect.",
    });
    expect(ApiError).toBeTypeOf("function");
  });
});
