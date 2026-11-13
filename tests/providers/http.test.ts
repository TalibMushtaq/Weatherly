import { describe, it, expect, beforeEach, afterEach, vi } from "vitest";
import { fetchJson, ProviderHttpError } from "@/lib/providers/http";
import { resetConfigForTests } from "@/lib/config/env";

describe("fetchJson", () => {
  const originalFetch = globalThis.fetch;

  beforeEach(() => {
    vi.stubEnv("PROVIDER_RETRY_ATTEMPTS", "1");
    vi.stubEnv("PROVIDER_RETRY_BASE_MS", "0");
    resetConfigForTests();
  });

  afterEach(() => {
    globalThis.fetch = originalFetch;
    vi.unstubAllEnvs();
    resetConfigForTests();
  });

  it("retries a retryable status and returns the eventual body", async () => {
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce({ ok: false, status: 503 })
      .mockResolvedValueOnce({ ok: true, json: async () => ({ value: 42 }) });
    globalThis.fetch = fetchMock;

    const result = await fetchJson<{ value: number }>("https://example.test/data", {
      provider: "Test",
    });

    expect(result.value).toBe(42);
    expect(fetchMock).toHaveBeenCalledTimes(2);
  });

  it("does not retry a non-retryable status", async () => {
    const fetchMock = vi.fn().mockResolvedValue({ ok: false, status: 401 });
    globalThis.fetch = fetchMock;

    await expect(
      fetchJson("https://example.test/data", { provider: "Test" })
    ).rejects.toThrow(/401/);
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it("retries a network TypeError", async () => {
    const fetchMock = vi
      .fn()
      .mockRejectedValueOnce(new TypeError("fetch failed"))
      .mockResolvedValueOnce({ ok: true, json: async () => ({ ok: true }) });
    globalThis.fetch = fetchMock;

    const result = await fetchJson<{ ok: boolean }>("https://example.test/data", {
      provider: "Test",
    });

    expect(result.ok).toBe(true);
    expect(fetchMock).toHaveBeenCalledTimes(2);
  });

  it("never includes API keys from the request URL in error messages", async () => {
    globalThis.fetch = vi.fn().mockResolvedValue({ ok: false, status: 401 });

    const error = await fetchJson("https://api.example.test/data?appid=super-secret-key", {
      provider: "Test",
    }).catch((err: unknown) => err);

    expect(error).toBeInstanceOf(ProviderHttpError);
    expect(String((error as Error).message)).not.toContain("super-secret-key");
    expect(String((error as Error).message)).not.toContain("appid");
  });
});
