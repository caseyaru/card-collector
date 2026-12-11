import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import CollectionDetailPage from "@/app/collection/[slug]/page";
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

const collection = {
  id: "col_1",
  name: "Базовые",
  cards: [
    makeCard({
      id: "card_one",
      name: "Карточка один",
      characterIds: ["char_ember"],
      setId: "set_flame",
      rating: 4,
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
];
const sets = [{ id: "set_flame", name: "Пламя" }];
const collectionUrl = `/api/collections/${encodeURIComponent("Базовые")}`;

function mockCollectionPage(cards = collection.cards) {
  return mockApi({
    [collectionUrl]: { ...collection, cards },
    "/api/characters": characters,
    "/api/sets": sets,
  });
}

beforeEach(() => {
  fetchJsonMock.mockReset();
  navigation.params = { slug: encodeURIComponent("Базовые") };
  navigation.push.mockReset();
  navigation.replace.mockReset();
});

describe("CollectionDetailPage", () => {
  it("renders the collection, its cards and their badges", async () => {
    mockCollectionPage();

    render(<CollectionDetailPage />);

    expect(
      await screen.findByRole("heading", { name: "Базовые" }),
    ).toBeDefined();
    expect(screen.getByText("В этой коллекции: 2 карточки")).toBeDefined();
    expect(screen.getByRole("link", { name: /Карточка один/ })).toBeDefined();
    expect(screen.getByRole("link", { name: /Карточка два/ })).toBeDefined();
    expect(screen.getByText("Найдено: 2 карточки")).toBeDefined();
    expect(screen.getByText("Эмбера")).toBeDefined();
    expect(screen.getByText("Крион")).toBeDefined();
    expect(screen.getByText("Пламя")).toBeDefined();
  });

  it("filters cards by character and by set", async () => {
    mockCollectionPage();

    render(<CollectionDetailPage />);
    await screen.findByRole("link", { name: /Карточка один/ });

    fireEvent.click(screen.getByRole("button", { name: "Все персонажи" }));
    fireEvent.click(screen.getByRole("option", { name: "Крион" }));

    expect(screen.getByText("Найдено: 1 карточка")).toBeDefined();
    expect(screen.queryByRole("link", { name: /Карточка один/ })).toBeNull();
    expect(screen.getByRole("link", { name: /Карточка два/ })).toBeDefined();

    fireEvent.click(screen.getByRole("button", { name: "Сбросить" }));
    fireEvent.click(screen.getByRole("button", { name: "Все сеты" }));
    fireEvent.click(screen.getByRole("option", { name: "Пламя" }));

    expect(screen.getByRole("link", { name: /Карточка один/ })).toBeDefined();
    expect(screen.queryByRole("link", { name: /Карточка два/ })).toBeNull();
  });

  it("shows an empty collection state", async () => {
    mockCollectionPage([]);

    render(<CollectionDetailPage />);

    expect(
      await screen.findByText(/В этой коллекции пока нет карточек/),
    ).toBeDefined();
  });

  it("shows a filtered empty state", async () => {
    mockCollectionPage();

    render(<CollectionDetailPage />);
    await screen.findByRole("link", { name: /Карточка один/ });

    fireEvent.click(screen.getByRole("button", { name: "Все персонажи" }));
    fireEvent.click(screen.getByRole("option", { name: "Крион" }));
    fireEvent.click(screen.getByRole("button", { name: "Все сеты" }));
    fireEvent.click(screen.getByRole("option", { name: "Пламя" }));

    expect(
      await screen.findByText(
        /По выбранным фильтрам карточек в этой коллекции не найдено/,
      ),
    ).toBeDefined();
  });

  it("renames the collection inline and replaces the route", async () => {
    fetchJsonMock.mockImplementation((input, init) => {
      const url = String(input);
      if (url === collectionUrl) return Promise.resolve(collection as never);
      if (url === "/api/characters") return Promise.resolve(characters as never);
      if (url === "/api/sets") return Promise.resolve(sets as never);
      if (url === "/api/collections/col_1" && init?.method === "PATCH") {
        return Promise.resolve({ id: "col_1", name: "Основные" } as never);
      }
      return Promise.reject(new Error(`Неожиданный запрос: ${url}`));
    });

    render(<CollectionDetailPage />);
    await screen.findByRole("heading", { name: "Базовые" });

    fireEvent.click(screen.getByRole("button", { name: "Редактировать" }));
    const input = await screen.findByRole("textbox", {
      name: "Название коллекции",
    });
    fireEvent.change(input, { target: { value: "Основные" } });
    fireEvent.click(screen.getByRole("button", { name: "Сохранить" }));

    await waitFor(() =>
      expect(fetchJsonMock).toHaveBeenCalledWith("/api/collections/col_1", {
        method: "PATCH",
        body: JSON.stringify({ name: "Основные" }),
      }),
    );
    await waitFor(() =>
      expect(navigation.replace).toHaveBeenCalledWith(
        `/collection/${encodeURIComponent("Основные")}`,
      ),
    );
    expect(screen.getByRole("heading", { name: "Основные" })).toBeDefined();
  });

  it("removes a card from the collection in edit mode", async () => {
    fetchJsonMock.mockImplementation((input, init) => {
      const url = String(input);
      if (url === collectionUrl) return Promise.resolve(collection as never);
      if (url === "/api/characters") return Promise.resolve(characters as never);
      if (url === "/api/sets") return Promise.resolve(sets as never);
      if (
        url === `/api/cards/${encodeURIComponent("Карточка один")}` &&
        init?.method === "PUT"
      ) {
        return Promise.resolve({ ...collection.cards[0], collectionIds: [] } as never);
      }
      return Promise.reject(new Error(`Неожиданный запрос: ${url}`));
    });

    render(<CollectionDetailPage />);
    await screen.findByRole("link", { name: /Карточка один/ });

    fireEvent.click(screen.getByRole("button", { name: "Редактировать" }));
    fireEvent.click(
      screen.getByRole("button", { name: "Убрать «Карточка один» из коллекции" }),
    );

    await waitFor(() =>
      expect(fetchJsonMock).toHaveBeenCalledWith(
        `/api/cards/${encodeURIComponent("Карточка один")}`,
        {
          method: "PUT",
          body: JSON.stringify({ collectionIds: [] }),
        },
      ),
    );
    await waitFor(() =>
      expect(screen.queryByRole("link", { name: /Карточка один/ })).toBeNull(),
    );
    expect(screen.getByRole("link", { name: /Карточка два/ })).toBeDefined();
  });

  it("deletes the collection and navigates to the list", async () => {
    fetchJsonMock.mockImplementation((input, init) => {
      const url = String(input);
      if (url === collectionUrl) return Promise.resolve(collection as never);
      if (url === "/api/characters") return Promise.resolve(characters as never);
      if (url === "/api/sets") return Promise.resolve(sets as never);
      if (url === "/api/collections/col_1" && init?.method === "DELETE") {
        return Promise.resolve({ ok: true } as never);
      }
      return Promise.reject(new Error(`Неожиданный запрос: ${url}`));
    });

    render(<CollectionDetailPage />);
    await screen.findByRole("heading", { name: "Базовые" });

    fireEvent.click(screen.getByRole("button", { name: "Удалить" }));
    fireEvent.click(screen.getByRole("button", { name: "Точно удалить?" }));

    await waitFor(() =>
      expect(fetchJsonMock).toHaveBeenCalledWith("/api/collections/col_1", {
        method: "DELETE",
      }),
    );
    expect(navigation.push).toHaveBeenCalledWith("/collection");
  });

  it("shows a not-found state for a missing collection", async () => {
    mockApi({
      [collectionUrl]: new ApiError(404, "Коллекция не найдена"),
      "/api/characters": characters,
      "/api/sets": sets,
    });

    render(<CollectionDetailPage />);

    expect(
      await screen.findByRole("heading", { name: "Коллекция не найдена" }),
    ).toBeDefined();
    expect(
      screen.getByRole("link", { name: "К списку коллекций" }).getAttribute("href"),
    ).toBe("/collection");
  });
});
