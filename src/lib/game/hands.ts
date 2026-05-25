import { rankValue, sortCards, suitValue } from './cards';
import type { Card, Combo, Rank } from './types';

export function evaluateCombo(cards: Card[]): Combo | null {
	const sorted = sortCards(cards);
	const rankCounts = countRanks(sorted);

	if (sorted.length === 1) {
		const [card] = sorted;
		return {
			kind: 'single',
			cards: sorted,
			rankValue: rankValue(card.rank),
			suitValue: suitValue(card.suit)
		};
	}

	if (sorted.length === 2 && rankCounts.size === 1) {
		const [first] = sorted;
		return {
			kind: 'pair',
			cards: sorted,
			rankValue: rankValue(first.rank),
			highestSuitValue: Math.max(...sorted.map((card) => suitValue(card.suit)))
		};
	}

	if (sorted.length === 3 && rankCounts.size === 1) {
		const [first] = sorted;
		return {
			kind: 'triple',
			cards: sorted,
			rankValue: rankValue(first.rank)
		};
	}

	if (sorted.length !== 5) {
		return null;
	}

	const straightPower = getStraightPower(sorted);
	const flushSuit = getFlushSuit(sorted);
	const fullHouseTripleRank = getFullHouseTripleRank(rankCounts);
	const fourOfAKindRank = getFourOfAKindRank(rankCounts);

	if (fourOfAKindRank) {
		return {
			kind: 'fourOfAKind',
			cards: sorted,
			rankValue: rankValue(fourOfAKindRank)
		};
	}

	if (fullHouseTripleRank) {
		return {
			kind: 'fullHouse',
			cards: sorted,
			tripleRankValue: rankValue(fullHouseTripleRank)
		};
	}

	if (straightPower && flushSuit) {
		return {
			kind: 'straightFlush',
			cards: sorted,
			startRankValue: straightPower.startRankValue,
			startSuitValue: straightPower.startSuitValue
		};
	}

	if (straightPower) {
		return {
			kind: 'straight',
			cards: sorted,
			startRankValue: straightPower.startRankValue,
			startSuitValue: straightPower.startSuitValue
		};
	}

	if (flushSuit) {
		return {
			kind: 'flush',
			cards: sorted,
			suitValue: suitValue(flushSuit)
		};
	}

	return null;
}

export function canBeat(current: Combo | null, challenger: Combo | null): boolean {
	if (!challenger) {
		return false;
	}

	if (!current) {
		return true;
	}

	if (current.kind === challenger.kind) {
		return compareSameKind(current, challenger) > 0;
	}

	if (current.kind === 'straight') {
		return ['flush', 'straightFlush', 'fullHouse', 'fourOfAKind'].includes(challenger.kind);
	}

	if (current.kind === 'flush') {
		return ['straight', 'straightFlush', 'fullHouse', 'fourOfAKind'].includes(challenger.kind);
	}

	if (current.kind === 'straightFlush') {
		return ['fullHouse', 'fourOfAKind'].includes(challenger.kind);
	}

	if (current.kind === 'fullHouse') {
		return challenger.kind === 'fourOfAKind';
	}

	return false;
}

function compareSameKind(current: Combo, challenger: Combo): number {
	switch (current.kind) {
		case 'single': {
			if (challenger.kind !== 'single') return Number.NEGATIVE_INFINITY;
			return comparePower(
				[current.rankValue, current.suitValue],
				[challenger.rankValue, challenger.suitValue]
			);
		}
		case 'pair': {
			if (challenger.kind !== 'pair') return Number.NEGATIVE_INFINITY;
			return comparePower(
				[current.rankValue, current.highestSuitValue],
				[challenger.rankValue, challenger.highestSuitValue]
			);
		}
		case 'triple': {
			if (challenger.kind !== 'triple') return Number.NEGATIVE_INFINITY;
			return challenger.rankValue - current.rankValue;
		}
		case 'straight': {
			if (challenger.kind !== 'straight') return Number.NEGATIVE_INFINITY;
			return comparePower(
				[current.startRankValue, current.startSuitValue],
				[challenger.startRankValue, challenger.startSuitValue]
			);
		}
		case 'flush': {
			if (challenger.kind !== 'flush') return Number.NEGATIVE_INFINITY;
			return challenger.suitValue - current.suitValue;
		}
		case 'straightFlush': {
			if (challenger.kind !== 'straightFlush') return Number.NEGATIVE_INFINITY;
			return comparePower(
				[current.startRankValue, current.startSuitValue],
				[challenger.startRankValue, challenger.startSuitValue]
			);
		}
		case 'fullHouse': {
			if (challenger.kind !== 'fullHouse') return Number.NEGATIVE_INFINITY;
			return challenger.tripleRankValue - current.tripleRankValue;
		}
		case 'fourOfAKind': {
			if (challenger.kind !== 'fourOfAKind') return Number.NEGATIVE_INFINITY;
			return challenger.rankValue - current.rankValue;
		}
	}
}

function comparePower(current: number[], challenger: number[]): number {
	for (let index = 0; index < current.length; index += 1) {
		const difference = challenger[index] - current[index];
		if (difference !== 0) {
			return difference;
		}
	}

	return 0;
}

function countRanks(cards: Card[]): Map<Rank, number> {
	const counts = new Map<Rank, number>();

	for (const card of cards) {
		counts.set(card.rank, (counts.get(card.rank) ?? 0) + 1);
	}

	return counts;
}

function getStraightPower(
	cards: Card[]
): { startRankValue: number; startSuitValue: number } | null {
	const rankValues = cards.map((card) => rankValue(card.rank));
	const uniqueRankValues = new Set(rankValues);

	if (uniqueRankValues.size !== cards.length) {
		return null;
	}

	const sortedRankValues = [...uniqueRankValues].sort((left, right) => left - right);
	const isConsecutive = sortedRankValues.every((value, index, values) => {
		return index === 0 || value === values[index - 1] + 1;
	});

	if (!isConsecutive) {
		return null;
	}

	const startRankValue = sortedRankValues[0];
	const startCard = cards.find((card) => rankValue(card.rank) === startRankValue);

	if (!startCard) {
		return null;
	}

	return {
		startRankValue,
		startSuitValue: suitValue(startCard.suit)
	};
}

function getFlushSuit(cards: Card[]): Card['suit'] | null {
	const [first] = cards;
	return cards.every((card) => card.suit === first.suit) ? first.suit : null;
}

function getFullHouseTripleRank(rankCounts: Map<Rank, number>): Rank | null {
	if (rankCounts.size !== 2) {
		return null;
	}

	for (const [rank, count] of rankCounts) {
		if (count === 3) {
			return rank;
		}
	}

	return null;
}

function getFourOfAKindRank(rankCounts: Map<Rank, number>): Rank | null {
	for (const [rank, count] of rankCounts) {
		if (count === 4) {
			return rank;
		}
	}

	return null;
}
