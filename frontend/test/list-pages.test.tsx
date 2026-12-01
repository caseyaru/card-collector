import { fireEvent, render, screen } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import CharactersPage from "@/app/characters/page";
import CollectionsPage from "@/app/collection/page";
import SetsPage from "@/app/sets/page";
import { fetchJson } from "@/shared/lib/fetcher";

vi.mock("@/shared/lib/fetcher", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@/shared/lib/fetcher")>();
  return { ...actual, fetchJson: vi.fn() };
});

const fetchJsonMock = vi.mocked(fetchJson);

const listCases = [
  {
    name: "CollectionsPage",
    Page: CollectionsPage,
    apiUrl: "/api/collections",
    item: { id: "col_basic", name: "Базовые", cardsCount: 2 },
    linkName: /Базовые/,
    href: `/collection/${encodeURIComponent("Базовые")}`,
    count: "2 карточки",
    emptyText: /Коллекций пока нет/,
  },
  {
    name: "SetsPage",
    Page: SetsPage,
    apiUrl: "/api/sets",
    item: { id: "set_flame", name: "Пламя", cardsCount: 3 },
    linkName: /Пламя/,
    href: `/sets/${encodeURIComponent("Пламя")}`,
    count: "3 карточки",
    emptyText: /Сетов пока нет/,
  },
  {
    name: "CharactersPage",
    Page: CharactersPage,
    apiUrl: "/api/characters",
    item: { id: "char_ember", name: "Эмбера", cardsCount: 5 },
    linkName: /Эмбера/,
    href: `/characters/${encodeURIComponent("Эмбера")}`,
    count: "5 карточек",
    emptyText: /Персонажей пока нет/,
  },
] as const;

beforeEach(() => {
  fetchJsonMock.mockReset();
});

describe.each(listCases)("$name", ({ Page, apiUrl, item, linkName, href, count, emptyText }) => {
  it("renders items with links and card counts", async () => {
    fetchJsonMock.mockResolvedValue([item] as never);

    render(<Page />);

    const link = await screen.findByRole("link", { name: linkName });
    expect(link.getAttribute("href")).toBe(href);
    expect(screen.getByText(count)).toBeDefined();
    expect(fetchJsonMock).toHaveBeenCalledWith(apiUrl);
  });

  it("shows an empty state", async () => {
    fetchJsonMock.mockResolvedValue([] as never);

    render(<Page />);

    expect(await screen.findByText(emptyText)).toBeDefined();
  });

  it("retries after a loading error", async () => {
    fetchJsonMock
      .mockRejectedValueOnce(new Error("API недоступен"))
      .mockResolvedValueOnce([] as never);

    render(<Page />);

    expect((await screen.findByRole("alert")).textContent).toContain(
      "API недоступен",
    );
    fireEvent.click(screen.getByRole("button", { name: "Повторить" }));

    expect(await screen.findByText(emptyText)).toBeDefined();
    expect(fetchJsonMock).toHaveBeenCalledTimes(2);
  });
});
