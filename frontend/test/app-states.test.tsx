import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import ErrorPage from "@/app/error";
import NotFound from "@/app/not-found";

describe("app states", () => {
  it("renders the 404 page", () => {
    render(<NotFound />);

    expect(screen.getByText("404")).toBeDefined();
    expect(screen.getByText("Страница не найдена")).toBeDefined();
    expect(
      screen.getByRole("link", { name: "На главную" }).getAttribute("href"),
    ).toBe("/");
  });

  it("renders the error page and retries", () => {
    const consoleError = vi
      .spyOn(console, "error")
      .mockImplementation(() => undefined);
    const reset = vi.fn();

    render(<ErrorPage error={new Error("boom")} reset={reset} />);

    expect(screen.getByText("Что-то пошло не так")).toBeDefined();
    fireEvent.click(screen.getByRole("button", { name: "Повторить" }));
    expect(reset).toHaveBeenCalledTimes(1);

    consoleError.mockRestore();
  });
});
