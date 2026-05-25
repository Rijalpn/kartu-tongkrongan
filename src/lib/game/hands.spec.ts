import { describe, expect, it } from 'vitest';
import { createDeck } from './cards';
import { canBeat, evaluateCombo, isBombPairTwos } from './hands';
import type { Card, Rank, Suit } from './types';

describe('tongkrongan card rules', () => {
	it('creates a 52-card deck without jokers', () => {
		const deck = createDeck();

		expect(deck).toHaveLength(52);
		expect(new Set(deck.map((card) => `${card.rank}-${card.suit}`))).toHaveLength(52);
	});

	it('compares identical straight sequences by the starting card suit', () => {
		const current = combo([
			['3', 'diamond'],
			['4', 'club'],
			['5', 'heart'],
			['6', 'spade'],
			['7', 'diamond']
		]);
		const challenger = combo([
			['3', 'spade'],
			['4', 'diamond'],
			['5', 'club'],
			['6', 'heart'],
			['7', 'club']
		]);

		expect(canBeat(current, challenger)).toBe(true);
	});

	it('lets any straight answer a flush, including a spade flush', () => {
		const spadeFlush = combo([
			['3', 'spade'],
			['5', 'spade'],
			['8', 'spade'],
			['J', 'spade'],
			['A', 'spade']
		]);
		const lowStraight = combo([
			['3', 'diamond'],
			['4', 'club'],
			['5', 'heart'],
			['6', 'spade'],
			['7', 'diamond']
		]);

		expect(canBeat(spadeFlush, lowStraight)).toBe(true);
	});

	it('lets any flush answer a straight', () => {
		const straight = combo([
			['8', 'diamond'],
			['9', 'club'],
			['10', 'heart'],
			['J', 'spade'],
			['Q', 'diamond']
		]);
		const diamondFlush = combo([
			['3', 'diamond'],
			['5', 'diamond'],
			['8', 'diamond'],
			['J', 'diamond'],
			['A', 'diamond']
		]);

		expect(canBeat(straight, diamondFlush)).toBe(true);
	});

	it('only lets a full house answer a straight flush', () => {
		const straightFlush = combo([
			['3', 'heart'],
			['4', 'heart'],
			['5', 'heart'],
			['6', 'heart'],
			['7', 'heart']
		]);
		const fullHouse = combo([
			['4', 'diamond'],
			['4', 'club'],
			['4', 'spade'],
			['9', 'heart'],
			['9', 'spade']
		]);
		const spadeFlush = combo([
			['3', 'spade'],
			['5', 'spade'],
			['8', 'spade'],
			['J', 'spade'],
			['A', 'spade']
		]);

		expect(canBeat(straightFlush, fullHouse)).toBe(true);
		expect(canBeat(straightFlush, spadeFlush)).toBe(false);
	});

	it('compares full houses by the triple rank', () => {
		const sevens = combo([
			['7', 'diamond'],
			['7', 'club'],
			['7', 'heart'],
			['K', 'diamond'],
			['K', 'spade']
		]);
		const eights = combo([
			['8', 'diamond'],
			['8', 'club'],
			['8', 'heart'],
			['3', 'diamond'],
			['3', 'spade']
		]);

		expect(canBeat(sevens, eights)).toBe(true);
	});

	it('lets a pair of twos bomb four of a kind only', () => {
		const fourKings = combo([
			['K', 'diamond'],
			['K', 'club'],
			['K', 'heart'],
			['K', 'spade']
		]);
		const bomb = combo([
			['2', 'diamond'],
			['2', 'spade']
		]);
		const singleAce = combo([['A', 'spade']]);

		expect(isBombPairTwos(bomb!)).toBe(true);
		expect(canBeat(fourKings, bomb)).toBe(true);
		expect(canBeat(singleAce, bomb)).toBe(false);
	});
});

function combo(cards: Array<[Rank, Suit]>) {
	return evaluateCombo(cards.map(([rank, suit]): Card => ({ rank, suit })));
}
