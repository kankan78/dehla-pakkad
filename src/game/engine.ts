import { Card, PlayerId, Suit, TeamId, TrickPlay } from './types';
import { makeDeck, shuffle, isTen, compareCards } from './cards';
import { chooseTrumpFrom5, pickCardToPlay } from './bot';

export type Phase = 'predeal'|'chooseTrump'|'play'|'handOver';

export type GameState = {
  phase: Phase;
  dealer: PlayerId;
  hands: Record<PlayerId, Card[]>;
  trump: Suit | null;
  trumpChooser: PlayerId | null;
  trick: TrickPlay[];
  leadSuit: Suit | null;
  toAct: PlayerId;
  centerPile: Card[]; // face-down pile in center (all tricks since last pickup)
  lastTrickWinner: PlayerId | null;
  consecutiveWins: number; // consecutive tricks by same player
  teamPile: Record<TeamId, Card[]>; // captured cards per team
  tensTaken: Record<TeamId, number>;
  trickNo: number; // 1..13
  message: string;
  seed: number;
};

export function teamOf(p: PlayerId): TeamId {
  return (p === 0 || p === 2) ? 0 : 1;
}

export function nextPlayerAntiClockwise(p: PlayerId): PlayerId {
  // 0 bottom, 1 left, 2 top, 3 right; anticlockwise = 0->3->2->1->0
  return ({0:3,3:2,2:1,1:0} as const)[p];
}

export function prevPlayerAntiClockwise(p: PlayerId): PlayerId {
  // inverse: 0<-3<-2<-1<-0 (clockwise)
  return ({0:1,1:2,2:3,3:0} as const)[p];
}

export function newGame(seed = Date.now()): GameState {
  const dealer: PlayerId = 0; // start with you for demo
  const emptyHands = {0:[],1:[],2:[],3:[]} as Record<PlayerId, Card[]>;
  return {
    phase: 'predeal',
    dealer,
    hands: emptyHands,
    trump: null,
    trumpChooser: null,
    trick: [],
    leadSuit: null,
    toAct: 0,
    centerPile: [],
    lastTrickWinner: null,
    consecutiveWins: 0,
    teamPile: {0:[],1:[]},
    tensTaken: {0:0,1:0},
    trickNo: 0,
    message: 'Tap "Deal" to start.',
    seed,
  };
}

export function deal(state: GameState): GameState {
  const deck = shuffle(makeDeck(), state.seed);
  const hands: Record<PlayerId, Card[]> = {0:[],1:[],2:[],3:[]};

  // deal 5 each anticlockwise starting from dealer
  let idx = 0;
  for (let round=0; round<5; round++) {
    let p: PlayerId = state.dealer;
    for (let i=0;i<4;i++){
      hands[p].push(deck[idx++]);
      p = nextPlayerAntiClockwise(p);
    }
  }

  const trumpChooser = nextPlayerAntiClockwise(state.dealer); // player to dealer's right (anticlockwise seating)
  let trump = chooseTrumpFrom5(hands[trumpChooser]);

  // complete deal: 8 each in batches of 4 (two rounds of 4)
  for (let batch=0; batch<2; batch++) {
    let p: PlayerId = state.dealer;
    for (let i=0;i<4;i++){
      hands[p].push(deck[idx++]); hands[p].push(deck[idx++]); hands[p].push(deck[idx++]); hands[p].push(deck[idx++]);
      p = nextPlayerAntiClockwise(p);
    }
  }

  // sort hands for nicer UI
  for (const pid of [0,1,2,3] as PlayerId[]) {
    hands[pid] = hands[pid].slice().sort((a,b)=>{
      if (a.suit === b.suit) return compareCards(b,a);
      return a.suit.localeCompare(b.suit);
    });
  }

  const toAct = trumpChooser; // trump maker leads first trick (method 2)
  return {
    ...state,
    phase: 'play',
    hands,
    trump,
    trumpChooser,
    trick: [],
    leadSuit: null,
    toAct,
    centerPile: [],
    lastTrickWinner: null,
    consecutiveWins: 0,
    teamPile: {0:[],1:[]},
    tensTaken: {0:0,1:0},
    trickNo: 1,
    message: `Trump is ${trump}. ${labelPlayer(toAct)} leads.`,
    seed: state.seed + 1,
  };
}

export function legalCards(hand: Card[], leadSuit: Suit | null): Card[] {
  if (!leadSuit) return hand;
  const follow = hand.filter(c => c.suit === leadSuit);
  return follow.length ? follow : hand;
}

