import request from "supertest";
import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import { app } from "../src/app.js";
import type { Database } from "../src/types.js";
import { createTestDb, type TestDb } from "./test-db.js";

const seed: Database = {
  collections: [{ id: "col_basic", name: "Базовые" }],
  characters: [
    {
      id: "char_ember",
      name: "Эмбера",
      imageUrl: "https://example.com/ember.jpg",
      description: "Огненная героиня",
    },
    { id: "char_frost", name: "Крион" },
  ],
  sets: [{ id: "set_flame", name: "Пламя" }],
  cards: [
    {
      id: "card_one",
      name: "Карточка один",
      rating: 5,
      collectionIds: ["col_basic"],
      characterIds: ["char_ember"],
      setId: "set_flame",
    },
    {
      id: "card_two",
      name: "Карточка два",
      rating: 0,
      collectionIds: [],
      characterIds: ["char_ember", "char_frost"],
    },
  ],
};

let testDb: TestDb;

beforeAll(async () => {
  testDb = await createTestDb(seed);
});

beforeEach(async () => {
  await testDb.reset();
});

afterAll(async () => {
  await testDb.cleanup();
});

describe("GET /api/characters", () => {
  it("returns characters with card counts", async () => {
    const response = await request(app).get("/api/characters");

    expect(response.status).toBe(200);
    expect(response.body).toEqual([
      {
        id: "char_ember",
        name: "Эмбера",
        imageUrl: "https://example.com/ember.jpg",
        description: "Огненная героиня",
        cardsCount: 2,
      },
      { id: "char_frost", name: "Крион", cardsCount: 1 },
    ]);
  });
});

describe("POST /api/characters", () => {
  it("creates a character with trimmed optional fields", async () => {
    const response = await request(app).post("/api/characters").send({
      name: "  Новая героиня  ",
      imageUrl: "  https://example.com/new.jpg  ",
      description: "  Новое описание  ",
    });

    expect(response.status).toBe(201);
    expect(response.body).toMatchObject({
      name: "Новая героиня",
      imageUrl: "https://example.com/new.jpg",
      description: "Новое описание",
      cardsCount: 0,
    });
    expect(response.body.id).toMatch(/^char_[a-f0-9]{10}$/);

    const list = await request(app).get("/api/characters");
    expect(list.body).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          id: response.body.id,
          name: "Новая героиня",
          cardsCount: 0,
        }),
      ]),
    );
  });

  it("omits empty optional fields", async () => {
    const response = await request(app)
      .post("/api/characters")
      .send({ name: "Без деталей" });

    expect(response.status).toBe(201);
    expect(response.body.name).toBe("Без деталей");
    expect(response.body.imageUrl).toBeUndefined();
    expect(response.body.description).toBeUndefined();
  });

  it("returns an existing character instead of creating a duplicate", async () => {
    const response = await request(app)
      .post("/api/characters")
      .send({ name: "эмбера" });

    expect(response.status).toBe(200);
    expect(response.body).toEqual({
      id: "char_ember",
      name: "Эмбера",
      imageUrl: "https://example.com/ember.jpg",
      description: "Огненная героиня",
      cardsCount: 2,
    });

    const list = await request(app).get("/api/characters");
    expect(list.body).toHaveLength(2);
  });

  const invalidCharacters: Array<
    [label: string, payload: Record<string, unknown>, error: string]
  > = [
    ["an empty name", { name: "   " }, "Имя персонажа обязательно"],
    [
      "a name with a slash",
      { name: "Новая/героиня" },
      "Имя персонажа не может содержать символ «/»",
    ],
    [
      "a name longer than eighty characters",
      { name: "а".repeat(81) },
      "Имя персонажа слишком длинное",
    ],
    [
      "an invalid photo URL",
      {
        name: "Героиня с FTP",
        imageUrl: "ftp://example.com/photo.jpg",
      },
      "Ссылка на фото должна начинаться с http:// или https://",
    ],
    [
      "a description longer than one thousand characters",
      { name: "Героиня с описанием", description: "а".repeat(1001) },
      "Дополнительная информация слишком длинная",
    ],
  ];

  it.each(invalidCharacters)(
    "rejects %s",
    async (_label, payload, error) => {
      const response = await request(app)
        .post("/api/characters")
        .send(payload);

      expect(response.status).toBe(400);
      expect(response.body).toEqual({ error });
    },
  );
});

