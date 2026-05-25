import { RANKS, SUITS, type Card, type Rank, type Suit } from './types';

export function rankValue(rank: Rank): number {
	return RANKS.indexOf(rank);
}

export function suitValue(suit: Suit): number {
	return SUITS.indexOf(suit);
}

export function createDeck(): Card[] {
	return RANKS.flatMap((rank) => SUITS.map((suit) => ({ rank, suit })));
}

export function cardCode(card: Card): string {
	return `${card.rank}-${card.suit}`;
}

export function sortCards(cards: Card[]): Card[] {
	return [...cards].sort((left, right) => {
		const byRank = rankValue(left.rank) - rankValue(right.rank);
		return byRank === 0 ? suitValue(left.suit) - suitValue(right.suit) : byRank;
	});
}

export function shuffleDeck(cards: Card[], random: () => number = Math.random): Card[] {
	const shuffled = [...cards];

	for (let index = shuffled.length - 1; index > 0; index -= 1) {
		const swapIndex = Math.floor(random() * (index + 1));
		[shuffled[index], shuffled[swapIndex]] = [shuffled[swapIndex], shuffled[index]];
	}

	return shuffled;
}

export function shuffleDeckSecure(cards: Card[]): Card[] {
	const shuffled = [...cards];

	for (let index = shuffled.length - 1; index > 0; index -= 1) {
		const swapIndex = secureRandomInt(index + 1);
		[shuffled[index], shuffled[swapIndex]] = [shuffled[swapIndex], shuffled[index]];
	}

	return shuffled;
}

function secureRandomInt(maxExclusive: number): number {
	const cryptoApi = globalThis.crypto;

	if (!cryptoApi?.getRandomValues) {
		return Math.floor(Math.random() * maxExclusive);
	}

	const bucket = new Uint32Array(1);
	const limit = Math.floor(0xffffffff / maxExclusive) * maxExclusive;

	do {
		cryptoApi.getRandomValues(bucket);
	} while (bucket[0] >= limit);

	return bucket[0] % maxExclusive;
}
