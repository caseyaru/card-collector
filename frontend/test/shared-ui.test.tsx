import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { Button, Modal, TextField } from "@/shared/ui";

describe("Button", () => {
  it("renders a native button and handles clicks", () => {
    const onClick = vi.fn();

    render(
      <Button onClick={onClick} type="button">
        Сохранить
      </Button>,
    );

    const button = screen.getByRole("button", { name: "Сохранить" });
    expect(button.getAttribute("type")).toBe("button");

    fireEvent.click(button);
    expect(onClick).toHaveBeenCalledTimes(1);
  });

  it("renders a link when href is passed", () => {
    render(
      <Button href="/cards" variant="secondary" size="sm">
        Карточки
      </Button>,
    );

    expect(
      screen.getByRole("link", { name: "Карточки" }).getAttribute("href"),
    ).toBe("/cards");
  });
});

describe("TextField", () => {
  it("renders the label, placeholder and hint", () => {
    render(
      <TextField
        label="Имя"
        hint="Введите имя персонажа"
        placeholder="Например: Эмбера"
      />,
    );

    const input = screen.getByRole("textbox", { name: /Имя/ });

    expect(input.getAttribute("placeholder")).toBe("Например: Эмбера");
    expect(screen.getByText("Введите имя персонажа")).toBeDefined();
  });
});

describe("Modal", () => {
  it("renders nothing while closed", () => {
    render(
      <Modal open={false} title="Форма" onClose={vi.fn()}>
        Содержимое
      </Modal>,
    );

    expect(screen.queryByRole("dialog")).toBeNull();
    expect(document.body.style.overflow).toBe("");
  });

  it("renders a dialog, locks scrolling and closes by Escape or buttons", () => {
    const onClose = vi.fn();
    const { rerender } = render(
      <Modal open title="Форма" onClose={onClose}>
        <p>Содержимое формы</p>
      </Modal>,
    );

    expect(screen.getByRole("dialog", { name: "Форма" })).toBeDefined();
    expect(screen.getByText("Содержимое формы")).toBeDefined();
    expect(document.body.style.overflow).toBe("hidden");

    fireEvent.keyDown(document, { key: "Escape" });
    expect(onClose).toHaveBeenCalledTimes(1);

    fireEvent.click(screen.getByRole("button", { name: "Закрыть диалог" }));
    expect(onClose).toHaveBeenCalledTimes(2);

    fireEvent.click(screen.getByRole("button", { name: "Закрыть" }));
    expect(onClose).toHaveBeenCalledTimes(3);

    rerender(
      <Modal open={false} title="Форма" onClose={onClose}>
        <p>Содержимое формы</p>
      </Modal>,
    );

    expect(screen.queryByRole("dialog")).toBeNull();
    expect(document.body.style.overflow).toBe("");
  });
});
