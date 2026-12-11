import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { CardTile } from "@/entities/card";
import { makeCard } from "./fixtures";

describe("CardTile", () => {
  it("links to the card page and shows its image", () => {
    const card = makeCard({
      name: "Пламенный дракон",
      imageUrl: "https://example.com/dragon.jpg",
    });

    render(<CardTile card={card} />);

    const link = screen.getByRole("link", { name: /Пламенный дракон/ });
    expect(link.getAttribute("href")).toBe(
      `/cards/${encodeURIComponent(card.name)}`,
    );
    expect(screen.getByRole("img", { name: card.name })).toBeDefined();
    expect(screen.getByText("0 из 5")).toBeDefined();
  });

  it("renders set, character and collection badges", () => {
    render(
      <CardTile
        card={makeCard({ name: "Дракон" })}
        setBadge="Пламя"
        characterBadges={["Эмбера", "Крион"]}
        badges={["Базовые", "Редкие"]}
      />,
    );

    expect(screen.getByText("Пламя")).toBeDefined();
    expect(screen.getByText("Эмбера")).toBeDefined();
    expect(screen.getByText("Крион")).toBeDefined();
    expect(screen.getByText("Базовые")).toBeDefined();
    expect(screen.getByText("Редкие")).toBeDefined();
  });

  it("shows a placeholder when the card has no image", () => {
    render(<CardTile card={makeCard({ imageUrl: undefined })} />);

    expect(screen.getByText("Нет изображения")).toBeDefined();
    expect(screen.queryByRole("img", { name: "Карточка" })).toBeNull();
  });

  it("falls back to the placeholder when the image fails to load", () => {
    const card = makeCard({ name: "Дракон" });

    render(<CardTile card={card} />);

    fireEvent.error(screen.getByRole("img", { name: card.name }));

    expect(screen.getByText("Нет изображения")).toBeDefined();
    expect(screen.queryByRole("img", { name: card.name })).toBeNull();
  });
});