describe("PATCH /api/characters/:id", () => {
  it("updates all fields and keeps the card count", async () => {
    const response = await request(app)
      .patch("/api/characters/char_ember")
      .send({
        name: "  Эмбера Новая  ",
        imageUrl: "  https://example.com/new-ember.jpg  ",
        description: "  Обновлённое описание  ",
      });

    expect(response.status).toBe(200);
    expect(response.body).toEqual({
      id: "char_ember",
      name: "Эмбера Новая",
      imageUrl: "https://example.com/new-ember.jpg",
      description: "Обновлённое описание",
      cardsCount: 2,
    });

    const details = await request(app).get(
      `/api/characters/${encodeURIComponent("Эмбера Новая")}`,
    );
    expect(details.status).toBe(200);
    expect(details.body.cards).toHaveLength(2);

    const oldDetails = await request(app).get(
      `/api/characters/${encodeURIComponent("Эмбера")}`,
    );
    expect(oldDetails.status).toBe(404);
  });

  it("keeps omitted fields unchanged", async () => {
    const response = await request(app)
      .patch("/api/characters/char_ember")
      .send({ description: "Только описание" });

    expect(response.status).toBe(200);
    expect(response.body).toMatchObject({
      id: "char_ember",
      name: "Эмбера",
      imageUrl: "https://example.com/ember.jpg",
      description: "Только описание",
      cardsCount: 2,
    });
  });

  it("clears optional fields with empty values", async () => {
    const response = await request(app)
      .patch("/api/characters/char_ember")
      .send({ imageUrl: "", description: "" });

    expect(response.status).toBe(200);
    expect(response.body.name).toBe("Эмбера");
    expect(response.body.imageUrl).toBeUndefined();
    expect(response.body.description).toBeUndefined();
  });

  it("rejects renaming to an existing character name", async () => {
    const response = await request(app)
      .patch("/api/characters/char_ember")
      .send({ name: "крион" });

    expect(response.status).toBe(409);
    expect(response.body).toEqual({
      error: "Персонаж с таким именем уже существует",
    });
  });

  const invalidUpdates: Array<
    [label: string, id: string, payload: Record<string, unknown>, status: number, error: string]
  > = [
    [
      "an empty name",
      "char_ember",
      { name: "   " },
      400,
      "Имя персонажа обязательно",
    ],
    [
      "a name with a slash",
      "char_ember",
      { name: "Эмбера/Крион" },
      400,
      "Имя персонажа не может содержать символ «/»",
    ],
    [
      "a name longer than eighty characters",
      "char_ember",
      { name: "а".repeat(81) },
      400,
      "Имя персонажа слишком длинное",
    ],
    [
      "an invalid photo URL",
      "char_ember",
      { imageUrl: "ftp://example.com/photo.jpg" },
      400,
      "Ссылка на фото должна начинаться с http:// или https://",
    ],
    [
      "a description longer than one thousand characters",
      "char_ember",
      { description: "а".repeat(1001) },
      400,
      "Дополнительная информация слишком длинная",
    ],
    [
      "an unknown character",
      "char_missing",
      { name: "Новая" },
      404,
      "Персонаж не найден",
    ],
  ];

  it.each(invalidUpdates)(
    "rejects %s",
    async (_label, id, payload, status, error) => {
      const response = await request(app)
        .patch(`/api/characters/${id}`)
        .send(payload);

      expect(response.status).toBe(status);
      expect(response.body).toEqual({ error });
    },
  );
});

describe("GET /api/characters/:name", () => {
  it("returns a character with their cards", async () => {
    const response = await request(app).get(
      `/api/characters/${encodeURIComponent("Эмбера")}`,
    );

    expect(response.status).toBe(200);
    expect(response.body.name).toBe("Эмбера");
    expect(response.body.cards.map((card: { name: string }) => card.name)).toEqual([
      "Карточка один",
      "Карточка два",
    ]);
  });

  it("returns 404 for an unknown character", async () => {
    const response = await request(app).get(
      `/api/characters/${encodeURIComponent("Неизвестный")}`,
    );

    expect(response.status).toBe(404);
    expect(response.body).toEqual({ error: "Персонаж не найден" });
  });
});

describe("DELETE /api/characters/:id", () => {
  it("deletes a character and removes them from cards", async () => {
    const response = await request(app).delete("/api/characters/char_ember");

    expect(response.status).toBe(200);
    expect(response.body).toEqual({ ok: true });

    const list = await request(app).get("/api/characters");
    expect(list.body.map((item: { id: string }) => item.id)).toEqual([
      "char_frost",
    ]);

    const firstCard = await request(app).get(
      `/api/cards/${encodeURIComponent("Карточка один")}`,
    );
    expect(firstCard.body.characterIds).toEqual([]);

    const secondCard = await request(app).get(
      `/api/cards/${encodeURIComponent("Карточка два")}`,
    );
    expect(secondCard.body.characterIds).toEqual(["char_frost"]);
  });

  it("returns 404 when deleting an unknown character", async () => {
    const response = await request(app).delete("/api/characters/char_missing");

    expect(response.status).toBe(404);
    expect(response.body).toEqual({ error: "Персонаж не найден" });
  });
});
