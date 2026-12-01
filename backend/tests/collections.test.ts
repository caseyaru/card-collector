import request from "supertest";
import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import { app } from "../src/app.js";
import type { Database } from "../src/types.js";
import { createTestDb, type TestDb } from "./test-db.js";

const seed: Database = {
  collections: [
    { id: "col_basic", name: "Базовые" },
    { id: "col_rare", name: "Редкие" },
  ],
  characters: [{ id: "char_ember", name: "Эмбера" }],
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
      collectionIds: ["col_basic", "col_rare"],
      characterIds: [],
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

describe("GET /api/collections", () => {
  it("returns collections with card counts", async () => {
    const response = await request(app).get("/api/collections");

    expect(response.status).toBe(200);
    expect(response.body).toEqual([
      { id: "col_basic", name: "Базовые", cardsCount: 2 },
      { id: "col_rare", name: "Редкие", cardsCount: 1 },
    ]);
  });
});

describe("POST /api/collections", () => {
  it("creates a collection with a trimmed name", async () => {
    const response = await request(app)
      .post("/api/collections")
      .send({ name: "  Новые  " });

    expect(response.status).toBe(201);
    expect(response.body).toMatchObject({
      name: "Новые",
      cardsCount: 0,
    });
    expect(response.body.id).toMatch(/^col_[a-f0-9]{10}$/);

    const list = await request(app).get("/api/collections");
    expect(list.body).toEqual(
      expect.arrayContaining([
        { id: response.body.id, name: "Новые", cardsCount: 0 },
      ]),
    );
  });

  const invalidCollections: Array<
    [label: string, payload: Record<string, unknown>, status: number, error: string]
  > = [
    ["an empty name", { name: "   " }, 400, "Название коллекции обязательно"],
    [
      "a name with a slash",
      { name: "Новые/Редкие" },
      400,
      "Название не может содержать символ «/»",
    ],
    [
      "a duplicate name regardless of case",
      { name: "базовые" },
      409,
      "Коллекция с таким названием уже существует",
    ],
  ];

  it.each(invalidCollections)(
    "rejects %s",
    async (_label, payload, status, error) => {
      const response = await request(app)
        .post("/api/collections")
        .send(payload);

      expect(response.status).toBe(status);
      expect(response.body).toEqual({ error });
    },
  );
});

describe("PATCH /api/collections/:id", () => {
  it("renames a collection and keeps its card count", async () => {
    const response = await request(app)
      .patch("/api/collections/col_basic")
      .send({ name: "  Основные  " });

    expect(response.status).toBe(200);
    expect(response.body).toEqual({
      id: "col_basic",
      name: "Основные",
      cardsCount: 2,
    });

    const details = await request(app).get(
      `/api/collections/${encodeURIComponent("Основные")}`,
    );
    expect(details.status).toBe(200);
    expect(details.body.name).toBe("Основные");
    expect(details.body.cards).toHaveLength(2);
  });

  const invalidRenames: Array<
    [label: string, id: string, payload: Record<string, unknown>, status: number, error: string]
  > = [
    [
      "an empty name",
      "col_basic",
      { name: "   " },
      400,
      "Название коллекции обязательно",
    ],
    [
      "a name with a slash",
      "col_basic",
      { name: "Основные/Редкие" },
      400,
      "Название не может содержать символ «/»",
    ],
    [
      "a duplicate name regardless of case",
      "col_basic",
      { name: "редкие" },
      409,
      "Коллекция с таким названием уже существует",
    ],
    [
      "an unknown collection",
      "col_missing",
      { name: "Новые" },
      404,
      "Коллекция не найдена",
    ],
  ];

  it.each(invalidRenames)(
    "rejects %s",
    async (_label, id, payload, status, error) => {
      const response = await request(app)
        .patch(`/api/collections/${id}`)
        .send(payload);

      expect(response.status).toBe(status);
      expect(response.body).toEqual({ error });
    },
  );
});

describe("GET /api/collections/:name", () => {
  it("returns a collection with its cards", async () => {
    const response = await request(app).get(
      `/api/collections/${encodeURIComponent("Базовые")}`,
    );

    expect(response.status).toBe(200);
    expect(response.body.name).toBe("Базовые");
    expect(response.body.cards.map((card: { name: string }) => card.name)).toEqual([
      "Карточка один",
      "Карточка два",
    ]);
  });

  it("returns 404 for an unknown collection", async () => {
    const response = await request(app).get(
      `/api/collections/${encodeURIComponent("Неизвестная")}`,
    );

    expect(response.status).toBe(404);
    expect(response.body).toEqual({ error: "Коллекция не найдена" });
  });
});

describe("DELETE /api/collections/:id", () => {
  it("deletes a collection and removes it from cards", async () => {
    const response = await request(app).delete("/api/collections/col_basic");

    expect(response.status).toBe(200);
    expect(response.body).toEqual({ ok: true });

    const list = await request(app).get("/api/collections");
    expect(list.body.map((item: { id: string }) => item.id)).toEqual(["col_rare"]);

    const firstCard = await request(app).get(
      `/api/cards/${encodeURIComponent("Карточка один")}`,
    );
    expect(firstCard.body.collectionIds).toEqual([]);

    const secondCard = await request(app).get(
      `/api/cards/${encodeURIComponent("Карточка два")}`,
    );
    expect(secondCard.body.collectionIds).toEqual(["col_rare"]);
  });

  it("returns 404 when deleting an unknown collection", async () => {
    const response = await request(app).delete("/api/collections/col_missing");

    expect(response.status).toBe(404);
    expect(response.body).toEqual({ error: "Коллекция не найдена" });
  });
});
