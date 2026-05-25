import { describe, expect, it } from 'vitest';
import { evaluateCombo } from './hands';
import {
	comboLabel,
	playCards,
	skipActiveTurn,
	type LocalGameState,
	type LocalPlayer
} from './local-round';
import type { Card, PlayerId, Rank, Suit } from './types';

describe('local gameplay prototype flow', () => {
	it('plays a valid card, updates the table, and advances clockwise', () => {
		const state = makeState({
			activePlayerId: 'p1',
			players: [
				player('p1', [card('3', 'diamond'), card('4', 'club')]),
				player('p2', [card('5', 'diamond')]),
				player('p3', [card('6', 'diamond')])
			]
		});

		const result = playCards(state, 'p1', [card('3', 'diamond')]);

		expect(result.ok).toBe(true);
		expect(result.state.table.combo?.kind).toBe('single');
		expect(result.state.table.playedById).toBe('p1');
		expect(result.state.activePlayerId).toBe('p2');
		expect(result.state.players[0].hand).toHaveLength(1);
	});

	it('refreshes the table back to the last non-finished player after everyone else skips', () => {
		const state = makeState({
			activePlayerId: 'p2',
			table: {
				combo: evaluateCombo([card('7', 'heart')]),
				cards: [card('7', 'heart')],
				playedById: 'p1'
			},
			players: [
				player('p1', [card('9', 'diamond')]),
				player('p2', [card('3', 'diamond')]),
				player('p3', [card('4', 'diamond')])
			]
		});

		const firstSkip = skipActiveTurn(state, 'p2').state;
		const secondSkip = skipActiveTurn(firstSkip, 'p3').state;

		expect(firstSkip.activePlayerId).toBe('p3');
		expect(secondSkip.activePlayerId).toBe('p1');
		expect(secondSkip.table.combo).toBeNull();
		expect(secondSkip.message).toContain('refresh');
	});

	it('waris the table when the finished owner cannot be answered', () => {
		const state = makeState({
			activePlayerId: 'p2',
			finishOrder: ['p1'],
			table: {
				combo: evaluateCombo([card('2', 'spade')]),
				cards: [card('2', 'spade')],
				playedById: 'p1'
			},
			players: [
				player('p1', [], true),
				player('p2', [card('3', 'diamond')]),
				player('p3', [card('4', 'diamond')])
			]
		});

		const firstSkip = skipActiveTurn(state, 'p2').state;
		const secondSkip = skipActiveTurn(firstSkip, 'p3').state;

		expect(secondSkip.activePlayerId).toBe('p2');
		expect(secondSkip.table.combo).toBeNull();
		expect(secondSkip.message).toContain('waris');
	});

	it('lets five-card four of a kind beat a full house as a normal play', () => {
		const state = makeState({
			activePlayerId: 'p2',
			table: {
				combo: evaluateCombo([
					card('K', 'diamond'),
					card('K', 'club'),
					card('K', 'heart'),
					card('8', 'diamond'),
					card('8', 'spade')
				]),
				cards: [
					card('K', 'diamond'),
					card('K', 'club'),
					card('K', 'heart'),
					card('8', 'diamond'),
					card('8', 'spade')
				],
				playedById: 'p1'
			},
			players: [
				player('p1', [card('3', 'diamond')]),
				player('p2', [
					card('A', 'diamond'),
					card('A', 'club'),
					card('A', 'heart'),
					card('A', 'spade'),
					card('4', 'diamond'),
					card('2', 'spade')
				]),
				player('p3', [card('4', 'diamond')])
			]
		});

		const result = playCards(state, 'p2', [
			card('A', 'diamond'),
			card('A', 'club'),
			card('A', 'heart'),
			card('A', 'spade'),
			card('4', 'diamond')
		]);

		expect(result.ok).toBe(true);
		expect(result.state.roundOver).toBe(false);
		expect(result.state.players[1].score).toBe(0);
		expect(comboLabel(result.state.table.combo)).toBe('four of a kind');
		expect(result.state.table.cards).toHaveLength(5);
	});

	it('scores normal finish order when the next player empties their hand', () => {
		const state = makeState({
			activePlayerId: 'p2',
			finishOrder: ['p1'],
			table: {
				combo: evaluateCombo([card('3', 'diamond')]),
				cards: [card('3', 'diamond')],
				playedById: 'p1'
			},
			players: [
				player('p1', [], true),
				player('p2', [card('4', 'diamond')]),
				player('p3', [card('5', 'diamond')])
			]
		});

		const result = playCards(state, 'p2', [card('4', 'diamond')]);

		expect(result.ok).toBe(true);
		expect(result.state.roundOver).toBe(true);
		expect(result.state.finishOrder).toEqual(['p1', 'p2', 'p3']);
		expect(result.state.players.map((testPlayer) => testPlayer.score)).toEqual([3, 2, 1]);
	});
});

function makeState(overrides: Partial<LocalGameState>): LocalGameState {
	const players = overrides.players ?? [
		player('p1', [card('3', 'diamond')]),
		player('p2', [card('4', 'diamond')]),
		player('p3', [card('5', 'diamond')])
	];

	return {
		players,
		order: players.map((testPlayer) => testPlayer.id),
		activePlayerId: players[0].id,
		table: { combo: null, cards: [], playedById: null },
		skippedPlayerIds: [],
		finishOrder: [],
		targetScore: 100,
		roundNumber: 1,
		roundOver: false,
		matchOver: false,
		matchWinnerId: null,
		message: '',
		log: [],
		...overrides
	};
}

function player(id: PlayerId, hand: Card[], finished = false): LocalPlayer {
	return {
		id,
		name: id.toUpperCase(),
		score: 0,
		hand,
		latestFinishPosition: Number(id.slice(1)),
		title: 'Unranked',
		finished
	};
}

function card(rank: Rank, suit: Suit): Card {
	return { rank, suit };
}
