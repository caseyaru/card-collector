import request from "supertest";
import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import { app } from "../src/app.js";
import type { Database } from "../src/types.js";
import { createTestDb, type TestDb } from "./test-db.js";

const seed: Database = {
  collections: [],
  characters: [{ id: "char_ember", name: "Эмбера" }],
  sets: [
    { id: "set_flame", name: "Пламя и лёд" },
    { id: "set_forest", name: "Лесные истории" },
  ],
  cards: [
    {
      id: "card_one",
      name: "Карточка один",
      rating: 5,
      collectionIds: [],
      characterIds: ["char_ember"],
      setId: "set_flame",
    },
    {
      id: "card_two",
      name: "Карточка два",
      rating: 0,
      collectionIds: [],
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

describe("GET /api/sets", () => {
  it("returns sets with card counts", async () => {
    const response = await request(app).get("/api/sets");

    expect(response.status).toBe(200);
    expect(response.body).toEqual([
      { id: "set_flame", name: "Пламя и лёд", cardsCount: 1 },
      { id: "set_forest", name: "Лесные истории", cardsCount: 0 },
    ]);
  });
});

describe("POST /api/sets", () => {
  it("creates a set with a trimmed name", async () => {
    const response = await request(app)
      .post("/api/sets")
      .send({ name: "  Новый сет  " });

    expect(response.status).toBe(201);
    expect(response.body).toMatchObject({
      name: "Новый сет",
      cardsCount: 0,
    });
    expect(response.body.id).toMatch(/^set_[a-f0-9]{10}$/);

    const list = await request(app).get("/api/sets");
    expect(list.body).toEqual(
      expect.arrayContaining([
        { id: response.body.id, name: "Новый сет", cardsCount: 0 },
      ]),
    );
  });

  it("returns an existing set instead of creating a duplicate", async () => {
    const response = await request(app)
      .post("/api/sets")
      .send({ name: "пламя и ЛЁД" });

    expect(response.status).toBe(200);
    expect(response.body).toEqual({
      id: "set_flame",
      name: "Пламя и лёд",
      cardsCount: 1,
    });

    const list = await request(app).get("/api/sets");
    expect(list.body).toHaveLength(2);
  });

  const invalidSets: Array<
    [label: string, payload: Record<string, unknown>, error: string]
  > = [
    ["an empty name", { name: "   " }, "Название сета обязательно"],
    [
      "a name with a slash",
      { name: "Новый/сет" },
      "Название не может содержать символ «/»",
    ],
    [
      "a name longer than eighty characters",
      { name: "а".repeat(81) },
      "Название сета слишком длинное",
    ],
  ];

  it.each(invalidSets)("rejects %s", async (_label, payload, error) => {
    const response = await request(app).post("/api/sets").send(payload);

    expect(response.status).toBe(400);
    expect(response.body).toEqual({ error });
  });
});

describe("PATCH /api/sets/:id", () => {
  it("renames a set and keeps its card count", async () => {
    const response = await request(app)
      .patch("/api/sets/set_flame")
      .send({ name: "  Огонь  " });

    expect(response.status).toBe(200);
    expect(response.body).toEqual({
      id: "set_flame",
      name: "Огонь",
      cardsCount: 1,
    });

    const details = await request(app).get(
      `/api/sets/${encodeURIComponent("Огонь")}`,
    );
    expect(details.status).toBe(200);
    expect(details.body.name).toBe("Огонь");
    expect(details.body.cards).toHaveLength(1);
  });

  const invalidRenames: Array<
    [label: string, id: string, payload: Record<string, unknown>, status: number, error: string]
  > = [
    [
      "an empty name",
      "set_flame",
      { name: "   " },
      400,
      "Название сета обязательно",
    ],
    [
      "a name with a slash",
      "set_flame",
      { name: "Огонь/Лёд" },
      400,
      "Название не может содержать символ «/»",
    ],
    [
      "a name longer than eighty characters",
      "set_flame",
      { name: "а".repeat(81) },
      400,
      "Название сета слишком длинное",
    ],
    [
      "a duplicate name regardless of case",
      "set_flame",
      { name: "лесные истории" },
      409,
      "Сет с таким названием уже существует",
    ],
    [
      "an unknown set",
      "set_missing",
      { name: "Огонь" },
      404,
      "Сет не найден",
    ],
  ];

  it.each(invalidRenames)(
    "rejects %s",
    async (_label, id, payload, status, error) => {
      const response = await request(app)
        .patch(`/api/sets/${id}`)
        .send(payload);

      expect(response.status).toBe(status);
      expect(response.body).toEqual({ error });
    },
  );
});

describe("GET /api/sets/:name", () => {
  it("returns a set with its cards", async () => {
    const response = await request(app).get(
      `/api/sets/${encodeURIComponent("Пламя и лёд")}`,
    );

    expect(response.status).toBe(200);
    expect(response.body.name).toBe("Пламя и лёд");
    expect(response.body.cards.map((card: { name: string }) => card.name)).toEqual([
      "Карточка один",
    ]);
  });

  it("returns 404 for an unknown set", async () => {
    const response = await request(app).get(
      `/api/sets/${encodeURIComponent("Неизвестный")}`,
    );

    expect(response.status).toBe(404);
    expect(response.body).toEqual({ error: "Сет не найден" });
  });
});

describe("DELETE /api/sets/:id", () => {
  it("deletes a set and clears it from cards", async () => {
    const response = await request(app).delete("/api/sets/set_flame");

    expect(response.status).toBe(200);
    expect(response.body).toEqual({ ok: true });

    const list = await request(app).get("/api/sets");
    expect(list.body.map((item: { id: string }) => item.id)).toEqual([
      "set_forest",
    ]);

    const card = await request(app).get(
      `/api/cards/${encodeURIComponent("Карточка один")}`,
    );
    expect(card.status).toBe(200);
    expect(card.body.setId).toBeUndefined();
  });

  it("returns 404 when deleting an unknown set", async () => {
    const response = await request(app).delete("/api/sets/set_missing");

    expect(response.status).toBe(404);
    expect(response.body).toEqual({ error: "Сет не найден" });
  });
});
