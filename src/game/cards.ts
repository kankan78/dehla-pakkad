import { Card, Rank, Suit } from './types';

export const SUITS: Suit[] = ['♠','♥','♦','♣'];
export const RANKS: Rank[] = ['A','K','Q','J','10','9','8','7','6','5','4','3','2'];

export function makeDeck(): Card[] {
  const deck: Card[] = [];
  for (const suit of SUITS) {
    for (const rank of RANKS) {
      deck.push({ id: `${rank}${suit}`, suit, rank });
    }
  }
  return deck;
}

export function shuffle<T>(arr: T[], seed = Date.now()): T[] {
  // Fisher–Yates with deterministic-ish seed
  let x = seed >>> 0;
  const rand = () => (x = (1664525 * x + 1013904223) >>> 0) / 0xffffffff;

  const a = arr.slice();
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(rand() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

const rankPower: Record<Rank, number> = {
  A: 12, K: 11, Q: 10, J: 9, '10': 8, '9': 7, '8': 6, '7': 5, '6': 4, '5': 3, '4': 2, '3': 1, '2': 0,
};

export function compareCards(a: Card, b: Card): number {
  return rankPower[a.rank] - rankPower[b.rank];
}

export function isTen(card: Card) {
  return card.rank === '10';
}
