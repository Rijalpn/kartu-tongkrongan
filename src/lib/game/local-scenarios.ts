import { cardCode, sortCards } from './cards';
import { evaluateCombo } from './hands';
import type { LocalGameState, LocalPlayer, LocalTable } from './local-round';
import type { Card, PlayerId, Rank, Suit } from './types';

export type LocalScenarioId =
	| 'straight-vs-flush'
	| 'flush-vs-straight'
	| 'full-house-ladder'
	| 'four-kind-top'
	| 'waris-finished-owner'
	| 'finish-scoring';

export type LocalScenario = {
	id: LocalScenarioId;
	label: string;
	summary: string;
};

export type LoadedLocalScenario = {
	scenario: LocalScenario;
	state: LocalGameState;
	selectedCardCodes: string[];
};

export const LOCAL_SCENARIOS: LocalScenario[] = [
	{
		id: 'straight-vs-flush',
		label: 'Straight vs Flush',
		summary: 'Table straight. Raka can answer with any flush.'
	},
	{
		id: 'flush-vs-straight',
		label: 'Flush vs Straight',
		summary: 'Table spade flush. Raka can answer with a low straight.'
	},
	{
		id: 'full-house-ladder',
		label: 'Full House',
		summary: 'Table full house 7. Raka can answer with full house 8.'
	},
	{
		id: 'four-kind-top',
		label: 'Four Kind Top',
		summary: 'Table full house. Raka can answer with four aces plus a kicker.'
	},
	{
		id: 'waris-finished-owner',
		label: 'Waris',
		summary: 'Host is finished with 2 spade. Everyone can skip to waris.'
	},
	{
		id: 'finish-scoring',
		label: 'Finish Score',
		summary: 'Raka can empty hand and close the normal round scoring.'
	}
];

export function loadLocalScenario(id: LocalScenarioId, targetScore: number): LoadedLocalScenario {
	const scenario = LOCAL_SCENARIOS.find((item) => item.id === id) ?? LOCAL_SCENARIOS[0];
	const loaded = scenarioBuilders[scenario.id](targetScore);

	return {
		scenario,
		...loaded
	};
}

const scenarioBuilders: Record<
	LocalScenarioId,
	(targetScore: number) => Omit<LoadedLocalScenario, 'scenario'>
