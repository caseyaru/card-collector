import type { Card } from "@/entities/card";
import type { CharacterWithStats } from "@/entities/character";
import type { CollectionWithStats } from "@/entities/collection";
import type { CardSetWithStats } from "@/entities/set";

export function makeCard(overrides: Partial<Card> = {}): Card {
  return {
    id: "card_1",
    name: "Карточка",
    imageUrl: "https://example.com/card.jpg",
    rating: 0,
    collectionIds: [],
    characterIds: [],
    ...overrides,
  };
}

export function makeCollection(
  overrides: Partial<CollectionWithStats> = {},
): CollectionWithStats {
  return {
    id: "col_1",
    name: "Коллекция",
    cardsCount: 0,
    ...overrides,
  };
}

export function makeSet(overrides: Partial<CardSetWithStats> = {}): CardSetWithStats {
  return {
    id: "set_1",
    name: "Сет",
    cardsCount: 0,
    ...overrides,
  };
}

export function makeCharacter(
  overrides: Partial<CharacterWithStats> = {},
): CharacterWithStats {
  return {
    id: "char_1",
    name: "Персонаж",
    cardsCount: 0,
    ...overrides,
  };
}
