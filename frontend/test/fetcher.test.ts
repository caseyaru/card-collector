import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { fetchJson, postJson } from "@/shared/lib/fetcher";

function jsonResponse(body: unknown, status = 200): Response {
  return {
    ok: status >= 200 && status < 300,
    status,
    json: async () => body,
  } as Response;
}

const fetchMock = vi.fn();

beforeEach(() => {
  fetchMock.mockReset();
  vi.stubGlobal("fetch", fetchMock);
});

afterEach(() => {
  vi.unstubAllGlobals();
});

describe("fetchJson", () => {
  it("requests fresh data and returns parsed JSON", async () => {
    fetchMock.mockResolvedValue(jsonResponse({ status: "ok" }));

    await expect(fetchJson<{ status: string }>("/api/health")).resolves.toEqual({
      status: "ok",
    });
    expect(fetchMock).toHaveBeenCalledWith(
      "/api/health",
      expect.objectContaining({
        cache: "no-store",
        headers: expect.objectContaining({
          "Content-Type": "application/json",
        }),
      }),
    );
  });

  it("throws ApiError with the server message", async () => {
    fetchMock.mockResolvedValue(
      jsonResponse({ error: "Коллекция уже существует" }, 409),
    );

    await expect(fetchJson("/api/collections")).rejects.toMatchObject({
      name: "ApiError",
      status: 409,
      message: "Коллекция уже существует",
    });
  });

  it("falls back to a generic message for a non-JSON error body", async () => {
    fetchMock.mockResolvedValue({
      ok: false,
      status: 500,
      json: async () => {
        throw new Error("not json");
      },
    } as unknown as Response);

    await expect(fetchJson("/api/cards")).rejects.toMatchObject({
      status: 500,
      message: "Запрос завершился с ошибкой (500)",
    });
  });
});

describe("postJson", () => {
  it("sends a POST request with a JSON body", async () => {
    fetchMock.mockResolvedValue(jsonResponse({ id: "col_new", name: "Новые" }));

    await expect(
      postJson<{ id: string; name: string }>("/api/collections", {
        name: "Новые",
      }),
    ).resolves.toEqual({ id: "col_new", name: "Новые" });

    expect(fetchMock).toHaveBeenCalledWith(
      "/api/collections",
      expect.objectContaining({
        method: "POST",
        body: JSON.stringify({ name: "Новые" }),
        headers: expect.objectContaining({
          "Content-Type": "application/json",
        }),
      }),
    );
  });
});