> = {
	'straight-vs-flush': (targetScore) => {
		const selectedCards = [
			card('4', 'heart'),
			card('6', 'heart'),
			card('9', 'heart'),
			card('Q', 'heart'),
			card('A', 'heart')
		];

		return {
			state: scenarioState({
				targetScore,
				activePlayerId: 'p2',
				table: table(
					[
						card('3', 'diamond'),
						card('4', 'club'),
						card('5', 'heart'),
						card('6', 'spade'),
						card('7', 'diamond')
					],
					'p1'
				),
				players: [
					player('p1', 'Host', [
						card('8', 'diamond'),
						card('8', 'club'),
						card('10', 'diamond'),
						card('K', 'club')
					]),
					player('p2', 'Raka', [
						...selectedCards,
						card('3', 'club'),
						card('5', 'spade'),
						card('7', 'club'),
						card('9', 'diamond'),
						card('J', 'diamond')
					]),
					player('p3', 'Dimas', [card('4', 'diamond'), card('10', 'club'), card('K', 'heart')]),
					player('p4', 'Bima', [card('6', 'club'), card('J', 'club'), card('A', 'diamond')])
				],
				message: 'Scenario: answer straight with a flush.'
			}),
			selectedCardCodes: selectedCards.map(cardCode)
		};
	},
	'flush-vs-straight': (targetScore) => {
		const selectedCards = [
			card('3', 'club'),
			card('4', 'diamond'),
			card('5', 'heart'),
			card('6', 'spade'),
			card('7', 'club')
		];

		return {
			state: scenarioState({
				targetScore,
				activePlayerId: 'p2',
				table: table(
					[
						card('8', 'spade'),
						card('9', 'spade'),
						card('10', 'spade'),
						card('Q', 'spade'),
						card('A', 'spade')
					],
					'p1'
				),
				players: [
					player('p1', 'Host', [card('3', 'diamond'), card('Q', 'club'), card('K', 'club')]),
					player('p2', 'Raka', [
						...selectedCards,
						card('8', 'diamond'),
						card('J', 'heart'),
						card('K', 'diamond')
					]),
					player('p3', 'Dimas', [card('4', 'club'), card('9', 'diamond'), card('A', 'heart')]),
					player('p4', 'Bima', [card('5', 'diamond'), card('10', 'club'), card('2', 'club')])
				],
				message: 'Scenario: answer spade flush with any straight.'
			}),
			selectedCardCodes: selectedCards.map(cardCode)
		};
	},
	'full-house-ladder': (targetScore) => {
		const selectedCards = [
			card('8', 'diamond'),
			card('8', 'club'),
			card('8', 'heart'),
			card('3', 'club'),
			card('3', 'spade')
		];

		return {
			state: scenarioState({
				targetScore,
				activePlayerId: 'p2',
				table: table(
					[
						card('7', 'diamond'),
						card('7', 'club'),
						card('7', 'spade'),
						card('K', 'diamond'),
						card('K', 'spade')
					],
					'p1'
				),
				players: [
					player('p1', 'Host', [card('4', 'club'), card('9', 'club'), card('J', 'club')]),
					player('p2', 'Raka', [
						...selectedCards,
						card('5', 'heart'),
						card('Q', 'diamond'),
						card('A', 'club')
					]),
					player('p3', 'Dimas', [card('4', 'diamond'), card('10', 'diamond'), card('2', 'heart')]),
					player('p4', 'Bima', [card('5', 'diamond'), card('J', 'diamond'), card('2', 'spade')])
				],
				message: 'Scenario: full house 8 beats full house 7.'
			}),
			selectedCardCodes: selectedCards.map(cardCode)
		};
	},
	'four-kind-top': (targetScore) => {
		const selectedCards = [
			card('A', 'diamond'),
			card('A', 'club'),
			card('A', 'heart'),
			card('A', 'spade'),
			card('5', 'heart')
		];

		return {
			state: scenarioState({
				targetScore,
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
					player('p1', 'Host', [card('3', 'diamond'), card('4', 'club'), card('9', 'club')]),
					player('p2', 'Raka', [...selectedCards, card('9', 'diamond'), card('Q', 'club')]),
					player('p3', 'Dimas', [card('4', 'diamond'), card('7', 'club'), card('10', 'heart')]),
					player('p4', 'Bima', [card('5', 'diamond'), card('8', 'club'), card('K', 'heart')])
				],
				message: 'Scenario: four of a kind beats any full house.'
			}),
			selectedCardCodes: selectedCards.map(cardCode)
		};
	},
	'waris-finished-owner': (targetScore) => {
		return {
			state: scenarioState({
				targetScore,
				activePlayerId: 'p2',
				finishOrder: ['p1'],
				table: table([card('2', 'spade')], 'p1'),
				players: [
					player('p1', 'Host', [], true),
					player('p2', 'Raka', [card('3', 'diamond'), card('5', 'club')]),
					player('p3', 'Dimas', [card('4', 'diamond'), card('6', 'club')]),
					player('p4', 'Bima', [card('7', 'diamond'), card('8', 'club')])
				],
				message: 'Scenario: skip everyone to test waris.'
			}),
			selectedCardCodes: []
		};
	},
	'finish-scoring': (targetScore) => {
		const selectedCards = [card('4', 'diamond')];

		return {
			state: scenarioState({
				targetScore,
				activePlayerId: 'p2',
				finishOrder: ['p1'],
				table: table([card('3', 'diamond')], 'p1'),
				players: [
					player('p1', 'Host', [], true),
					player('p2', 'Raka', selectedCards),
					player('p3', 'Dimas', [card('5', 'diamond')]),
					player('p4', 'Bima', [card('6', 'diamond')])
				],
				message: 'Scenario: Raka empties hand and scoring closes the round.'
			}),
			selectedCardCodes: selectedCards.map(cardCode)
		};
	}
};

type ScenarioStateOptions = {
	targetScore: number;
	activePlayerId: PlayerId;
	table: LocalTable;
	players: LocalPlayer[];
	finishOrder?: PlayerId[];
	message: string;
};

function scenarioState(options: ScenarioStateOptions): LocalGameState {
	return {
		players: options.players,
		order: options.players.map((playerItem) => playerItem.id),
		activePlayerId: options.activePlayerId,
		table: options.table,
		skippedPlayerIds: [],
		finishOrder: options.finishOrder ?? [],
		targetScore: options.targetScore,
		roundNumber: 1,
		roundOver: false,
		matchOver: false,
		matchWinnerId: null,
		message: options.message,
		log: [options.message]
	};
}

function table(cards: Card[], playedById: PlayerId): LocalTable {
	const combo = evaluateCombo(cards);
	const sortedCards = sortCards(cards);

	if (!combo) {
		throw new Error('Invalid scenario table combo.');
	}

	return {
		combo,
		cards: sortedCards,
		playedById,
		history: [{ combo, cards: sortedCards, playedById }]
	};
}

function player(
	id: PlayerId,
	name: string,
	hand: Card[],
	finished = false,
	score = 0
): LocalPlayer {
	return {
		id,
		name,
		score,
		hand: sortCards(hand),
		latestFinishPosition: Number(id.slice(1)),
		title: 'Unranked',
		finished
	};
}

function card(rank: Rank, suit: Suit): Card {
	return { rank, suit };
}
