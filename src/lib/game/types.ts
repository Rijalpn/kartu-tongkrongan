export const RANKS = ['3', '4', '5', '6', '7', '8', '9', '10', 'J', 'Q', 'K', 'A', '2'] as const;
export const SUITS = ['diamond', 'club', 'heart', 'spade'] as const;

export type Rank = (typeof RANKS)[number];
export type Suit = (typeof SUITS)[number];

export type Card = {
	rank: Rank;
	suit: Suit;
};

export type ComboKind =
	| 'single'
	| 'pair'
	| 'triple'
	| 'straight'
	| 'flush'
	| 'straightFlush'
	| 'fullHouse'
	| 'fourOfAKind';

export type Combo =
	| {
			kind: 'single';
			cards: Card[];
			rankValue: number;
			suitValue: number;
	  }
	| {
			kind: 'pair';
			cards: Card[];
			rankValue: number;
			highestSuitValue: number;
	  }
	| {
			kind: 'triple';
			cards: Card[];
			rankValue: number;
	  }
	| {
			kind: 'straight';
			cards: Card[];
			startRankValue: number;
			startSuitValue: number;
	  }
	| {
			kind: 'flush';
			cards: Card[];
			suitValue: number;
	  }
	| {
			kind: 'straightFlush';
			cards: Card[];
			startRankValue: number;
			startSuitValue: number;
	  }
	| {
			kind: 'fullHouse';
			cards: Card[];
			tripleRankValue: number;
	  }
	| {
			kind: 'fourOfAKind';
			cards: Card[];
			rankValue: number;
	  };

export type PlayerId = string;

export type PlayerStanding = {
	playerId: PlayerId;
	score: number;
	latestFinishPosition: number;
};
