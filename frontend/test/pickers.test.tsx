import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import {
  CharacterPicker,
  parseCharacterNames,
} from "@/features/card-characters/ui/CharacterPicker";
import { CardSetPicker } from "@/features/card-set";
import { TagMultiSelect } from "@/shared/ui";

const characters = [
  { id: "char_ember", name: "Эмбера" },
  { id: "char_frost", name: "Крион" },
];

const sets = [
  { id: "set_flame", name: "Пламя" },
  { id: "set_forest", name: "Лес" },
];

describe("parseCharacterNames", () => {
  it("splits, trims and removes case-insensitive duplicates", () => {
    expect(parseCharacterNames(" Аня, Борис, аня , ")).toEqual([
      "Аня",
      "Борис",
    ]);
  });
});

describe("TagMultiSelect", () => {
  it("adds a collection from the list", () => {
    const onChange = vi.fn();
    render(
      <TagMultiSelect
        label="Коллекции"
        options={[
          { id: "col_basic", name: "Базовые" },
          { id: "col_rare", name: "Редкие" },
        ]}
        value={[]}
        onChange={onChange}
      />,
    );

    fireEvent.click(screen.getByRole("button", { name: "Выберите из списка" }));
    fireEvent.click(screen.getByRole("option", { name: "Базовые" }));

    expect(onChange).toHaveBeenCalledWith(["col_basic"]);
  });

  it("removes a selected collection", () => {
    const onChange = vi.fn();
    render(
      <TagMultiSelect
        label="Коллекции"
        options={[{ id: "col_basic", name: "Базовые" }]}
        value={["col_basic"]}
        onChange={onChange}
      />,
    );

    expect(screen.getByText("Базовые")).toBeDefined();
    fireEvent.click(screen.getByRole("button", { name: "Убрать «Базовые»" }));

    expect(onChange).toHaveBeenCalledWith([]);
  });

  it("shows an empty state when there are no collections", () => {
    render(
      <TagMultiSelect
        label="Коллекции"
        options={[]}
        value={[]}
        onChange={vi.fn()}
      />,
    );

    fireEvent.click(screen.getByRole("button", { name: "Выберите из списка" }));

    expect(
      screen.getByText(
        "Коллекций пока нет — создайте их на странице «Коллекции».",
      ),
    ).toBeDefined();
  });
});

describe("CharacterPicker", () => {
  it("selects an existing character", () => {
    const onSelectedIdsChange = vi.fn();
    render(
      <CharacterPicker
        options={characters}
        selectedIds={[]}
        onSelectedIdsChange={onSelectedIdsChange}
        pendingNames={[]}
        onPendingNamesChange={vi.fn()}
      />,
    );

    fireEvent.focus(screen.getByLabelText("Персонажи"));
    fireEvent.click(screen.getByRole("option", { name: "Эмбера" }));

    expect(onSelectedIdsChange).toHaveBeenCalledWith(["char_ember"]);
  });

  it("commits a new character name on Enter", () => {
    const onPendingNamesChange = vi.fn();
    render(
      <CharacterPicker
        options={characters}
        selectedIds={[]}
        onSelectedIdsChange={vi.fn()}
        pendingNames={[]}
        onPendingNamesChange={onPendingNamesChange}
      />,
    );

    const input = screen.getByLabelText("Персонажи");
    fireEvent.change(input, { target: { value: "Новый герой" } });
    fireEvent.keyDown(input, { key: "Enter" });

    expect(onPendingNamesChange).toHaveBeenCalledWith(["Новый герой"]);
    expect((input as HTMLInputElement).value).toBe("");
  });

  it("commits a name before a comma", () => {
    const onPendingNamesChange = vi.fn();
    render(
      <CharacterPicker
        options={characters}
        selectedIds={[]}
        onSelectedIdsChange={vi.fn()}
        pendingNames={[]}
        onPendingNamesChange={onPendingNamesChange}
      />,
    );

    fireEvent.change(screen.getByLabelText("Персонажи"), {
      target: { value: "Новый, " },
    });

    expect(onPendingNamesChange).toHaveBeenCalledWith(["Новый"]);
  });

  it("does not add a duplicate of an already selected character", () => {
    const onPendingNamesChange = vi.fn();
    render(
      <CharacterPicker
        options={characters}
        selectedIds={["char_ember"]}
        onSelectedIdsChange={vi.fn()}
        pendingNames={[]}
        onPendingNamesChange={onPendingNamesChange}
      />,
    );

    const input = screen.getByLabelText("Персонажи");
    fireEvent.change(input, { target: { value: "эмбера" } });
    fireEvent.keyDown(input, { key: "Enter" });

    expect(onPendingNamesChange).not.toHaveBeenCalled();
  });

  it("removes a selected character", () => {
    const onSelectedIdsChange = vi.fn();
    render(
      <CharacterPicker
        options={characters}
        selectedIds={["char_ember"]}
        onSelectedIdsChange={onSelectedIdsChange}
        pendingNames={[]}
        onPendingNamesChange={vi.fn()}
      />,
    );

    fireEvent.click(screen.getByRole("button", { name: "Убрать «Эмбера»" }));

    expect(onSelectedIdsChange).toHaveBeenCalledWith([]);
  });
});

