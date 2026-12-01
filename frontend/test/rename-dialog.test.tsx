import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { RenameDialog } from "@/features/rename-entity";

function renderDialog(onRename: (name: string) => Promise<void>) {
  return render(
    <RenameDialog
      title="Переименовать коллекцию"
      label="Название коллекции"
      placeholder="Например: Редкие"
      currentName="Базовые"
      onRename={onRename}
    />,
  );
}

describe("RenameDialog", () => {
  it("opens with the current name and submits a trimmed value", async () => {
    const onRename = vi.fn().mockResolvedValue(undefined);

    renderDialog(onRename);
    fireEvent.click(screen.getByRole("button", { name: "Переименовать" }));

    const input = await screen.findByRole("textbox", {
      name: "Название коллекции",
    });
    expect((input as HTMLInputElement).value).toBe("Базовые");

    fireEvent.change(input, { target: { value: "  Основные  " } });
    fireEvent.click(screen.getByRole("button", { name: "Сохранить" }));

    await waitFor(() => expect(onRename).toHaveBeenCalledWith("Основные"));
    await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
  });

  it("shows an error and keeps the dialog open", async () => {
    const onRename = vi
      .fn()
      .mockRejectedValue(new Error("Коллекция уже существует"));

    renderDialog(onRename);
    fireEvent.click(screen.getByRole("button", { name: "Переименовать" }));

    const input = await screen.findByRole("textbox", {
      name: "Название коллекции",
    });
    fireEvent.change(input, { target: { value: "Редкие" } });
    fireEvent.click(screen.getByRole("button", { name: "Сохранить" }));

    expect((await screen.findByRole("alert")).textContent).toContain(
      "Коллекция уже существует",
    );
    expect(screen.getByRole("dialog")).toBeDefined();
  });

  it("can be closed without renaming", async () => {
    const onRename = vi.fn().mockResolvedValue(undefined);

    renderDialog(onRename);
    fireEvent.click(screen.getByRole("button", { name: "Переименовать" }));
    await screen.findByRole("dialog");

    fireEvent.click(screen.getByRole("button", { name: "Отмена" }));

    await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
    expect(onRename).not.toHaveBeenCalled();
  });
});
