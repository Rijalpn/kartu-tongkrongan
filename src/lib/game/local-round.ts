import { cardCode, createDeck, shuffleDeck, shuffleDeckSecure, sortCards } from './cards';
import { canBeat, evaluateCombo } from './hands';
import { MATCH_TITLES, scoreFinishOrder } from './scoring';
import type { Card, Combo, PlayerId, PlayerStanding } from './types';

export type LocalPlayer = {
	id: PlayerId;
	name: string;
	score: number;
	hand: Card[];
	cardCount?: number;
	latestFinishPosition: number;
	title: string;
	finished: boolean;
};

export type LocalTablePlay = {
	combo: Combo;
	cards: Card[];
	playedById: PlayerId;
};

export type LocalTable = {
	combo: Combo | null;
	cards: Card[];
	playedById: PlayerId | null;
	history: LocalTablePlay[];
};

export type LocalGameState = {
	players: LocalPlayer[];
	order: PlayerId[];
	activePlayerId: PlayerId;
	table: LocalTable;
	skippedPlayerIds: PlayerId[];
	finishOrder: PlayerId[];
	targetScore: number;
	roundNumber: number;
	roundOver: boolean;
	matchOver: boolean;
	matchWinnerId: PlayerId | null;
	message: string;
	log: string[];
};

export type LocalMoveResult = {
	ok: boolean;
	message: string;
	state: LocalGameState;
};

type SeedGamePlayer = {
	id: PlayerId;
	name: string;
	score?: number;
	latestFinishPosition?: number;
	title?: string;
};

type CreateGameOptions = {
	playerCount?: number;
	players?: SeedGamePlayer[];
	starterPlayerId?: PlayerId;
	targetScore?: number;
	random?: () => number;
};

const MAX_LOG_ITEMS = 9;

export function createInitialLocalGame(options: CreateGameOptions = {}): LocalGameState {
	const playerCount = Math.max(1, options.players?.length ?? options.playerCount ?? 4);
	const targetScore = options.targetScore ?? 100;
	const seededPlayers: SeedGamePlayer[] =
		options.players ??
		Array.from({ length: playerCount }, (_, index) => ({
			id: `p${index + 1}`,
			name: `Player ${index + 1}`
		}));
	const order = seededPlayers.map((player) => player.id);
	const activePlayerId =
		options.starterPlayerId && order.includes(options.starterPlayerId)
			? options.starterPlayerId
			: (order[Math.floor((options.random ?? Math.random)() * order.length)] ?? order[0]);
	const hands = dealHands(playerCount, options.random);
	const starterName =
		seededPlayers.find((player) => player.id === activePlayerId)?.name ?? 'Player 1';

	return {
		players: seededPlayers.map((player, index) => ({
			id: player.id,
			name: player.name,
			score: player.score ?? 0,
			hand: hands[index],
			latestFinishPosition: player.latestFinishPosition ?? index + 1,
			title: player.title ?? 'Unranked',
			finished: false
		})),
		order,
		activePlayerId,
		table: emptyTable(),
		skippedPlayerIds: [],
		finishOrder: [],
		targetScore,
		roundNumber: 1,
		roundOver: false,
		matchOver: false,
		matchWinnerId: null,
		message: `${starterName} wins the starter gacha.`,
		log: [`Round 1 starts. ${starterName} opens the table.`]
	};
}

export function startNextRound(state: LocalGameState, random?: () => number): LocalGameState {
	const ranked = rankLocalPlayers(state.players);
	const order = ranked.map((player) => player.id);
	const hands = dealHands(order.length, random);
	const players = state.players.map((player) => {
		const handIndex = order.indexOf(player.id);
		return {
			...player,
			hand: hands[handIndex],
			cardCount: undefined,
			finished: false
		};
	});
	const activePlayerId = order[0];

	return pushLog(
		{
			...state,
			players,
			order,
			activePlayerId,
			table: emptyTable(),
			skippedPlayerIds: [],
			finishOrder: [],
			roundNumber: state.roundNumber + 1,
			roundOver: false,
			matchOver: false,
			matchWinnerId: null,
			message: `${getPlayerName(players, activePlayerId)} starts from the highest standing.`
		},
		`Round ${state.roundNumber + 1} starts from ${getPlayerName(players, activePlayerId)}.`
	);
}

