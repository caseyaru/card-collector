import { fireEvent, render, screen } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import Home from "@/app/page";
import type { Card } from "@/entities/card";
import { fetchJson } from "@/shared/lib/fetcher";

vi.mock("@/shared/lib/fetcher", () => ({
  fetchJson: vi.fn(),
}));

const fetchJsonMock = vi.mocked(fetchJson);

function makeCard(overrides: Partial<Card> = {}): Card {
  return {
    id: "card_1",
    name: "Карточка",
    imageUrl: "https://example.com/card.jpg",
    rating: 0,
    collectionIds: [],
    characterIds: [],
    ...overrides,
  };
}

beforeEach(() => {
  fetchJsonMock.mockReset();
});

describe("Home card previews", () => {
  it("renders all cards as small previews with links", async () => {
    fetchJsonMock.mockResolvedValue([
      makeCard({ id: "card_one", name: "Карточка один" }),
      makeCard({
        id: "card_two",
        name: "Карточка два",
        imageUrl: undefined,
      }),
    ] as never);

    render(<Home />);

    const firstCard = await screen.findByRole("link", {
      name: /Карточка один/,
    });
    expect(firstCard.getAttribute("href")).toBe(
      `/cards/${encodeURIComponent("Карточка один")}`,
    );
    expect(screen.getByText("2 карточки")).toBeDefined();
    expect(screen.getByRole("img", { name: "Карточка один" })).toBeDefined();
    expect(screen.getByText("Нет изображения")).toBeDefined();
  });

  it("shows an empty state when there are no cards", async () => {
    fetchJsonMock.mockResolvedValue([] as never);

    render(<Home />);

    expect(await screen.findByText(/Пока нет карточек/)).toBeDefined();
    expect(screen.getByText("0 карточек")).toBeDefined();
  });

  it("shows an error and retries loading", async () => {
    fetchJsonMock
      .mockRejectedValueOnce(new Error("API недоступен"))
      .mockResolvedValueOnce([] as never);

    render(<Home />);

    const alert = await screen.findByRole("alert");
    expect(alert.textContent).toContain("API недоступен");

    fireEvent.click(screen.getByRole("button", { name: "Повторить" }));

    expect(await screen.findByText(/Пока нет карточек/)).toBeDefined();
    expect(fetchJsonMock).toHaveBeenCalledTimes(2);
  });
});
