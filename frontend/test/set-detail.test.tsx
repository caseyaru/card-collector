import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import SetDetailPage from "@/app/sets/[slug]/page";
import { ApiError, fetchJson } from "@/shared/lib/fetcher";
import { mockApi } from "./api-mock";
import { makeCard } from "./fixtures";

const navigation = vi.hoisted(() => ({
  params: { slug: "" },
  push: vi.fn(),
  replace: vi.fn(),
}));

vi.mock("next/navigation", () => ({
  useParams: () => navigation.params,
  useRouter: () => ({ push: navigation.push, replace: navigation.replace }),
}));

vi.mock("@/shared/lib/fetcher", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@/shared/lib/fetcher")>();
  return { ...actual, fetchJson: vi.fn() };
});

const fetchJsonMock = vi.mocked(fetchJson);

const cardSet = {
  id: "set_1",
  name: "Пламя",
  cards: [
    makeCard({
      id: "card_one",
      name: "Карточка один",
      characterIds: ["char_ember"],
      rating: 5,
    }),
    makeCard({
      id: "card_two",
      name: "Карточка два",
      characterIds: ["char_frost"],
    }),
  ],
};

const characters = [
  { id: "char_ember", name: "Эмбера" },
  { id: "char_frost", name: "Крион" },
  { id: "char_lyra", name: "Лира" },
];
const setUrl = `/api/sets/${encodeURIComponent("Пламя")}`;

function mockSetPage(cards = cardSet.cards) {
  return mockApi({
    [setUrl]: { ...cardSet, cards },
    "/api/characters": characters,
  });
}

beforeEach(() => {
  fetchJsonMock.mockReset();
  navigation.params = { slug: encodeURIComponent("Пламя") };
  navigation.push.mockReset();
  navigation.replace.mockReset();
});

