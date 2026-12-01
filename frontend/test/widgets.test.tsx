import { fireEvent, render, screen, within } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { AppHeader } from "@/widgets/app-header/ui/AppHeader";

const navigation = vi.hoisted(() => ({ pathname: "/" }));

vi.mock("next/navigation", () => ({
  usePathname: () => navigation.pathname,
}));

beforeEach(() => {
  navigation.pathname = "/";
});

describe("AppHeader", () => {
  it("renders the main navigation and marks the active page", () => {
    navigation.pathname = "/cards";

    render(<AppHeader />);

    const nav = screen.getByRole("navigation", { name: "Основная навигация" });
    const links = within(nav).getAllByRole("link");

    expect(links.map((link) => link.textContent)).toEqual([
      "Главная",
      "Коллекции",
      "Сеты",
      "Персонажи",
      "Карточки",
    ]);
    expect(
      within(nav)
        .getByRole("link", { name: "Карточки" })
        .getAttribute("aria-current"),
    ).toBe("page");
    expect(
      within(nav)
        .getByRole("link", { name: "Коллекции" })
        .getAttribute("aria-current"),
    ).toBeNull();
  });

  it("opens and closes the mobile menu", () => {
    render(<AppHeader />);

    fireEvent.click(screen.getByRole("button", { name: "Открыть меню" }));

    const mobileNav = screen.getByRole("navigation", {
      name: "Мобильная навигация",
    });
    expect(within(mobileNav).getByRole("link", { name: "Карточки" })).toBeDefined();
    expect(screen.getByRole("button", { name: "Закрыть меню" })).toBeDefined();

    fireEvent.keyDown(document, { key: "Escape" });

    expect(
      screen.queryByRole("navigation", { name: "Мобильная навигация" }),
    ).toBeNull();
  });
});
