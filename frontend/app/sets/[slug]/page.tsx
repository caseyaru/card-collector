"use client";

import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { useCallback, useEffect, useMemo, useState } from "react";
import { CardTile, type Card } from "@/entities/card";
import type { Character } from "@/entities/character";
import type { CardSet, CardSetWithCards } from "@/entities/set";
import { CharacterFilter } from "@/features/filter-cards-by-character";
import { fetchJson } from "@/shared/lib/fetcher";
import { pluralizeCards } from "@/shared/lib/pluralize";
import { Button, Container, PageHeader } from "@/shared/ui";

/** Карточки одного сета: /sets/{название} + фильтр по персонажам. */
export default function SetDetailPage() {
  const { slug } = useParams<{ slug: string }>();
  const setName = decodeURIComponent(slug);
  const router = useRouter();

  const [cardSet, setCardSet] = useState<CardSetWithCards | null>(null);
  const [characters, setCharacters] = useState<Character[]>([]);
  const [characterFilter, setCharacterFilter] = useState<string[]>([]);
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
      const [setData, charactersData] = await Promise.all([
        fetchJson<CardSetWithCards>(`/api/sets/${encodeURIComponent(setName)}`),
        fetchJson<Character[]>("/api/characters"),
      ]);
      setCardSet(setData);
      setCharacters(charactersData);
      setNotFound(false);
      setError(null);
    } catch (err) {
      if (err instanceof Error && "status" in err && err.status === 404) {
        setNotFound(true);
        return;
      }
      setError(err instanceof Error ? err.message : "Не удалось загрузить сет");
    }
  }, [setName]);

  useEffect(() => {
    void load();
  }, [load]);

  const visibleCards = useMemo(() => {
    if (!cardSet) return null;
    if (characterFilter.length === 0) return cardSet.cards;
    return cardSet.cards.filter((card) =>
      characterFilter.some((id) => card.characterIds.includes(id)),
    );
  }, [cardSet, characterFilter]);

  const characterNames = (card: Card) =>
    card.characterIds
      .map((id) => characters.find((character) => character.id === id)?.name)
      .filter((name): name is string => Boolean(name));

  function startEdit() {
    if (!cardSet) return;
    setNameDraft(cardSet.name);
    setEditing(true);
    setError(null);
  }

  function cancelEdit() {
    setEditing(false);
    setNameDraft(cardSet?.name ?? "");
  }

  async function handleRename() {
    if (!cardSet) return;

    const nextName = nameDraft.trim();
    if (!nextName) {
      setError("Название сета не может быть пустым");
      return;
    }

    setSavingName(true);
    setError(null);
    try {
      const updated = await fetchJson<CardSet>(`/api/sets/${cardSet.id}`, {
        method: "PATCH",
        body: JSON.stringify({ name: nextName }),
      });
      setCardSet({ ...cardSet, name: updated.name });
      setEditing(false);
      router.replace(`/sets/${encodeURIComponent(updated.name)}`);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Не удалось переименовать сет");
    } finally {
      setSavingName(false);
    }
  }

  async function handleDelete() {
    if (!cardSet) return;

    setDeleting(true);
    setError(null);

    try {
      await fetchJson(`/api/sets/${cardSet.id}`, { method: "DELETE" });
      router.push("/sets");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Не удалось удалить сет");
      setDeleting(false);
      setConfirmingDelete(false);
    }
  }

  async function removeCardFromSet(card: Card) {
    if (!cardSet) return;

    setRemovingCardId(card.id);
    setError(null);
    try {
      await fetchJson<Card>(`/api/cards/${encodeURIComponent(card.name)}`, {
        method: "PUT",
        body: JSON.stringify({ setId: "" }),
      });
      setCardSet({
        ...cardSet,
        cards: cardSet.cards.filter((item) => item.id !== card.id),
      });
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Не удалось убрать карточку из сета",
      );
    } finally {
      setRemovingCardId(null);
    }
  }

  if (notFound) {
    return (
      <Container className="flex flex-1 flex-col items-center justify-center gap-4 py-20 text-center">
        <h1 className="text-2xl font-semibold">Сет не найден</h1>
        <p className="max-w-md text-sm leading-6 text-muted">
          Сета «{setName}» не существует. Возможно, он был удалён или в адресе
          опечатка.
        </p>
        <Button href="/sets">К списку сетов</Button>
      </Container>
    );
  }

  return (
    <Container className="flex flex-1 flex-col gap-8 py-10">
      <PageHeader
        title={
          editing && cardSet ? (
            <input
              aria-label="Название сета"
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
          ) : cardSet ? (
            cardSet.name
          ) : (
            "Сет"
          )
        }
        description={
          cardSet
            ? `В этом сете: ${pluralizeCards(cardSet.cards.length)}`
            : "Карточки выбранного сета."
        }
        actions={
          cardSet ? (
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
                  href="/sets"
                  className="inline-flex h-9 items-center rounded-full border border-line-strong bg-white px-3 text-sm transition-colors hover:border-brand-pink/40 hover:bg-lilac-soft"
                >
                  ← Все сеты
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
              href="/sets"
              className="inline-flex h-9 items-center rounded-full border border-line-strong bg-white px-3 text-sm transition-colors hover:border-brand-pink/40 hover:bg-lilac-soft"
            >
              ← Все сеты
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

      {cardSet === null && !error ? (
        <p className="py-20 text-center text-sm text-muted">
          Загружаем сет…
        </p>
      ) : null}

      {cardSet !== null ? (
        <div className="flex flex-wrap items-center gap-3">
          <CharacterFilter
            options={characters}
            value={characterFilter}
            onChange={setCharacterFilter}
          />
          {visibleCards ? (
            <span className="text-sm text-muted">
              Найдено: {pluralizeCards(visibleCards.length)}
            </span>
          ) : null}
        </div>
      ) : null}

      {cardSet !== null && cardSet.cards.length === 0 ? (
        <div className="flex flex-1 items-center justify-center rounded-2xl border border-dashed border-line-strong p-10 text-center">
          <p className="max-w-md text-sm leading-6 text-muted">
            В этом сете пока нет карточек. Добавьте карточку на{" "}
            <Link href="/cards" className="underline underline-offset-4">
              странице карточек
            </Link>{" "}
            и выберите этот сет в форме.
          </p>
        </div>
      ) : null}

      {cardSet !== null &&
      cardSet.cards.length > 0 &&
      visibleCards !== null &&
      visibleCards.length === 0 ? (
        <div className="flex flex-1 items-center justify-center rounded-2xl border border-dashed border-line-strong p-10 text-center">
          <p className="max-w-md text-sm leading-6 text-muted">
            По выбранным персонажам карточек в этом сете не найдено.
          </p>
        </div>
      ) : null}

      {visibleCards !== null && visibleCards.length > 0 ? (
        <ul className="grid grid-cols-1 gap-4 sm:grid-cols-3 lg:grid-cols-4">
          {visibleCards.map((card) => (
            <li key={card.id} className="relative">
              <CardTile card={card} characterBadges={characterNames(card)} />
              {editing ? (
                <button
                  type="button"
                  aria-label={`Убрать «${card.name}» из сета`}
                  title="Убрать из сета"
                  disabled={removingCardId === card.id}
                  onClick={() => void removeCardFromSet(card)}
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