export function playCards(
	state: LocalGameState,
	playerId: PlayerId,
	cards: Card[]
): LocalMoveResult {
	if (state.roundOver || state.matchOver) {
		return fail(state, 'Start a new round first.');
	}

	if (playerId !== state.activePlayerId) {
		return fail(state, 'Wait for the active player turn.');
	}

	const player = getPlayer(state, playerId);
	if (!player || player.finished) {
		return fail(state, 'That player is already finished.');
	}

	if (!cardsBelongToHand(player.hand, cards)) {
		return fail(state, 'Selected cards are not in the active hand.');
	}

	const combo = evaluateCombo(cards);
	if (!combo) {
		return fail(state, 'Invalid combo.');
	}

	if (!canBeat(state.table.combo, combo)) {
		return fail(state, `${comboLabel(combo)} cannot beat ${comboLabel(state.table.combo)}.`);
	}

	const nextPlayers = removeCardsFromPlayer(state.players, playerId, cards);
	const playerAfterMove = getPlayerFromList(nextPlayers, playerId);

	const finishOrder =
		playerAfterMove && playerAfterMove.hand.length === 0 && !state.finishOrder.includes(playerId)
			? [...state.finishOrder, playerId]
			: state.finishOrder;

	if (finishOrder.length >= nextPlayers.length - 1) {
		const table = addTablePlay(state.table, combo, cards, playerId);
		const finalState = completeNormalRound({
			...state,
			players: nextPlayers,
			table,
			skippedPlayerIds: [],
			finishOrder
		});

		const message = `${getPlayerName(nextPlayers, playerId)} plays ${comboLabel(combo)} and closes the round.`;
		return {
			ok: true,
			message,
			state: pushLog({ ...finalState, message }, message)
		};
	}

	const activePlayerId = nextUnfinishedAfter(
		{ ...state, players: nextPlayers, finishOrder },
		playerId
	);
	const message = `${getPlayerName(nextPlayers, playerId)} plays ${comboLabel(combo)}.`;
	const table = addTablePlay(state.table, combo, cards, playerId);

	return {
		ok: true,
		message,
		state: pushLog(
			{
				...state,
				players: markFinished(nextPlayers, finishOrder),
				activePlayerId,
				table,
				skippedPlayerIds: [],
				finishOrder,
				message
			},
			message
		)
	};
}

export function skipActiveTurn(state: LocalGameState, playerId: PlayerId): LocalMoveResult {
	if (state.roundOver || state.matchOver) {
		return fail(state, 'Start a new round first.');
	}

	if (playerId !== state.activePlayerId) {
		return fail(state, 'Only the active player can skip.');
	}

	if (!state.table.combo || !state.table.playedById) {
		return fail(state, 'Fresh table cannot be skipped.');
	}

	const skippedPlayerIds = addUnique(state.skippedPlayerIds, playerId);
	const skipMessage = `${getPlayerName(state.players, playerId)} skips.`;

	if (shouldRefreshTable({ ...state, skippedPlayerIds })) {
		const ownerId = state.table.playedById;
		const ownerFinished = isFinished(state, ownerId);
		const activePlayerId = ownerFinished ? nextUnfinishedAfter(state, ownerId) : ownerId;
		const refreshType = ownerFinished ? 'waris' : 'refresh';
		const message = `${skipMessage} Table ${refreshType} to ${getPlayerName(state.players, activePlayerId)}.`;

		return {
			ok: true,
			message,
			state: pushLog(
				{
					...state,
					activePlayerId,
					table: emptyTable(),
					skippedPlayerIds: [],
					message
				},
				message
			)
		};
	}

	const activePlayerId = nextUnfinishedAfter(state, playerId);

	return {
		ok: true,
		message: skipMessage,
		state: pushLog(
			{
				...state,
				activePlayerId,
				skippedPlayerIds,
				message: skipMessage
			},
			skipMessage
		)
	};
}

export function getActivePlayer(state: LocalGameState): LocalPlayer {
	return getPlayer(state, state.activePlayerId) ?? state.players[0];
}

export function getPlayer(state: LocalGameState, playerId: PlayerId): LocalPlayer | undefined {
	return state.players.find((player) => player.id === playerId);
}

export function comboLabel(combo: Combo | null): string {
	if (!combo) {
		return 'fresh table';
	}

	const labels: Record<Combo['kind'], string> = {
		single: 'single',
		pair: 'pair',
		triple: 'tris',
		straight: 'straight',
		flush: 'flush',
		straightFlush: 'straight flush',
		fullHouse: 'full house',
		fourOfAKind: 'four of a kind'
	};

	return labels[combo.kind];
}

export function rankLocalPlayers(players: LocalPlayer[]): LocalPlayer[] {
	const standings: PlayerStanding[] = players.map((player) => ({
		playerId: player.id,
		score: player.score,
		latestFinishPosition: player.latestFinishPosition
	}));

	return [...players].sort((left, right) => {
		const leftStanding = standings.find((standing) => standing.playerId === left.id);
		const rightStanding = standings.find((standing) => standing.playerId === right.id);

		if (!leftStanding || !rightStanding) {
			return 0;
		}

		if (rightStanding.score !== leftStanding.score) {
			return rightStanding.score - leftStanding.score;
		}

		return leftStanding.latestFinishPosition - rightStanding.latestFinishPosition;
	});
}

