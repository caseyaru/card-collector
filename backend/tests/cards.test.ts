import { mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import request from "supertest";
import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import { app } from "../src/app.js";
import type { Database } from "../src/types.js";

const seedDatabase: Database = {
  collections: [
    { id: "col_basic", name: "Базовые" },
    { id: "col_rare", name: "Редкие" },
  ],
  characters: [
    { id: "char_ember", name: "Эмбера" },
    { id: "char_frost", name: "Крион" },
  ],
  sets: [{ id: "set_flame", name: "Пламя и лёд" }],
  cards: [],
};

let tempDirectory: string;
let databasePath: string;

beforeAll(async () => {
  tempDirectory = await mkdtemp(path.join(tmpdir(), "card-collector-tests-"));
  databasePath = path.join(tempDirectory, "db.json");
  process.env.DB_PATH = databasePath;
});

beforeEach(async () => {
  await writeFile(databasePath, `${JSON.stringify(seedDatabase, null, 2)}\n`, "utf8");
});

afterAll(async () => {
  delete process.env.DB_PATH;
  await rm(tempDirectory, { recursive: true, force: true });
});

function createCard(payload: Record<string, unknown>) {
  return request(app).post("/api/cards").send(payload);
}

async function readDatabase(): Promise<Database> {
  return JSON.parse(await readFile(databasePath, "utf8")) as Database;
}

describe("GET /api/cards", () => {
  it("returns an empty list when there are no cards", async () => {
    const response = await request(app).get("/api/cards");

    expect(response.status).toBe(200);
    expect(response.body).toEqual([]);
  });

  it("returns every card", async () => {
    await createCard({ name: "Первая карточка" });
    await createCard({ name: "Вторая карточка" });

    const response = await request(app).get("/api/cards");

    expect(response.status).toBe(200);
    expect(response.body.map((card: { name: string }) => card.name)).toEqual([
      "Первая карточка",
      "Вторая карточка",
    ]);
  });
});

describe("POST /api/cards", () => {
  it("creates a minimal card with default values and persists it", async () => {
    const response = await createCard({ name: "  Минимальная карточка  " });

    expect(response.status).toBe(201);
    expect(response.body).toMatchObject({
      name: "Минимальная карточка",
      rating: 0,
      collectionIds: [],
      characterIds: [],
    });
    expect(response.body.id).toMatch(/^card_[a-f0-9]{10}$/);
    expect(response.body.imageUrl).toBeUndefined();
    expect(response.body.setId).toBeUndefined();

    const fetched = await request(app).get(
      `/api/cards/${encodeURIComponent("Минимальная карточка")}`,
    );
    expect(fetched.status).toBe(200);
    expect(fetched.body).toEqual(response.body);

    const database = await readDatabase();
    expect(database.cards).toHaveLength(1);
    expect(database.cards[0]).toEqual(response.body);
  });

  it("creates a full card and resolves collections, characters and a set", async () => {
    const response = await createCard({
      name: "Пламенный дракон",
      imageUrl: "https://example.com/dragon.jpg",
      rating: 5,
      collectionIds: ["col_basic", "col_basic"],
      characterIds: ["char_ember"],
      characterNames: "Крион, Новый герой, Крион",
      setId: "set_flame",
    });

    expect(response.status).toBe(201);
    expect(response.body).toMatchObject({
      name: "Пламенный дракон",
      imageUrl: "https://example.com/dragon.jpg",
      rating: 5,
      collectionIds: ["col_basic"],
      setId: "set_flame",
    });
    expect(response.body.characterIds).toHaveLength(3);

    const characters = await request(app).get("/api/characters");
    expect(characters.status).toBe(200);
    expect(characters.body.map((item: { name: string }) => item.name)).toEqual(
      expect.arrayContaining(["Эмбера", "Крион", "Новый герой"]),
    );
    expect(
      characters.body.filter((item: { name: string }) => item.name === "Крион"),
    ).toHaveLength(1);
  });

  it("creates a new set when only setName is provided", async () => {
    const response = await createCard({
      name: "Лесная карточка",
      setName: "Лесные истории",
    });

    expect(response.status).toBe(201);
    expect(response.body.setId).toMatch(/^set_[a-f0-9]{10}$/);

    const sets = await request(app).get("/api/sets");
    expect(sets.status).toBe(200);
    expect(sets.body).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          id: response.body.setId,
          name: "Лесные истории",
        }),
      ]),
    );
  });

  it("rejects a duplicate name regardless of case", async () => {
    await createCard({ name: "Дракон" });

    const response = await createCard({ name: "  дракон  " });

    expect(response.status).toBe(409);
    expect(response.body).toEqual({
      error: "Карточка с таким названием уже существует",
    });
  });

  const invalidCards: Array<
    [label: string, payload: Record<string, unknown>, error: string]
  > = [
    ["an empty name", { name: "   " }, "Название карточки обязательно"],
    [
      "a name with a slash",
      { name: "Карточка/сломанная" },
      "Название не может содержать символ «/»",
    ],
    [
      "an invalid image URL",
      { name: "Карточка с FTP", imageUrl: "ftp://example.com/cover.jpg" },
      "Ссылка на изображение должна начинаться с http:// или https://",
    ],
    [
      "a rating above five",
      { name: "Рейтинг 6", rating: 6 },
      "Оценка должна быть целым числом от 0 до 5",
    ],
    [
      "a fractional rating",
      { name: "Рейтинг 1.5", rating: 1.5 },
      "Оценка должна быть целым числом от 0 до 5",
    ],
    [
      "a non-numeric rating",
      { name: "Рейтинг ABC", rating: "abc" },
      "Оценка должна быть целым числом от 0 до 5",
    ],
    [
      "an unknown collection",
      { name: "Карточка с коллекцией", collectionIds: ["col_missing"] },
      "Указана несуществующая коллекция",
    ],
    [
      "an unknown character id",
      { name: "Карточка с персонажем", characterIds: ["char_missing"] },
      "Указан несуществующий персонаж",
    ],
    [
      "an unknown set id",
      { name: "Карточка с сетом", setId: "set_missing" },
      "Указан несуществующий сет",
    ],
  ];

  it.each(invalidCards)("rejects %s", async (_label, payload, error) => {
    const response = await createCard(payload);

    expect(response.status).toBe(400);
    expect(response.body).toEqual({ error });
  });
});

