import { fireEvent, render, screen } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import CardsPage from "@/app/cards/page";
import { fetchJson } from "@/shared/lib/fetcher";
import { mockApi } from "./api-mock";
import { makeCard } from "./fixtures";

vi.mock("@/shared/lib/fetcher", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@/shared/lib/fetcher")>();
  return { ...actual, fetchJson: vi.fn() };
});

const fetchJsonMock = vi.mocked(fetchJson);

const cards = [
  makeCard({
    id: "card_one",
    name: "Карточка один",
    collectionIds: ["col_basic"],
    characterIds: ["char_ember"],
    setId: "set_flame",
  }),
  makeCard({
    id: "card_two",
    name: "Карточка два",
    collectionIds: [],
    characterIds: ["char_frost"],
  }),
];

const collections = [{ id: "col_basic", name: "Базовые" }];
const characters = [
  { id: "char_ember", name: "Эмбера" },
  { id: "char_frost", name: "Крион" },
];
const sets = [{ id: "set_flame", name: "Пламя" }];

function mockCardsPage() {
  return mockApi({
    "/api/cards": cards,
    "/api/collections": collections,
    "/api/characters": characters,
    "/api/sets": sets,
  });
}

beforeEach(() => {
  fetchJsonMock.mockReset();
});

describe("CardsPage", () => {
  it("renders all cards with their badges and the total count", async () => {
    mockCardsPage();

    render(<CardsPage />);

    const firstCard = await screen.findByRole("link", {
      name: /Карточка один/,
    });
    expect(firstCard.getAttribute("href")).toBe(
      `/cards/${encodeURIComponent("Карточка один")}`,
    );
    expect(screen.getByRole("link", { name: /Карточка два/ })).toBeDefined();
    expect(screen.getByText("Найдено: 2 карточки")).toBeDefined();
    expect(screen.getByText("Базовые")).toBeDefined();
    expect(screen.getByText("Эмбера")).toBeDefined();
    expect(screen.getByText("Пламя")).toBeDefined();
  });

  it("filters cards by character", async () => {
    mockCardsPage();

    render(<CardsPage />);
    await screen.findByRole("link", { name: /Карточка один/ });

    fireEvent.click(screen.getByRole("button", { name: "Все персонажи" }));
    fireEvent.click(screen.getByRole("option", { name: "Эмбера" }));

    expect(screen.getByText("Найдено: 1 карточка")).toBeDefined();
    expect(screen.getByRole("link", { name: /Карточка один/ })).toBeDefined();
    expect(screen.queryByRole("link", { name: /Карточка два/ })).toBeNull();
  });

  it("filters cards by set", async () => {
    mockCardsPage();

    render(<CardsPage />);
    await screen.findByRole("link", { name: /Карточка один/ });

    fireEvent.click(screen.getByRole("button", { name: "Все сеты" }));
    fireEvent.click(screen.getByRole("option", { name: "Пламя" }));

    expect(screen.getByText("Найдено: 1 карточка")).toBeDefined();
    expect(screen.getByRole("link", { name: /Карточка один/ })).toBeDefined();
    expect(screen.queryByRole("link", { name: /Карточка два/ })).toBeNull();
  });

  it("shows an empty state when there are no cards", async () => {
    mockApi({
      "/api/cards": [],
      "/api/collections": [],
      "/api/characters": [],
      "/api/sets": [],
    });

    render(<CardsPage />);

    expect(await screen.findByText(/Карточек пока нет/)).toBeDefined();
    expect(screen.getByText("Найдено: 0 карточек")).toBeDefined();
  });

  it("shows a separate empty state when filters match nothing", async () => {
    mockCardsPage();

    render(<CardsPage />);
    await screen.findByRole("link", { name: /Карточка один/ });

    fireEvent.click(screen.getByRole("button", { name: "Все сеты" }));
    fireEvent.click(screen.getByRole("option", { name: "Пламя" }));

    // У карточки с сетом «Пламя» нет персонажа Крион, поэтому не подходит ни одна.
    fireEvent.click(screen.getByRole("button", { name: "Все персонажи" }));
    fireEvent.click(screen.getByRole("option", { name: "Крион" }));

    expect(
      await screen.findByText(/По выбранным фильтрам карточек не найдено/),
    ).toBeDefined();
  });

  it("shows an error and retries loading", async () => {
    let cardAttempts = 0;
    fetchJsonMock.mockImplementation((input) => {
      const url = String(input);
      if (url === "/api/cards") {
        cardAttempts += 1;
        return cardAttempts === 1
          ? Promise.reject(new Error("API недоступен"))
          : Promise.resolve([] as never);
      }
      if (url === "/api/collections") return Promise.resolve([] as never);
      if (url === "/api/characters") return Promise.resolve([] as never);
      if (url === "/api/sets") return Promise.resolve([] as never);
      return Promise.reject(new Error(`Неожиданный запрос: ${url}`));
    });

    render(<CardsPage />);

    expect((await screen.findByRole("alert")).textContent).toContain(
      "API недоступен",
    );
    fireEvent.click(screen.getByRole("button", { name: "Повторить" }));

    expect(await screen.findByText(/Карточек пока нет/)).toBeDefined();
    expect(cardAttempts).toBe(2);
  });
});
