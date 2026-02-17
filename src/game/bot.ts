import { Card, PlayerId, Suit, TrickPlay } from './types';
import { compareCards, SUITS, isTen } from './cards';

function groupBySuit(hand: Card[]): Record<Suit, Card[]> {
  const g: Record<Suit, Card[]> = { '♠': [], '♥': [], '♦': [], '♣': [] };
  for (const c of hand) g[c.suit].push(c);
  return g;
}

export function chooseTrumpFrom5(hand5: Card[]): Suit {
  // Simple: pick the suit with most cards; tiebreak by highest card strength.
  const g = groupBySuit(hand5);
  let best: Suit = '♠';
  let bestScore = -1;

  for (const s of SUITS) {
    const cards = g[s].slice().sort((a,b)=>compareCards(b,a));
    const count = cards.length;
    const top = cards[0] ? compareCards(cards[0], {id:'2', suit:s, rank:'2'} as any) : 0;
    const score = count*100 + top;
    if (score > bestScore) { bestScore = score; best = s; }
  }
  return best;
}

export function pickCardToPlay(opts: {
  player: PlayerId;
  hand: Card[];
  leadSuit: Suit | null;
  trump: Suit | null;
  trick: TrickPlay[];
}): Card {
  const { hand, leadSuit, trump } = opts;

  // legal moves
  const follow = leadSuit ? hand.filter(c => c.suit === leadSuit) : [];
  const legal = follow.length ? follow : hand;

  // Heuristic:
  // - If can win trick safely, do it with lowest winning card.
  // - Else dump lowest card; prefer dumping non-ten unless forced.
  const trickSuit = leadSuit;
  const trumpSuit = trump;

  const currentWinner = getTrickWinner(opts.trick, trickSuit, trumpSuit);
  const winningCards = legal.filter(c => wouldWin(c, currentWinner?.card ?? null, trickSuit, trumpSuit));

  const preferNonTen = (cards: Card[]) => {
    const nonTen = cards.filter(c=>!isTen(c));
    return nonTen.length ? nonTen : cards;
  };

  if (winningCards.length) {
    // choose lowest winning
    const pool = preferNonTen(winningCards).slice().sort((a,b)=>compareCards(a,b));
    return pool[0];
  }

  // can't win: dump lowest (avoid ten)
  const pool = preferNonTen(legal).slice().sort((a,b)=>compareCards(a,b));
  return pool[0];
}

function beats(a: Card, b: Card, leadSuit: Suit, trump: Suit | null): boolean {
  if (a.suit === b.suit) return compareCards(a,b) > 0;
  if (trump && a.suit === trump && b.suit !== trump) return true;
  if (trump && b.suit === trump && a.suit !== trump) return false;
  // neither is trump and suits differ: only lead suit matters
  if (a.suit === leadSuit && b.suit !== leadSuit) return true;
  return false;
}

function getTrickWinner(trick: TrickPlay[], leadSuit: Suit | null, trump: Suit | null): TrickPlay | null {
  if (!trick.length || !leadSuit) return null;
  let w = trick[0];
  for (const p of trick.slice(1)) {
    if (beats(p.card, w.card, leadSuit, trump)) w = p;
  }
  return w;
}

function wouldWin(card: Card, currentWinner: Card | null, leadSuit: Suit | null, trump: Suit | null): boolean {
  if (!currentWinner) return true;
  if (!leadSuit) return true;
  return beats(card, currentWinner, leadSuit, trump);
}
