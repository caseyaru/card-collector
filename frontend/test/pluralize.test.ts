import { describe, expect, it } from "vitest";
import { pluralize, pluralizeCards } from "@/shared/lib/pluralize";

describe("pluralizeCards", () => {
  it.each([
    [0, "0 карточек"],
    [1, "1 карточка"],
    [2, "2 карточки"],
    [4, "4 карточки"],
    [5, "5 карточек"],
    [11, "11 карточек"],
    [21, "21 карточка"],
    [22, "22 карточки"],
    [25, "25 карточек"],
    [101, "101 карточка"],
    [111, "111 карточек"],
  ])("formats %i cards as «%s»", (count, expected) => {
    expect(pluralizeCards(count)).toBe(expected);
  });
});

describe("pluralize", () => {
  it("supports arbitrary noun forms", () => {
    expect(pluralize(1, ["день", "дня", "дней"])).toBe("1 день");
    expect(pluralize(3, ["день", "дня", "дней"])).toBe("3 дня");
    expect(pluralize(12, ["день", "дня", "дней"])).toBe("12 дней");
  });
});