describe("GET /api/cards/:name", () => {
  it("returns 404 for an unknown card", async () => {
    const response = await request(app).get("/api/cards/Неизвестная");

    expect(response.status).toBe(404);
    expect(response.body).toEqual({ error: "Карточка не найдена" });
  });
});

describe("PUT /api/cards/:name", () => {
  it("updates every editable field and renames the card", async () => {
    await createCard({
      name: "Старая карточка",
      imageUrl: "https://example.com/old.jpg",
      rating: 1,
      collectionIds: ["col_basic"],
      characterIds: ["char_ember"],
      setId: "set_flame",
    });

    const response = await request(app)
      .put(`/api/cards/${encodeURIComponent("Старая карточка")}`)
      .send({
        name: "Новая карточка",
        imageUrl: "https://example.com/new.jpg",
        rating: 4,
        collectionIds: ["col_rare"],
        characterIds: ["char_frost"],
        setId: "",
      });

    expect(response.status).toBe(200);
    expect(response.body).toMatchObject({
      name: "Новая карточка",
      imageUrl: "https://example.com/new.jpg",
      rating: 4,
      collectionIds: ["col_rare"],
      characterIds: ["char_frost"],
    });
    expect(response.body.setId).toBeUndefined();

    const oldCard = await request(app).get(
      `/api/cards/${encodeURIComponent("Старая карточка")}`,
    );
    expect(oldCard.status).toBe(404);

    const renamedCard = await request(app).get(
      `/api/cards/${encodeURIComponent("Новая карточка")}`,
    );
    expect(renamedCard.status).toBe(200);
    expect(renamedCard.body).toEqual(response.body);
  });

  it("keeps omitted fields and clears optional fields with empty values", async () => {
    await createCard({
      name: "Карточка для частичного обновления",
      imageUrl: "https://example.com/keep.jpg",
      rating: 2,
      collectionIds: ["col_basic"],
      characterIds: ["char_ember"],
      setId: "set_flame",
    });

    const kept = await request(app)
      .put(
        `/api/cards/${encodeURIComponent("Карточка для частичного обновления")}`,
      )
      .send({ rating: 5 });

    expect(kept.status).toBe(200);
    expect(kept.body).toMatchObject({
      name: "Карточка для частичного обновления",
      imageUrl: "https://example.com/keep.jpg",
      rating: 5,
      collectionIds: ["col_basic"],
      characterIds: ["char_ember"],
      setId: "set_flame",
    });

    const cleared = await request(app)
      .put(
        `/api/cards/${encodeURIComponent("Карточка для частичного обновления")}`,
      )
      .send({ imageUrl: "", setId: "" });

    expect(cleared.status).toBe(200);
    expect(cleared.body.imageUrl).toBeUndefined();
    expect(cleared.body.setId).toBeUndefined();
    expect(cleared.body.rating).toBe(5);
  });

  it("rejects renaming to an existing name regardless of case", async () => {
    await createCard({ name: "Первая карточка" });
    await createCard({ name: "Вторая карточка" });

    const response = await request(app)
      .put(`/api/cards/${encodeURIComponent("Вторая карточка")}`)
      .send({ name: "первая карточка" });

    expect(response.status).toBe(409);
    expect(response.body).toEqual({
      error: "Карточка с таким названием уже существует",
    });
  });

  it("validates the updated rating and image URL", async () => {
    await createCard({ name: "Проверяемая карточка" });

    const invalidRating = await request(app)
      .put(`/api/cards/${encodeURIComponent("Проверяемая карточка")}`)
      .send({ rating: 9 });
    expect(invalidRating.status).toBe(400);
    expect(invalidRating.body).toEqual({
      error: "Оценка должна быть целым числом от 0 до 5",
    });

    const invalidImage = await request(app)
      .put(`/api/cards/${encodeURIComponent("Проверяемая карточка")}`)
      .send({ imageUrl: "ftp://example.com/cover.jpg" });
    expect(invalidImage.status).toBe(400);
    expect(invalidImage.body).toEqual({
      error: "Ссылка на изображение должна начинаться с http:// или https://",
    });
  });

  it("returns 404 for an unknown card", async () => {
    const response = await request(app)
      .put("/api/cards/Неизвестная")
      .send({ name: "Всё равно неизвестная" });

    expect(response.status).toBe(404);
    expect(response.body).toEqual({ error: "Карточка не найдена" });
  });
});

describe("DELETE /api/cards/:name", () => {
  it("deletes a card and returns 404 on a second delete", async () => {
    await createCard({ name: "Удаляемая карточка" });

    const firstDelete = await request(app).delete(
      `/api/cards/${encodeURIComponent("Удаляемая карточка")}`,
    );
    expect(firstDelete.status).toBe(200);
    expect(firstDelete.body).toEqual({ ok: true });

    const fetched = await request(app).get(
      `/api/cards/${encodeURIComponent("Удаляемая карточка")}`,
    );
    expect(fetched.status).toBe(404);

    const secondDelete = await request(app).delete(
      `/api/cards/${encodeURIComponent("Удаляемая карточка")}`,
    );
    expect(secondDelete.status).toBe(404);
    expect(secondDelete.body).toEqual({ error: "Карточка не найдена" });

    const list = await request(app).get("/api/cards");
    expect(list.body).toEqual([]);
  });
});
