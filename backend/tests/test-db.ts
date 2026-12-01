import { mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import type { Database } from "../src/types.js";

export interface TestDb {
  /** Путь к временному файлу базы. */
  dbPath: string;
  /** Перезаписывает базу исходным состоянием. */
  reset: () => Promise<void>;
  /** Удаляет временную директорию и переменную окружения. */
  cleanup: () => Promise<void>;
}

/**
 * Создаёт временную JSON-базу для интеграционных тестов.
 * Реальный backend/data/db.json не затрагивается.
 */
export async function createTestDb(seed: Database): Promise<TestDb> {
  const directory = await mkdtemp(path.join(tmpdir(), "card-collector-tests-"));
  const dbPath = path.join(directory, "db.json");

  process.env.DB_PATH = dbPath;

  const reset = async () => {
    await writeFile(dbPath, `${JSON.stringify(seed, null, 2)}\n`, "utf8");
  };

  await reset();

  return {
    dbPath,
    reset,
    cleanup: async () => {
      delete process.env.DB_PATH;
      await rm(directory, { recursive: true, force: true });
    },
  };
}
