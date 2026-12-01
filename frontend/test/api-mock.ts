import { vi } from "vitest";
import { fetchJson } from "@/shared/lib/fetcher";

/**
 * Настраивает мок fetchJson по точным URL.
 * Если значение — Error, запрос завершается ошибкой.
 */
export function mockApi(routes: Record<string, unknown>) {
  const mock = vi.mocked(fetchJson);

  mock.mockImplementation((input) => {
    const url = String(input);
    if (!(url in routes)) {
      return Promise.reject(new Error(`Неожиданный запрос: ${url}`));
    }

    const value = routes[url];
    if (value instanceof Error) return Promise.reject(value);
    return Promise.resolve(value as never);
  });

  return mock;
}
