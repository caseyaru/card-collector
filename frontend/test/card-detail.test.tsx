import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import CardDetailPage from "@/app/cards/[slug]/page";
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

const collections = [
  { id: "col_basic", name: "Базовые" },
  { id: "col_rare", name: "Редкие" },
];
const characters = [{ id: "char_ember", name: "Эмбера" }];
const sets = [{ id: "set_flame", name: "Пламя" }];

const card = makeCard({
  id: "card_1",
  name: "Пламенный дракон",
  imageUrl: "https://example.com/dragon.jpg",
  rating: 4,
  collectionIds: ["col_basic"],
  characterIds: ["char_ember"],
  setId: "set_flame",
});

const cardUrl = `/api/cards/${encodeURIComponent("Пламенный дракон")}`;

function mockCardPage(overrides: Partial<typeof card> = {}) {
  return mockApi({
    [cardUrl]: { ...card, ...overrides },
    "/api/collections": collections,
    "/api/characters": characters,
    "/api/sets": sets,
  });
}

beforeEach(() => {
  fetchJsonMock.mockReset();
  navigation.params = { slug: encodeURIComponent("Пламенный дракон") };
  navigation.push.mockReset();
  navigation.replace.mockReset();
});

describe("CardDetailPage", () => {
  it("renders the card with its image, links, characters and rating", async () => {
    mockCardPage();

    render(<CardDetailPage />);

    expect(
      await screen.findByRole("heading", { name: "Пламенный дракон" }),
    ).toBeDefined();
    expect(
      screen.getByRole("img", { name: "Пламенный дракон" }),
    ).toBeDefined();
    expect(
      screen
        .getByRole("link", { name: "Базовые" })
        .getAttribute("href"),
    ).toBe(`/collection/${encodeURIComponent("Базовые")}`);
    expect(screen.getByRole("link", { name: "Пламя" }).getAttribute("href")).toBe(
      `/sets/${encodeURIComponent("Пламя")}`,
    );
    expect(screen.getByText("Эмбера")).toBeDefined();
    expect(screen.getByText("Рейтинг")).toBeDefined();
    expect(screen.getByText("4 из 5")).toBeDefined();
  });

  it("shows placeholders when the card has no associations or image", async () => {
    mockCardPage({
      imageUrl: undefined,
      collectionIds: [],
      characterIds: [],
      setId: undefined,
    });

    render(<CardDetailPage />);

    await screen.findByRole("heading", { name: "Пламенный дракон" });
    expect(screen.getByText("Нет изображения")).toBeDefined();
    expect(
      screen.getByText("Карточка пока не состоит в коллекциях."),
    ).toBeDefined();
    expect(screen.getByText("У карточки пока нет персонажей.")).toBeDefined();
    expect(screen.queryByText("Сет")).toBeNull();
  });

  it("saves edits and replaces the route when the name changes", async () => {
    fetchJsonMock.mockImplementation((input, init) => {
      const url = String(input);
      if (url === cardUrl && !init?.method) {
        return Promise.resolve(card as never);
      }
      if (url === "/api/collections") return Promise.resolve(collections as never);
      if (url === "/api/characters") return Promise.resolve(characters as never);
      if (url === "/api/sets") return Promise.resolve(sets as never);
      if (url === cardUrl && init?.method === "PUT") {
        return Promise.resolve({
          ...card,
          name: "Обновлённый дракон",
          imageUrl: "https://example.com/new.jpg",
          rating: 5,
        } as never);
      }
      return Promise.reject(new Error(`Неожиданный запрос: ${url}`));
    });

    render(<CardDetailPage />);
    await screen.findByRole("heading", { name: "Пламенный дракон" });

    fireEvent.click(screen.getByRole("button", { name: "Редактировать" }));

    const nameInput = await screen.findByRole("textbox", { name: "Название" });
    const imageInput = screen.getByRole("textbox", {
      name: /Ссылка на изображение/,
    });
    fireEvent.change(nameInput, { target: { value: "Обновлённый дракон" } });
    fireEvent.change(imageInput, {
      target: { value: "https://example.com/new.jpg" },
    });
    fireEvent.click(screen.getByRole("radio", { name: "5 из 5" }));
    fireEvent.click(screen.getByRole("button", { name: "Сохранить" }));

    await waitFor(() =>
      expect(fetchJsonMock).toHaveBeenCalledWith(cardUrl, {
        method: "PUT",
        body: JSON.stringify({
          name: "Обновлённый дракон",
          imageUrl: "https://example.com/new.jpg",
          rating: 5,
          collectionIds: ["col_basic"],
          characterIds: ["char_ember"],
          characterNames: [],
          setId: "set_flame",
          setName: undefined,
        }),
      }),
    );
    await waitFor(() =>
      expect(navigation.replace).toHaveBeenCalledWith(
        `/cards/${encodeURIComponent("Обновлённый дракон")}`,
      ),
    );
    expect(
      screen.getByRole("heading", { name: "Обновлённый дракон" }),
    ).toBeDefined();
    expect(screen.getByText("5 из 5")).toBeDefined();
  });

  it("shows a form error and stays in edit mode", async () => {
    fetchJsonMock.mockImplementation((input, init) => {
      const url = String(input);
      if (url === cardUrl && !init?.method) {
        return Promise.resolve(card as never);
      }
      if (url === "/api/collections") return Promise.resolve(collections as never);
      if (url === "/api/characters") return Promise.resolve(characters as never);
      if (url === "/api/sets") return Promise.resolve(sets as never);
      if (url === cardUrl && init?.method === "PUT") {
        return Promise.reject(new Error("Название уже занято"));
      }
      return Promise.reject(new Error(`Неожиданный запрос: ${url}`));
    });

    render(<CardDetailPage />);
    await screen.findByRole("heading", { name: "Пламенный дракон" });

    fireEvent.click(screen.getByRole("button", { name: "Редактировать" }));
    await screen.findByRole("textbox", { name: "Название" });
    fireEvent.click(screen.getByRole("button", { name: "Сохранить" }));

    expect((await screen.findByRole("alert")).textContent).toContain(
      "Название уже занято",
    );
    expect(
      screen.getByRole("heading", { name: "Редактирование" }),
    ).toBeDefined();
  });

  it("deletes the card and navigates to the list", async () => {
    fetchJsonMock.mockImplementation((input, init) => {
      const url = String(input);
      if (url === cardUrl && !init?.method) {
        return Promise.resolve(card as never);
      }
      if (url === "/api/collections") return Promise.resolve(collections as never);
      if (url === "/api/characters") return Promise.resolve(characters as never);
      if (url === "/api/sets") return Promise.resolve(sets as never);
      if (url === cardUrl && init?.method === "DELETE") {
        return Promise.resolve({ ok: true } as never);
      }
      return Promise.reject(new Error(`Неожиданный запрос: ${url}`));
    });

    render(<CardDetailPage />);
    await screen.findByRole("heading", { name: "Пламенный дракон" });

    fireEvent.click(screen.getByRole("button", { name: "Удалить" }));
    fireEvent.click(screen.getByRole("button", { name: "Точно удалить?" }));

    await waitFor(() =>
      expect(fetchJsonMock).toHaveBeenCalledWith(cardUrl, {
        method: "DELETE",
      }),
    );
    expect(navigation.push).toHaveBeenCalledWith("/cards");
  });

  it("shows a not-found state for a missing card", async () => {
    mockApi({
      [cardUrl]: new ApiError(404, "Карточка не найдена"),
      "/api/collections": collections,
      "/api/characters": characters,
      "/api/sets": sets,
    });

    render(<CardDetailPage />);

    expect(
      await screen.findByRole("heading", { name: "Карточка не найдена" }),
    ).toBeDefined();
    expect(
      screen.getByRole("link", { name: "К списку карточек" }).getAttribute("href"),
    ).toBe("/cards");
  });

  it("shows a loading error and retries", async () => {
    let cardAttempts = 0;
    fetchJsonMock.mockImplementation((input) => {
      const url = String(input);
      if (url === cardUrl) {
        cardAttempts += 1;
        return cardAttempts === 1
          ? Promise.reject(new Error("API недоступен"))
          : Promise.resolve(card as never);
      }
      if (url === "/api/collections") return Promise.resolve(collections as never);
      if (url === "/api/characters") return Promise.resolve(characters as never);
      if (url === "/api/sets") return Promise.resolve(sets as never);
      return Promise.reject(new Error(`Неожиданный запрос: ${url}`));
    });

    render(<CardDetailPage />);

    expect((await screen.findByRole("alert")).textContent).toContain(
      "API недоступен",
    );
    fireEvent.click(screen.getByRole("button", { name: "Повторить" }));

    expect(
      await screen.findByRole("heading", { name: "Пламенный дракон" }),
    ).toBeDefined();
    expect(cardAttempts).toBe(2);
  });
});
