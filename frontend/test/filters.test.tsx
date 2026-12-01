import { fireEvent, render, screen } from "@testing-library/react";
import type { ReactNode } from "react";
import { describe, expect, it, vi } from "vitest";
import { CharacterFilter } from "@/features/filter-cards-by-character";
import { CardSetFilter } from "@/features/filter-cards-by-set";

type FilterOptions = Array<{ id: string; name: string }>;
type RenderFilter = (props: {
  options: FilterOptions;
  value: string[];
  onChange: (value: string[]) => void;
}) => ReactNode;

const characters: FilterOptions = [
  { id: "char_ember", name: "Эмбера" },
  { id: "char_frost", name: "Крион" },
];

const sets: FilterOptions = [
  { id: "set_flame", name: "Пламя" },
  { id: "set_forest", name: "Лес" },
];

const filterCases: Array<{
  name: string;
  options: FilterOptions;
  trigger: string;
  option: string;
  removeLabel: string;
  emptyText: string;
  renderFilter: RenderFilter;
}> = [
  {
    name: "CharacterFilter",
    options: characters,
    trigger: "Все персонажи",
    option: "Эмбера",
    removeLabel: "Убрать «Эмбера» из фильтра",
    emptyText: "Персонажей пока нет.",
    renderFilter: (props) => <CharacterFilter {...props} />,
  },
  {
    name: "CardSetFilter",
    options: sets,
    trigger: "Все сеты",
    option: "Пламя",
    removeLabel: "Убрать «Пламя» из фильтра",
    emptyText: "Сетов пока нет.",
    renderFilter: (props) => <CardSetFilter {...props} />,
  },
];

describe.each(filterCases)(
  "$name",
  ({ options, trigger, option, removeLabel, emptyText, renderFilter }) => {
    it("adds a value to the filter", () => {
      const onChange = vi.fn();
      render(renderFilter({ options, value: [], onChange }));

      fireEvent.click(screen.getByRole("button", { name: trigger }));
      fireEvent.click(screen.getByRole("option", { name: option }));

      expect(onChange).toHaveBeenCalledWith([options[0].id]);
    });

    it("removes a selected value", () => {
      const onChange = vi.fn();
      render(
        renderFilter({ options, value: [options[0].id], onChange }),
      );

      expect(screen.getByText(options[0].name)).toBeDefined();
      fireEvent.click(screen.getByRole("button", { name: removeLabel }));

      expect(onChange).toHaveBeenCalledWith([]);
    });

    it("resets all selected values", () => {
      const onChange = vi.fn();
      render(
        renderFilter({
          options,
          value: options.map((item) => item.id),
          onChange,
        }),
      );

      fireEvent.click(screen.getByRole("button", { name: "Сбросить" }));

      expect(onChange).toHaveBeenCalledWith([]);
    });

    it("shows an empty state when there are no options", () => {
      render(renderFilter({ options: [], value: [], onChange: vi.fn() }));

      fireEvent.click(screen.getByRole("button", { name: trigger }));

      expect(screen.getByText(emptyText)).toBeDefined();
    });
  },
);
