import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import CharacterDetailPage from "@/app/characters/[slug]/page";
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

const character = {
  id: "char_1",
  name: "Эмбера",
  imageUrl: "https://example.com/embera.jpg",
  description: "Хранительница огня.",
  cards: [
    makeCard({
      id: "card_one",
      name: "Карточка один",
      imageUrl: "https://example.com/one.jpg",
    }),
    makeCard({
      id: "card_two",
      name: "Карточка два",
      imageUrl: undefined,
    }),
  ],
};

const characterUrl = `/api/characters/${encodeURIComponent("Эмбера")}`;

function mockCharacterPage(cards = character.cards) {
  return mockApi({ [characterUrl]: { ...character, cards } });
}

beforeEach(() => {
  fetchJsonMock.mockReset();
  navigation.params = { slug: encodeURIComponent("Эмбера") };
  navigation.push.mockReset();
  navigation.replace.mockReset();
});

describe("CharacterDetailPage", () => {
  it("renders the character, description and card previews", async () => {
    mockCharacterPage();

    render(<CharacterDetailPage />);

    expect(
      await screen.findByRole("heading", { name: "Эмбера" }),
    ).toBeDefined();
    expect(screen.getByText("Хранительница огня.")).toBeDefined();
    expect(screen.getByText("2 карточки с этим персонажем")).toBeDefined();
    expect(screen.getByRole("link", { name: /Карточка один/ })).toBeDefined();
    expect(screen.getByRole("link", { name: /Карточка два/ })).toBeDefined();
    expect(screen.getByRole("img", { name: "Эмбера" })).toBeDefined();
  });

  it("shows a placeholder when the character has no description", async () => {
    mockApi({
      [characterUrl]: { ...character, description: undefined, cards: [] },
    });

    render(<CharacterDetailPage />);

    expect(
      await screen.findByText(/Пока нет дополнительной информации/),
    ).toBeDefined();
  });

  it("shows an empty cards state", async () => {
    mockCharacterPage([]);

    render(<CharacterDetailPage />);

    expect(
      await screen.findByText(/У этого персонажа пока нет карточек/),
    ).toBeDefined();
    expect(
      screen.getByRole("link", { name: "странице карточек" }).getAttribute("href"),
    ).toBe("/cards");
  });

  it("edits the character and replaces the route when the name changes", async () => {
    fetchJsonMock.mockImplementation((input, init) => {
      const url = String(input);
      if (url === characterUrl) return Promise.resolve(character as never);
      if (url === "/api/characters/char_1" && init?.method === "PATCH") {
        return Promise.resolve({
          ...character,
          name: "Эмбера Новая",
          description: "Обновлённое описание.",
          cards: undefined,
        } as never);
      }
      return Promise.reject(new Error(`Неожиданный запрос: ${url}`));
    });

    render(<CharacterDetailPage />);
    await screen.findByRole("heading", { name: "Эмбера" });

    fireEvent.click(screen.getByRole("button", { name: "Редактировать" }));

    const nameInput = await screen.findByRole("textbox", {
      name: /Имя персонажа/,
    });
    const descriptionInput = screen.getByRole("textbox", {
      name: /Дополнительная информация/,
    });
    fireEvent.change(nameInput, { target: { value: "Эмбера Новая" } });
    fireEvent.change(descriptionInput, {
      target: { value: "Обновлённое описание." },
    });
    fireEvent.click(screen.getByRole("button", { name: "Сохранить" }));

    await waitFor(() =>
      expect(fetchJsonMock).toHaveBeenCalledWith("/api/characters/char_1", {
        method: "PATCH",
        body: JSON.stringify({
          name: "Эмбера Новая",
          imageUrl: "https://example.com/embera.jpg",
          description: "Обновлённое описание.",
        }),
      }),
    );
    await waitFor(() =>
      expect(navigation.replace).toHaveBeenCalledWith(
        `/characters/${encodeURIComponent("Эмбера Новая")}`,
      ),
    );
    expect(
      screen.getByRole("heading", { name: "Эмбера Новая" }),
    ).toBeDefined();
    expect(screen.getByText("Обновлённое описание.")).toBeDefined();
  });

  it("keeps the route when the name does not change", async () => {
    fetchJsonMock.mockImplementation((input, init) => {
      const url = String(input);
      if (url === characterUrl) return Promise.resolve(character as never);
      if (url === "/api/characters/char_1" && init?.method === "PATCH") {
        return Promise.resolve(character as never);
      }
      return Promise.reject(new Error(`Неожиданный запрос: ${url}`));
    });

    render(<CharacterDetailPage />);
    await screen.findByRole("heading", { name: "Эмбера" });

    fireEvent.click(screen.getByRole("button", { name: "Редактировать" }));
    await screen.findByRole("textbox", { name: /Имя персонажа/ });
    fireEvent.click(screen.getByRole("button", { name: "Сохранить" }));

    await waitFor(() => expect(fetchJsonMock).toHaveBeenCalledTimes(2));
    expect(navigation.replace).not.toHaveBeenCalled();
  });

  it("shows a form error and stays in edit mode", async () => {
    fetchJsonMock.mockImplementation((input, init) => {
      const url = String(input);
      if (url === characterUrl) return Promise.resolve(character as never);
      if (url === "/api/characters/char_1" && init?.method === "PATCH") {
        return Promise.reject(new Error("Имя уже занято"));
      }
      return Promise.reject(new Error(`Неожиданный запрос: ${url}`));
    });

    render(<CharacterDetailPage />);
    await screen.findByRole("heading", { name: "Эмбера" });

    fireEvent.click(screen.getByRole("button", { name: "Редактировать" }));
    const input = await screen.findByRole("textbox", { name: /Имя персонажа/ });
    fireEvent.change(input, { target: { value: "Крион" } });
    fireEvent.click(screen.getByRole("button", { name: "Сохранить" }));

    expect((await screen.findByRole("alert")).textContent).toContain(
      "Имя уже занято",
    );
    expect(
      screen.getByRole("heading", { name: "Редактирование" }),
    ).toBeDefined();
  });

  it("deletes the character and navigates to the list", async () => {
    fetchJsonMock.mockImplementation((input, init) => {
      const url = String(input);
      if (url === characterUrl) return Promise.resolve(character as never);
      if (url === "/api/characters/char_1" && init?.method === "DELETE") {
        return Promise.resolve({ ok: true } as never);
      }
      return Promise.reject(new Error(`Неожиданный запрос: ${url}`));
    });

    render(<CharacterDetailPage />);
    await screen.findByRole("heading", { name: "Эмбера" });

    fireEvent.click(screen.getByRole("button", { name: "Удалить" }));
    fireEvent.click(screen.getByRole("button", { name: "Точно удалить?" }));

    await waitFor(() =>
      expect(fetchJsonMock).toHaveBeenCalledWith("/api/characters/char_1", {
        method: "DELETE",
      }),
    );
    expect(navigation.push).toHaveBeenCalledWith("/characters");
  });

  it("shows a not-found state for a missing character", async () => {
    mockApi({ [characterUrl]: new ApiError(404, "Персонаж не найден") });

    render(<CharacterDetailPage />);

    expect(
      await screen.findByRole("heading", { name: "Персонаж не найден" }),
    ).toBeDefined();
    expect(
      screen
        .getByRole("link", { name: "К списку персонажей" })
        .getAttribute("href"),
    ).toBe("/characters");
  });

  it("shows a loading error and retries", async () => {
    fetchJsonMock
      .mockRejectedValueOnce(new Error("API недоступен"))
      .mockResolvedValueOnce(character as never);

    render(<CharacterDetailPage />);

    expect((await screen.findByRole("alert")).textContent).toContain(
      "API недоступен",
    );
    fireEvent.click(screen.getByRole("button", { name: "Повторить" }));

    expect(
      await screen.findByRole("heading", { name: "Эмбера" }),
    ).toBeDefined();
    expect(fetchJsonMock).toHaveBeenCalledTimes(2);
  });
});
