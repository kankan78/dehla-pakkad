export type Suit = '♠' | '♥' | '♦' | '♣';
export type Rank = 'A'|'K'|'Q'|'J'|'10'|'9'|'8'|'7'|'6'|'5'|'4'|'3'|'2';
export type Card = { id: string; suit: Suit; rank: Rank; };

export type PlayerId = 0|1|2|3; // 0 = you (bottom), 1 = left, 2 = top (partner), 3 = right
export type TeamId = 0|1; // team0: players 0&2, team1: players 1&3

export type TrickPlay = { player: PlayerId; card: Card };

export type TrumpMethod = 'method2-announce'; // currently implemented (simple + honest for bots)
