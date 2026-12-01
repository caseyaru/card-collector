import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import type { Card } from "@/entities/card";
import { AddCardDialog } from "@/features/add-card";
import { fetchJson, postJson } from "@/shared/lib/fetcher";

vi.mock("@/shared/lib/fetcher", () => ({
  fetchJson: vi.fn(),
  postJson: vi.fn(),
}));

const fetchJsonMock = vi.mocked(fetchJson);
const postJsonMock = vi.mocked(postJson);

beforeEach(() => {
  fetchJsonMock.mockReset();
  postJsonMock.mockReset();
  fetchJsonMock.mockResolvedValue([] as never);
});

async function openDialogAndTypeName(name: string) {
  render(<AddCardDialog onAdded={vi.fn()} />);
  fireEvent.click(screen.getByRole("button", { name: "Добавить карточку" }));

  const input = await screen.findByRole("textbox", { name: "Название" });
  fireEvent.change(input, { target: { value: name } });
}

describe("AddCardDialog", () => {
  it("submits a new card and reports it to the parent", async () => {
    const createdCard: Card = {
      id: "card_created",
      name: "Новая карточка",
      rating: 0,
      collectionIds: [],
      characterIds: [],
    };
    postJsonMock.mockResolvedValue(createdCard as never);
    const onAdded = vi.fn();

    render(<AddCardDialog onAdded={onAdded} />);
    fireEvent.click(screen.getByRole("button", { name: "Добавить карточку" }));

    const input = await screen.findByRole("textbox", { name: "Название" });
    fireEvent.change(input, { target: { value: "Новая карточка" } });
    fireEvent.click(screen.getByRole("button", { name: /^Добавить$/ }));

    await waitFor(() => expect(postJsonMock).toHaveBeenCalledTimes(1));
    expect(postJsonMock).toHaveBeenCalledWith(
      "/api/cards",
      expect.objectContaining({
        name: "Новая карточка",
        imageUrl: "",
        rating: 0,
        collectionIds: [],
        characterIds: [],
        characterNames: [],
        setId: "",
        setName: "",
      }),
    );
    await waitFor(() => expect(onAdded).toHaveBeenCalledWith(createdCard));
  });

  it("shows a server error and keeps the dialog open", async () => {
    postJsonMock.mockRejectedValue(
      new Error("Карточка с таким названием уже существует"),
    );

    await openDialogAndTypeName("Дубликат");
    fireEvent.click(screen.getByRole("button", { name: /^Добавить$/ }));

    const alert = await screen.findByRole("alert");
    expect(alert.textContent).toContain(
      "Карточка с таким названием уже существует",
    );
    expect(screen.getByRole("dialog")).toBeDefined();
  });

  it("submits image, associations, a new set, a new character and rating", async () => {
    fetchJsonMock.mockImplementation((input) => {
      const url = String(input);
      if (url === "/api/collections") {
        return Promise.resolve([
          { id: "col_basic", name: "Базовые" },
          { id: "col_rare", name: "Редкие" },
        ] as never);
      }
      if (url === "/api/characters") {
        return Promise.resolve([{ id: "char_ember", name: "Эмбера" }] as never);
      }
      if (url === "/api/sets") {
        return Promise.resolve([{ id: "set_flame", name: "Пламя" }] as never);
      }
      return Promise.reject(new Error(`Неожиданный запрос: ${url}`));
    });
    const createdCard: Card = {
      id: "card_created",
      name: "Новая карточка",
      imageUrl: "https://example.com/new.jpg",
      rating: 5,
      collectionIds: ["col_basic"],
      characterIds: ["char_ember"],
      setId: undefined,
    };
    postJsonMock.mockResolvedValue(createdCard as never);
    const onAdded = vi.fn();

    render(<AddCardDialog onAdded={onAdded} />);
    fireEvent.click(screen.getByRole("button", { name: "Добавить карточку" }));

    fireEvent.change(await screen.findByRole("textbox", { name: "Название" }), {
      target: { value: "Новая карточка" },
    });
    const imageInput = screen.getByRole("textbox", {
      name: /Ссылка на изображение/,
    });
    fireEvent.change(imageInput, {
      target: { value: "https://example.com/new.jpg" },
    });
    fireEvent.blur(imageInput);

    const preview = screen.getByRole("img", { name: "Превью карточки" });
    fireEvent.error(preview);
    expect(
      screen.getByText("Не удалось загрузить изображение по этой ссылке."),
    ).toBeDefined();

    fireEvent.click(
      screen.getByRole("button", { name: "Добавить в коллекции" }),
    );
    fireEvent.click(screen.getByRole("option", { name: "Базовые" }));

    const characterInput = screen.getByLabelText("Персонажи");
    fireEvent.focus(characterInput);
    fireEvent.click(screen.getByRole("option", { name: "Эмбера" }));
    fireEvent.change(characterInput, {
      target: { value: "Новая героиня" },
    });
    fireEvent.keyDown(characterInput, { key: "Enter" });

    const setInput = screen.getByLabelText("Сет");
    fireEvent.change(setInput, { target: { value: "Новый сет" } });
    fireEvent.keyDown(setInput, { key: "Enter" });

    fireEvent.click(screen.getByRole("radio", { name: "5 из 5" }));
    fireEvent.click(screen.getByRole("button", { name: /^Добавить$/ }));

    await waitFor(() =>
      expect(postJsonMock).toHaveBeenCalledWith("/api/cards", {
        name: "Новая карточка",
        imageUrl: "https://example.com/new.jpg",
        rating: 5,
        collectionIds: ["col_basic"],
        characterIds: ["char_ember"],
        characterNames: ["Новая героиня"],
        setId: "",
        setName: "Новый сет",
      }),
    );
    await waitFor(() => expect(onAdded).toHaveBeenCalledWith(createdCard));
    expect(screen.queryByRole("dialog")).toBeNull();
  });
});
