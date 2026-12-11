"use client";

import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { useCallback, useEffect, useMemo, useState } from "react";
import { CardTile, type Card } from "@/entities/card";
import type { Character } from "@/entities/character";
import type { Collection, CollectionWithCards } from "@/entities/collection";
import type { CardSet } from "@/entities/set";
import { CharacterFilter } from "@/features/filter-cards-by-character";
import { CardSetFilter } from "@/features/filter-cards-by-set";
import { fetchJson } from "@/shared/lib/fetcher";
import { pluralizeCards } from "@/shared/lib/pluralize";
import { Button, Container, PageHeader } from "@/shared/ui";

/** Карточки одной коллекции: /collection/{название} + фильтры по персонажам и сетам. */
export default function CollectionDetailPage() {
  const { slug } = useParams<{ slug: string }>();
  const collectionName = decodeURIComponent(slug);
  const router = useRouter();

  const [collection, setCollection] = useState<CollectionWithCards | null>(null);
  const [characters, setCharacters] = useState<Character[]>([]);
  const [sets, setSets] = useState<CardSet[]>([]);
  const [characterFilter, setCharacterFilter] = useState<string[]>([]);
  const [setFilter, setSetFilter] = useState<string[]>([]);
  const [notFound, setNotFound] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [confirmingDelete, setConfirmingDelete] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [editing, setEditing] = useState(false);
  const [nameDraft, setNameDraft] = useState("");
  const [savingName, setSavingName] = useState(false);
  const [removingCardId, setRemovingCardId] = useState<string | null>(null);

  const load = useCallback(async () => {
    try {
      const [collectionData, charactersData, setsData] = await Promise.all([
        fetchJson<CollectionWithCards>(
          `/api/collections/${encodeURIComponent(collectionName)}`,
        ),
        fetchJson<Character[]>("/api/characters"),
        fetchJson<CardSet[]>("/api/sets"),
      ]);
      setCollection(collectionData);
      setCharacters(charactersData);
      setSets(setsData);
      setNotFound(false);
      setError(null);
    } catch (err) {
      if (err instanceof Error && "status" in err && err.status === 404) {
        setNotFound(true);
        return;
      }
      setError(err instanceof Error ? err.message : "Не удалось загрузить коллекцию");
    }
  }, [collectionName]);

  useEffect(() => {
    void load();
  }, [load]);

  const visibleCards = useMemo(() => {
    if (!collection) return null;
    return collection.cards.filter((card) => {
      const byCharacter =
        characterFilter.length === 0 ||
        characterFilter.some((id) => card.characterIds.includes(id));
      const bySet =
        setFilter.length === 0 || (card.setId ? setFilter.includes(card.setId) : false);
      return byCharacter && bySet;
    });
  }, [collection, characterFilter, setFilter]);

  const characterNames = (card: Card) =>
    card.characterIds
      .map((id) => characters.find((character) => character.id === id)?.name)
      .filter((name): name is string => Boolean(name));

  const setNames = (card: Card) => {
    const set = card.setId ? sets.find((item) => item.id === card.setId) : undefined;
    return set?.name;
  };

  function startEdit() {
    if (!collection) return;
    setNameDraft(collection.name);
    setEditing(true);
    setError(null);
  }

  function cancelEdit() {
    setEditing(false);
    setNameDraft(collection?.name ?? "");
  }

  async function handleRename() {
    if (!collection) return;

    const nextName = nameDraft.trim();
    if (!nextName) {
      setError("Название коллекции не может быть пустым");
      return;
    }

    setSavingName(true);
    setError(null);
    try {
      const updated = await fetchJson<Collection>(
        `/api/collections/${collection.id}`,
        {
          method: "PATCH",
          body: JSON.stringify({ name: nextName }),
        },
      );
      setCollection({ ...collection, name: updated.name });
      setEditing(false);
      router.replace(`/collection/${encodeURIComponent(updated.name)}`);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Не удалось переименовать коллекцию",
      );
    } finally {
      setSavingName(false);
    }
  }

  async function handleDelete() {
    if (!collection) return;

    setDeleting(true);
    setError(null);

    try {
      await fetchJson(`/api/collections/${collection.id}`, { method: "DELETE" });
      router.push("/collection");
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Не удалось удалить коллекцию",
      );
      setDeleting(false);
      setConfirmingDelete(false);
    }
  }

  async function removeCardFromCollection(card: Card) {
    if (!collection) return;

    setRemovingCardId(card.id);
    setError(null);
    try {
      await fetchJson<Card>(`/api/cards/${encodeURIComponent(card.name)}`, {
        method: "PUT",
        body: JSON.stringify({
          collectionIds: card.collectionIds.filter((id) => id !== collection.id),
        }),
      });
      setCollection({
        ...collection,
        cards: collection.cards.filter((item) => item.id !== card.id),
      });
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Не удалось убрать карточку из коллекции",
      );
    } finally {
      setRemovingCardId(null);
    }
  }

  if (notFound) {
    return (
      <Container className="flex flex-1 flex-col items-center justify-center gap-4 py-20 text-center">
        <h1 className="text-2xl font-semibold">Коллекция не найдена</h1>
        <p className="max-w-md text-sm leading-6 text-muted">
          Коллекции «{collectionName}» не существует. Возможно, она была удалена или
          в адресе опечатка.
        </p>
        <Button href="/collection">К списку коллекций</Button>
      </Container>
    );
  }

  return (
    <Container className="flex flex-1 flex-col gap-8 py-10">
      <PageHeader
        title={
          editing && collection ? (
            <input
              aria-label="Название коллекции"
              value={nameDraft}
              onChange={(event) => setNameDraft(event.target.value)}
              onKeyDown={(event) => {
                if (event.key === "Enter") {
                  event.preventDefault();
                  void handleRename();
                }
                if (event.key === "Escape") cancelEdit();
              }}
              className="w-full max-w-2xl rounded-xl border border-line-strong bg-white px-3 py-2 text-2xl font-semibold tracking-tight outline-none transition-colors focus:border-brand-pink focus:ring-2 focus:ring-brand-pink/15 sm:text-3xl"
              autoFocus
            />
          ) : collection ? (
            collection.name
          ) : (
            "Коллекция"
          )
        }
        description={
          collection
            ? `В этой коллекции: ${pluralizeCards(collection.cards.length)}`
            : "Карточки выбранной коллекции."
        }
        actions={
          collection ? (
            confirmingDelete ? (
              <>
                <Button
                  variant="danger"
                  size="sm"
                  onClick={() => void handleDelete()}
                  disabled={deleting}
                >
                  {deleting ? "Удаляем…" : "Точно удалить?"}
                </Button>
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={() => setConfirmingDelete(false)}
                  disabled={deleting}
                >
                  Отмена
                </Button>
              </>
            ) : editing ? (
              <>
                <Button
                  size="sm"
                  onClick={() => void handleRename()}
                  disabled={savingName || !nameDraft.trim()}
                >
                  {savingName ? "Сохраняем…" : "Сохранить"}
                </Button>
                <Button
                  variant="secondary"
                  size="sm"
                  onClick={cancelEdit}
                  disabled={savingName}
                >
                  Отмена
                </Button>
              </>
            ) : (
              <>
                <Link
                  href="/collection"
                  className="inline-flex h-9 items-center rounded-full border border-line-strong bg-white px-3 text-sm transition-colors hover:border-brand-pink/40 hover:bg-lilac-soft"
                >
                  ← Все коллекции
                </Link>
                <Button variant="secondary" size="sm" onClick={startEdit}>
                  Редактировать
                </Button>
                <Button
                  variant="danger"
                  size="sm"
                  onClick={() => setConfirmingDelete(true)}
                >
                  Удалить
                </Button>
              </>
            )
          ) : (
            <Link
              href="/collection"
              className="inline-flex h-9 items-center rounded-full border border-line-strong bg-white px-3 text-sm transition-colors hover:border-brand-pink/40 hover:bg-lilac-soft"
            >
              ← Все коллекции
            </Link>
          )
        }
      />

      {error ? (
        <div
          role="alert"
          className="flex items-center justify-between gap-4 rounded-2xl border border-red-300 bg-red-50 p-4 text-sm text-red-700"
        >
          <span>{error}</span>
          <Button variant="secondary" size="sm" onClick={() => void load()}>
            Повторить
          </Button>
        </div>
      ) : null}

      {collection === null && !error ? (
        <p className="py-20 text-center text-sm text-muted">
          Загружаем коллекцию…
        </p>
      ) : null}

      {collection !== null ? (
        <div className="flex flex-wrap items-center gap-3">
          <CharacterFilter
            options={characters}
            value={characterFilter}
            onChange={setCharacterFilter}
          />
          <CardSetFilter options={sets} value={setFilter} onChange={setSetFilter} />
          {visibleCards ? (
            <span className="text-sm text-muted">
              Найдено: {pluralizeCards(visibleCards.length)}
            </span>
          ) : null}
        </div>
      ) : null}

      {collection !== null && collection.cards.length === 0 ? (
        <div className="flex flex-1 items-center justify-center rounded-2xl border border-dashed border-line-strong p-10 text-center">
          <p className="max-w-md text-sm leading-6 text-muted">
            В этой коллекции пока нет карточек. Добавьте карточку на{" "}
            <Link href="/cards" className="underline underline-offset-4">
              странице карточек
            </Link>{" "}
            и отметьте эту коллекцию в форме.
          </p>
        </div>
      ) : null}

      {collection !== null &&
      collection.cards.length > 0 &&
      visibleCards !== null &&
      visibleCards.length === 0 ? (
        <div className="flex flex-1 items-center justify-center rounded-2xl border border-dashed border-line-strong p-10 text-center">
          <p className="max-w-md text-sm leading-6 text-muted">
            По выбранным фильтрам карточек в этой коллекции не найдено.
          </p>
        </div>
      ) : null}

      {visibleCards !== null && visibleCards.length > 0 ? (
        <ul className="grid grid-cols-1 gap-4 sm:grid-cols-3 lg:grid-cols-4">
          {visibleCards.map((card) => (
            <li key={card.id} className="relative">
              <CardTile
                card={card}
                characterBadges={characterNames(card)}
                setBadge={setNames(card)}
              />
              {editing ? (
                <button
                  type="button"
                  aria-label={`Убрать «${card.name}» из коллекции`}
                  title="Убрать из коллекции"
                  disabled={removingCardId === card.id}
                  onClick={() => void removeCardFromCollection(card)}
                  className="absolute right-2 top-2 z-10 inline-flex h-8 w-8 items-center justify-center rounded-full border border-red-200 bg-white/95 text-sm text-red-600 shadow-sm transition-colors hover:bg-red-50 disabled:cursor-not-allowed disabled:opacity-60"
                >
                  {removingCardId === card.id ? "…" : "×"}
                </button>
              ) : null}
            </li>
          ))}
        </ul>
      ) : null}
    </Container>
  );
}