describe("CardSetPicker", () => {
  it("selects an existing set", () => {
    const onSelectedIdChange = vi.fn();
    const onPendingNameChange = vi.fn();
    render(
      <CardSetPicker
        options={sets}
        selectedId=""
        onSelectedIdChange={onSelectedIdChange}
        pendingName=""
        onPendingNameChange={onPendingNameChange}
      />,
    );

    fireEvent.focus(screen.getByLabelText("Сет"));
    fireEvent.click(screen.getByRole("option", { name: "Пламя" }));

    expect(onSelectedIdChange).toHaveBeenCalledWith("set_flame");
    expect(onPendingNameChange).toHaveBeenCalledWith("");
  });

  it("commits a new set name on Enter", () => {
    const onSelectedIdChange = vi.fn();
    const onPendingNameChange = vi.fn();
    render(
      <CardSetPicker
        options={sets}
        selectedId=""
        onSelectedIdChange={onSelectedIdChange}
        pendingName=""
        onPendingNameChange={onPendingNameChange}
      />,
    );

    const input = screen.getByLabelText("Сет");
    fireEvent.change(input, { target: { value: "  Новый сет  " } });
    fireEvent.keyDown(input, { key: "Enter" });

    expect(onSelectedIdChange).toHaveBeenCalledWith("");
    expect(onPendingNameChange).toHaveBeenCalledWith("Новый сет");
  });

  it("selects an existing set when its name is typed", () => {
    const onSelectedIdChange = vi.fn();
    const onPendingNameChange = vi.fn();
    render(
      <CardSetPicker
        options={sets}
        selectedId=""
        onSelectedIdChange={onSelectedIdChange}
        pendingName=""
        onPendingNameChange={onPendingNameChange}
      />,
    );

    const input = screen.getByLabelText("Сет");
    fireEvent.change(input, { target: { value: "пламя" } });
    fireEvent.keyDown(input, { key: "Enter" });

    expect(onSelectedIdChange).toHaveBeenCalledWith("set_flame");
    expect(onPendingNameChange).toHaveBeenCalledWith("");
  });

  it("clears the selected set", () => {
    const onSelectedIdChange = vi.fn();
    const onPendingNameChange = vi.fn();
    render(
      <CardSetPicker
        options={sets}
        selectedId="set_flame"
        onSelectedIdChange={onSelectedIdChange}
        pendingName=""
        onPendingNameChange={onPendingNameChange}
      />,
    );

    fireEvent.click(screen.getByRole("button", { name: "Убрать «Пламя»" }));

    expect(onSelectedIdChange).toHaveBeenCalledWith("");
    expect(onPendingNameChange).toHaveBeenCalledWith("");
  });
});