describe("SetDetailPage", () => {
  it("renders the set, its cards and character badges", async () => {
    mockSetPage();

    render(<SetDetailPage />);

    expect(await screen.findByRole("heading", { name: "Пламя" })).toBeDefined();
    expect(screen.getByText("В этом сете: 2 карточки")).toBeDefined();
    expect(screen.getByRole("link", { name: /Карточка один/ })).toBeDefined();
    expect(screen.getByRole("link", { name: /Карточка два/ })).toBeDefined();
    expect(screen.getByText("Найдено: 2 карточки")).toBeDefined();
    expect(screen.getByText("Эмбера")).toBeDefined();
    expect(screen.getByText("Крион")).toBeDefined();
  });

  it("filters cards by character", async () => {
    mockSetPage();

    render(<SetDetailPage />);
    await screen.findByRole("link", { name: /Карточка один/ });

    fireEvent.click(screen.getByRole("button", { name: "Все персонажи" }));
    fireEvent.click(screen.getByRole("option", { name: "Эмбера" }));

    expect(screen.getByText("Найдено: 1 карточка")).toBeDefined();
    expect(screen.getByRole("link", { name: /Карточка один/ })).toBeDefined();
    expect(screen.queryByRole("link", { name: /Карточка два/ })).toBeNull();
  });

  it("shows an empty set state", async () => {
    mockSetPage([]);

    render(<SetDetailPage />);

    expect(await screen.findByText(/В этом сете пока нет карточек/)).toBeDefined();
  });

  it("shows a filtered empty state", async () => {
    mockSetPage();

    render(<SetDetailPage />);
    await screen.findByRole("link", { name: /Карточка один/ });

    fireEvent.click(screen.getByRole("button", { name: "Все персонажи" }));
    fireEvent.click(screen.getByRole("option", { name: "Лира" }));

    expect(
      await screen.findByText(
        /По выбранным персонажам карточек в этом сете не найдено/,
      ),
    ).toBeDefined();
    expect(screen.getByText("Найдено: 0 карточек")).toBeDefined();
  });

  it("renames the set inline and replaces the route", async () => {
    fetchJsonMock.mockImplementation((input, init) => {
      const url = String(input);
      if (url === setUrl) return Promise.resolve(cardSet as never);
      if (url === "/api/characters") return Promise.resolve(characters as never);
      if (url === "/api/sets/set_1" && init?.method === "PATCH") {
        return Promise.resolve({ id: "set_1", name: "Огонь" } as never);
      }
      return Promise.reject(new Error(`Неожиданный запрос: ${url}`));
    });

    render(<SetDetailPage />);
    await screen.findByRole("heading", { name: "Пламя" });

    fireEvent.click(screen.getByRole("button", { name: "Редактировать" }));
    const input = await screen.findByRole("textbox", { name: "Название сета" });
    fireEvent.change(input, { target: { value: "Огонь" } });
    fireEvent.click(screen.getByRole("button", { name: "Сохранить" }));

    await waitFor(() =>
      expect(fetchJsonMock).toHaveBeenCalledWith("/api/sets/set_1", {
        method: "PATCH",
        body: JSON.stringify({ name: "Огонь" }),
      }),
    );
    await waitFor(() =>
      expect(navigation.replace).toHaveBeenCalledWith(
        `/sets/${encodeURIComponent("Огонь")}`,
      ),
    );
    expect(screen.getByRole("heading", { name: "Огонь" })).toBeDefined();
  });

  it("removes a card from the set in edit mode", async () => {
    fetchJsonMock.mockImplementation((input, init) => {
      const url = String(input);
      if (url === setUrl) return Promise.resolve(cardSet as never);
      if (url === "/api/characters") return Promise.resolve(characters as never);
      if (
        url === `/api/cards/${encodeURIComponent("Карточка один")}` &&
        init?.method === "PUT"
      ) {
        return Promise.resolve({ ...cardSet.cards[0], setId: undefined } as never);
      }
      return Promise.reject(new Error(`Неожиданный запрос: ${url}`));
    });

    render(<SetDetailPage />);
    await screen.findByRole("link", { name: /Карточка один/ });

    fireEvent.click(screen.getByRole("button", { name: "Редактировать" }));
    fireEvent.click(
      screen.getByRole("button", { name: "Убрать «Карточка один» из сета" }),
    );

    await waitFor(() =>
      expect(fetchJsonMock).toHaveBeenCalledWith(
        `/api/cards/${encodeURIComponent("Карточка один")}`,
        {
          method: "PUT",
          body: JSON.stringify({ setId: "" }),
        },
      ),
    );
    await waitFor(() =>
      expect(screen.queryByRole("link", { name: /Карточка один/ })).toBeNull(),
    );
    expect(screen.getByRole("link", { name: /Карточка два/ })).toBeDefined();
  });

  it("deletes the set and navigates to the list", async () => {
    fetchJsonMock.mockImplementation((input, init) => {
      const url = String(input);
      if (url === setUrl) return Promise.resolve(cardSet as never);
      if (url === "/api/characters") return Promise.resolve(characters as never);
      if (url === "/api/sets/set_1" && init?.method === "DELETE") {
        return Promise.resolve({ ok: true } as never);
      }
      return Promise.reject(new Error(`Неожиданный запрос: ${url}`));
    });

    render(<SetDetailPage />);
    await screen.findByRole("heading", { name: "Пламя" });

    fireEvent.click(screen.getByRole("button", { name: "Удалить" }));
    fireEvent.click(screen.getByRole("button", { name: "Точно удалить?" }));

    await waitFor(() =>
      expect(fetchJsonMock).toHaveBeenCalledWith("/api/sets/set_1", {
        method: "DELETE",
      }),
    );
    expect(navigation.push).toHaveBeenCalledWith("/sets");
  });

  it("shows a not-found state for a missing set", async () => {
    mockApi({
      [setUrl]: new ApiError(404, "Сет не найден"),
      "/api/characters": characters,
    });

    render(<SetDetailPage />);

    expect(
      await screen.findByRole("heading", { name: "Сет не найден" }),
    ).toBeDefined();
    expect(
      screen.getByRole("link", { name: "К списку сетов" }).getAttribute("href"),
    ).toBe("/sets");
  });
});
