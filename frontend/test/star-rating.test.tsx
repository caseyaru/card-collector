import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { StarRating } from "@/shared/ui";

describe("StarRating", () => {
  it("shows a read-only rating with an accessible label", () => {
    render(<StarRating value={3} label="Оценка" />);

    expect(screen.getByText("Оценка")).toBeDefined();
    expect(screen.getByRole("img", { name: "Рейтинг: 3 из 5" })).toBeDefined();
    expect(screen.getByText("3 из 5")).toBeDefined();
  });

  it("reports the selected star in editable mode", () => {
    const onChange = vi.fn();
    render(<StarRating value={0} editable onChange={onChange} />);

    expect(screen.getAllByRole("radio")).toHaveLength(5);
    fireEvent.click(screen.getByRole("radio", { name: "4 из 5" }));

    expect(onChange).toHaveBeenCalledWith(4);
  });

  it("clears the rating when the current star is clicked again", () => {
    const onChange = vi.fn();
    render(<StarRating value={4} editable onChange={onChange} />);

    fireEvent.click(screen.getByRole("radio", { name: "4 из 5" }));

    expect(onChange).toHaveBeenCalledWith(0);
  });
});
