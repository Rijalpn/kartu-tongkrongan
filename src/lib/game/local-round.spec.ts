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
		expect(result.state.table.history).toHaveLength(1);
		expect(result.state.activePlayerId).toBe('p2');
		expect(result.state.players[0].hand).toHaveLength(1);
	});

	it('keeps played cards stacked until the table refreshes', () => {
		const state = makeState({
			activePlayerId: 'p1',
			players: [
				player('p1', [card('3', 'diamond'), card('9', 'heart')]),
				player('p2', [card('4', 'diamond'), card('10', 'heart')]),
				player('p3', [card('5', 'diamond')])
			]
		});

		const firstPlay = playCards(state, 'p1', [card('3', 'diamond')]).state;
		const secondPlay = playCards(firstPlay, 'p2', [card('4', 'diamond')]).state;
		const firstSkip = skipActiveTurn(secondPlay, 'p3').state;
		const refresh = skipActiveTurn(firstSkip, 'p1').state;

		expect(secondPlay.table.history.map((play) => play.playedById)).toEqual(['p1', 'p2']);
		expect(secondPlay.table.history.map((play) => play.cards[0])).toEqual([
			card('3', 'diamond'),
			card('4', 'diamond')
		]);
		expect(refresh.activePlayerId).toBe('p2');
		expect(refresh.table.history).toHaveLength(0);
		expect(refresh.table.combo).toBeNull();
	});

	it('refreshes the table back to the last non-finished player after everyone else skips', () => {
		const state = makeState({
			activePlayerId: 'p2',
			table: table([card('7', 'heart')], 'p1'),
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
			table: table([card('2', 'spade')], 'p1'),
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
			table: table(
				[
					card('K', 'diamond'),
					card('K', 'club'),
					card('K', 'heart'),
					card('8', 'diamond'),
					card('8', 'spade')
				],
				'p1'
			),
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
			table: table([card('3', 'diamond')], 'p1'),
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

	it('reorders the next clockwise table by score after round scoring', () => {
		const state = makeState({
			activePlayerId: 'p3',
			finishOrder: ['p2'],
			table: table([card('3', 'diamond')], 'p2'),
			players: [
				player('p1', [card('5', 'diamond')]),
				player('p2', [], true),
				player('p3', [card('4', 'diamond')])
			]
		});

		const result = playCards(state, 'p3', [card('4', 'diamond')]);

		expect(result.ok).toBe(true);
		expect(result.state.roundOver).toBe(true);
		expect(result.state.finishOrder).toEqual(['p2', 'p3', 'p1']);
		expect(result.state.order).toEqual(['p2', 'p3', 'p1']);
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
		table: { combo: null, cards: [], playedById: null, history: [] },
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

function table(cards: Card[], playedById: PlayerId): LocalGameState['table'] {
	const combo = evaluateCombo(cards);

	if (!combo) {
		throw new Error('Invalid test combo.');
	}

	return {
		combo,
		cards,
		playedById,
		history: [{ combo, cards, playedById }]
	};
}
