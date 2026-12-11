import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { CardPreview, type Card } from "@/entities/card";

const baseCard: Card = {
  id: "card_dragon",
  name: "Пламенный дракон",
  imageUrl: "https://example.com/dragon.jpg",
  rating: 5,
  collectionIds: [],
  characterIds: [],
};

describe("CardPreview", () => {
  it("links to the card page and renders its image", () => {
    render(<CardPreview card={baseCard} />);

    const link = screen.getByRole("link", { name: /Пламенный дракон/ });
    expect(link.getAttribute("href")).toBe(
      `/cards/${encodeURIComponent(baseCard.name)}`,
    );
    expect(screen.getByRole("img", { name: baseCard.name })).toBeDefined();
  });

  it("shows a placeholder when the card has no image", () => {
    render(<CardPreview card={{ ...baseCard, imageUrl: undefined }} />);

    expect(screen.getByText("Нет изображения")).toBeDefined();
    expect(screen.queryByRole("img", { name: baseCard.name })).toBeNull();
  });

  it("treats a non-http image URL as missing", () => {
    render(<CardPreview card={{ ...baseCard, imageUrl: "not-a-url" }} />);

    expect(screen.getByText("Нет изображения")).toBeDefined();
    expect(screen.queryByRole("img", { name: baseCard.name })).toBeNull();
  });

  it("falls back to the placeholder when the image fails to load", () => {
    render(<CardPreview card={baseCard} />);

    fireEvent.error(screen.getByRole("img", { name: baseCard.name }));

    expect(screen.getByText("Нет изображения")).toBeDefined();
    expect(screen.queryByRole("img", { name: baseCard.name })).toBeNull();
  });
});