export function playCard(state: GameState, player: PlayerId, cardId: string): GameState {
  if (state.phase !== 'play') return state;
  if (player !== state.toAct) return state;

  const hand = state.hands[player];
  const card = hand.find(c => c.id === cardId);
  if (!card) return state;

  const legal = legalCards(hand, state.leadSuit);
  if (!legal.some(c=>c.id===cardId)) return { ...state, message: 'Must follow suit if you can.' };

  const newHand = hand.filter(c => c.id !== cardId);
  const newHands = { ...state.hands, [player]: newHand };

  const newTrick = [...state.trick, { player, card }];
  const leadSuit = state.leadSuit ?? card.suit;

  // advance
  let next = nextPlayerAntiClockwise(player);
  let nextState: GameState = { ...state, hands: newHands, trick: newTrick, leadSuit, toAct: next, message: '' };

  // if trick complete (4 cards)
  if (newTrick.length === 4) {
    nextState = resolveTrick(nextState);
  } else {
    nextState = { ...nextState, message: `${labelPlayer(next)} to play.` };
  }
  return nextState;
}

export function botMoveIfNeeded(state: GameState): { state: GameState; didMove: boolean } {
  if (state.phase !== 'play') return { state, didMove: false };
  if (state.toAct === 0) return { state, didMove: false };

  const p = state.toAct;
  const card = pickCardToPlay({
    player: p,
    hand: state.hands[p],
    leadSuit: state.leadSuit,
    trump: state.trump,
    trick: state.trick,
  });
  return { state: playCard(state, p, card.id), didMove: true };
}

function resolveTrick(state: GameState): GameState {
  const { trick, leadSuit, trump } = state;
  const winner = trickWinner(trick, leadSuit!, trump);
  const winnerPlayer = winner.player;

  const trickCards = trick.map(t=>t.card);
  const centerPile = [...state.centerPile, ...trickCards];

  // track tens in the trick into center (count later when picked up)
  let message = `${labelPlayer(winnerPlayer)} won trick ${state.trickNo}.`;

  // consecutive logic for picking up center pile
  let lastWinner = state.lastTrickWinner;
  let consecutiveWins = state.consecutiveWins;

  if (lastWinner === winnerPlayer) consecutiveWins += 1;
  else consecutiveWins = 1;

  let teamPile = { ...state.teamPile };
  let tensTaken = { ...state.tensTaken };

  let newCenterPile = centerPile;

  const isLastTrick = state.trickNo === 13;

  if (consecutiveWins >= 2 || isLastTrick) {
    // winner collects all center pile for his team
    const t = teamOf(winnerPlayer);
    teamPile = { ...teamPile, [t]: [...teamPile[t], ...newCenterPile] };
    const tens = newCenterPile.filter(isTen).length;
    tensTaken = { ...tensTaken, [t]: tensTaken[t] + tens };
    message += isLastTrick ? ` Last trick: collected center pile (${newCenterPile.length}).` : ` Collected center pile (${newCenterPile.length}).`;
    newCenterPile = [];
    consecutiveWins = 0; // reset after pickup per rules: next trick starts new pile
    lastWinner = null;
  } else {
    lastWinner = winnerPlayer;
  }

  // next lead = winner
  const nextLead = winnerPlayer;

  // hand over?
  const allEmpty = ([0,1,2,3] as PlayerId[]).every(pid => state.hands[pid].length === 0);
  if (allEmpty) {
    const result = handResult(tensTaken);
    return {
      ...state,
      phase: 'handOver',
      trick: [],
      leadSuit: null,
      toAct: nextLead,
      centerPile: newCenterPile,
      lastTrickWinner: lastWinner,
      consecutiveWins,
      teamPile,
      tensTaken,
      message: `${message} Hand over. ${result}`,
    };
  }

  return {
    ...state,
    trick: [],
    leadSuit: null,
    toAct: nextLead,
    centerPile: newCenterPile,
    lastTrickWinner: lastWinner,
    consecutiveWins,
    teamPile,
    tensTaken,
    trickNo: state.trickNo + 1,
    message: `${message} ${labelPlayer(nextLead)} leads.`,
  };
}

function beats(a: Card, b: Card, leadSuit: Suit, trump: Suit | null): boolean {
  if (a.suit === b.suit) return compareCards(a,b) > 0;
  if (trump && a.suit === trump && b.suit !== trump) return true;
  if (trump && b.suit === trump && a.suit !== trump) return false;
  if (a.suit === leadSuit && b.suit !== leadSuit) return true;
  return false;
}

function trickWinner(trick: TrickPlay[], leadSuit: Suit, trump: Suit | null): TrickPlay {
  let w = trick[0];
  for (const p of trick.slice(1)) {
    if (beats(p.card, w.card, leadSuit, trump)) w = p;
  }
  return w;
}

function handResult(tensTaken: Record<TeamId, number>): string {
  const a = tensTaken[0], b = tensTaken[1];
  if (a === 4) return 'You+Partner took all 4 tens: Kot!';
  if (b === 4) return 'Bots took all 4 tens: Kot!';
  if (a > b) return `You+Partner win hand (${a} tens vs ${b}).`;
  if (b > a) return `Bots win hand (${b} tens vs ${a}).`;
  return `Draw on tens (2-2).`;
}

export function labelPlayer(p: PlayerId): string {
  return ({0:'You',1:'Bot-Left',2:'Bot-Top (Partner)',3:'Bot-Right'} as const)[p];
}
