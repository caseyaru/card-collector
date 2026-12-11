import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import type { ReactNode } from "react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { CreateCharacterDialog } from "@/features/create-character";
import { CreateCollectionDialog } from "@/features/create-collection";
import { CreateSetDialog } from "@/features/create-set";
import { postJson } from "@/shared/lib/fetcher";

vi.mock("@/shared/lib/fetcher", () => ({
  postJson: vi.fn(),
}));

const postJsonMock = vi.mocked(postJson);

type Entity = { id: string; name: string };
type RenderDialog = (onAdded: (entity: Entity) => void) => ReactNode;

const dialogCases: Array<{
  name: string;
  apiUrl: string;
  openButton: string;
  inputLabel: string;
  value: string;
  created: Entity;
  errorMessage: string;
  renderDialog: RenderDialog;
}> = [
  {
    name: "CreateCollectionDialog",
    apiUrl: "/api/collections",
    openButton: "Создать коллекцию",
    inputLabel: "Название коллекции",
    value: "Новые",
    created: { id: "col_new", name: "Новые" },
    errorMessage: "Коллекция с таким названием уже существует",
    renderDialog: (onAdded) => <CreateCollectionDialog onAdded={onAdded} />,
  },
  {
    name: "CreateSetDialog",
    apiUrl: "/api/sets",
    openButton: "Создать сет",
    inputLabel: "Название сета",
    value: "Новый сет",
    created: { id: "set_new", name: "Новый сет" },
    errorMessage: "Название сета слишком длинное",
    renderDialog: (onAdded) => <CreateSetDialog onAdded={onAdded} />,
  },
  {
    name: "CreateCharacterDialog",
    apiUrl: "/api/characters",
    openButton: "Создать персонажа",
    inputLabel: "Имя персонажа",
    value: "Новая героиня",
    created: { id: "char_new", name: "Новая героиня" },
    errorMessage: "Персонаж с таким именем уже существует",
    renderDialog: (onAdded) => <CreateCharacterDialog onAdded={onAdded} />,
  },
];

beforeEach(() => {
  postJsonMock.mockReset();
});

async function openAndType(
  openButton: string,
  inputLabel: string,
  value: string,
) {
  fireEvent.click(screen.getByRole("button", { name: openButton }));
  const input = await screen.findByRole("textbox", {
    name: new RegExp(inputLabel),
  });
  fireEvent.change(input, { target: { value } });
  fireEvent.click(screen.getByRole("button", { name: /^Создать$/ }));
}

describe.each(dialogCases)(
  "$name",
  ({
    apiUrl,
    openButton,
    inputLabel,
    value,
    created,
    errorMessage,
    renderDialog,
  }) => {
    it("creates an entity and reports it to the parent", async () => {
      postJsonMock.mockResolvedValue(created as never);
      const onAdded = vi.fn();

      render(renderDialog(onAdded));
      await openAndType(openButton, inputLabel, value);

      await waitFor(() =>
        expect(postJsonMock).toHaveBeenCalledWith(apiUrl, { name: value }),
      );
      await waitFor(() => expect(onAdded).toHaveBeenCalledWith(created));
      await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
    });

    it("shows a server error and keeps the dialog open", async () => {
      postJsonMock.mockRejectedValue(new Error(errorMessage));

      render(renderDialog(vi.fn()));
      await openAndType(openButton, inputLabel, value);

      expect((await screen.findByRole("alert")).textContent).toContain(
        errorMessage,
      );
      expect(screen.getByRole("dialog")).toBeDefined();
    });
  },
);