function dealHands(playerCount: number, random?: () => number): Card[][] {
	const deck = random ? shuffleDeck(createDeck(), random) : shuffleDeckSecure(createDeck());

	return Array.from({ length: playerCount }, (_, playerIndex) => {
		const start = playerIndex * 13;
		return sortCards(deck.slice(start, start + 13));
	});
}

function completeNormalRound(state: LocalGameState): LocalGameState {
	const remainingPlayers = state.players
		.filter((player) => !state.finishOrder.includes(player.id))
		.map((player) => player.id);
	const finalFinishOrder = [...state.finishOrder, ...remainingPlayers];
	const scoreMap = scoreFinishOrder(finalFinishOrder);
	const scoredPlayers = state.players.map((player) => {
		const finishPosition = finalFinishOrder.indexOf(player.id) + 1;
		return {
			...player,
			score: player.score + (scoreMap.get(player.id) ?? 0),
			latestFinishPosition: finishPosition,
			title: MATCH_TITLES[finishPosition - 1] ?? player.title,
			finished: true
		};
	});
	const winner = rankLocalPlayers(scoredPlayers)[0];
	const matchOver = winner.score >= state.targetScore;
	const order = rankLocalPlayers(scoredPlayers).map((player) => player.id);

	return pushLog(
		{
			...state,
			players: scoredPlayers,
			order,
			finishOrder: finalFinishOrder,
			roundOver: true,
			matchOver,
			matchWinnerId: matchOver ? winner.id : null,
			message: matchOver
				? `${winner.name} reaches ${state.targetScore} and wins the match.`
				: 'Round complete.'
		},
		matchOver
			? `${winner.name} reaches ${state.targetScore} and wins the match.`
			: `Round score: ${finalFinishOrder
					.map(
						(playerId) =>
							`${getPlayerName(scoredPlayers, playerId)} +${scoreMap.get(playerId) ?? 0}`
					)
					.join(', ')}.`
	);
}

function removeCardsFromPlayer(
	players: LocalPlayer[],
	playerId: PlayerId,
	cards: Card[]
): LocalPlayer[] {
	const selectedCodes = new Set(cards.map(cardCode));

	return players.map((player) => {
		if (player.id !== playerId) {
			return player;
		}

		return {
			...player,
			hand: player.hand.filter((card) => !selectedCodes.has(cardCode(card)))
		};
	});
}

function cardsBelongToHand(hand: Card[], cards: Card[]): boolean {
	const handCodes = new Set(hand.map(cardCode));
	return cards.length > 0 && cards.every((card) => handCodes.has(cardCode(card)));
}

function shouldRefreshTable(state: LocalGameState): boolean {
	const ownerId = state.table.playedById;
	if (!ownerId) {
		return false;
	}

	const requiredSkippers = state.players
		.filter((player) => !player.finished && player.id !== ownerId)
		.map((player) => player.id);

	return requiredSkippers.every((playerId) => state.skippedPlayerIds.includes(playerId));
}

function nextUnfinishedAfter(state: LocalGameState, playerId: PlayerId): PlayerId {
	const startIndex = Math.max(0, state.order.indexOf(playerId));

	for (let offset = 1; offset <= state.order.length; offset += 1) {
		const nextId = state.order[(startIndex + offset) % state.order.length];
		if (!isFinished(state, nextId)) {
			return nextId;
		}
	}

	return playerId;
}

function isFinished(state: LocalGameState, playerId: PlayerId): boolean {
	return state.finishOrder.includes(playerId) || getPlayer(state, playerId)?.finished === true;
}

function markFinished(players: LocalPlayer[], finishOrder: PlayerId[]): LocalPlayer[] {
	const finishedIds = new Set(finishOrder);
	return players.map((player) => ({ ...player, finished: finishedIds.has(player.id) }));
}

function getPlayerFromList(players: LocalPlayer[], playerId: PlayerId): LocalPlayer | undefined {
	return players.find((player) => player.id === playerId);
}

function getPlayerName(players: LocalPlayer[], playerId: PlayerId): string {
	return getPlayerFromList(players, playerId)?.name ?? playerId;
}

function addUnique(values: PlayerId[], value: PlayerId): PlayerId[] {
	return values.includes(value) ? values : [...values, value];
}

function emptyTable(): LocalTable {
	return {
		combo: null,
		cards: [],
		playedById: null,
		history: []
	};
}

function addTablePlay(
	table: LocalTable,
	combo: Combo,
	cards: Card[],
	playedById: PlayerId
): LocalTable {
	const sortedCards = sortCards(cards);
	const play = { combo, cards: sortedCards, playedById };

	return {
		combo,
		cards: sortedCards,
		playedById,
		history: [...table.history, play]
	};
}

function pushLog(state: LocalGameState, message: string): LocalGameState {
	return {
		...state,
		log: [message, ...state.log].slice(0, MAX_LOG_ITEMS)
	};
}

function fail(state: LocalGameState, message: string): LocalMoveResult {
	return {
		ok: false,
		message,
		state: { ...state, message }
	};
}
