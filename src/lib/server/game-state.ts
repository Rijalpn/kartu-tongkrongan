import { RANKS, SUITS, type Card } from '$lib/game/types';
import {
	createInitialLocalGame,
	type LocalGameState,
	type LocalPlayer,
	type LocalTable
} from '$lib/game/local-round';

export type PublicLocalPlayer = LocalPlayer & {
	cardCount: number;
};

export type PublicLocalGameState = Omit<LocalGameState, 'players'> & {
	players: PublicLocalPlayer[];
};

type RoomGamePlayerRow = {
	id: string;
	username: string;
	title: string;
	seat_index: number;
};

export function parseStoredGame(value: string | null | undefined): LocalGameState | null {
	if (!value) {
		return null;
	}

	try {
		return JSON.parse(value) as LocalGameState;
	} catch {
		return null;
	}
}

export function serializeGame(state: LocalGameState): string {
	return JSON.stringify(state);
}

export async function createGameForRoom(
	db: D1Database,
	roomId: string,
	targetScore: number
): Promise<LocalGameState> {
	const rows = await db
		.prepare(
			`SELECT
				users.id,
				users.username,
				users.title,
				room_players.seat_index
			FROM room_players
			JOIN users ON users.id = room_players.user_id
			WHERE room_players.room_id = ?1
			ORDER BY room_players.seat_index`
		)
		.bind(roomId)
		.all<RoomGamePlayerRow>();
	const players = (rows.results ?? []).map((row, index) => ({
		id: row.id,
		name: row.username,
		title: row.title || 'Unranked',
		score: 0,
		latestFinishPosition: index + 1
	}));

	return createInitialLocalGame({
		players,
		playerCount: players.length,
		targetScore
	});
}

export function sanitizeGameForUser(state: LocalGameState, userId: string): PublicLocalGameState {
	return {
		...state,
		players: state.players.map((player) => ({
			...player,
			cardCount: player.hand.length,
			hand: player.id === userId ? player.hand : []
		}))
	};
}

export function removePlayerFromGame(state: LocalGameState, userId: string): LocalGameState {
	const leavingPlayer = state.players.find((player) => player.id === userId);

	if (!leavingPlayer) {
		return state;
	}

	const players = state.players.filter((player) => player.id !== userId);
	const order = state.order.filter((playerId) => playerId !== userId);
	const activePlayerId = resolveActiveAfterLeave(state, userId, order, players);
	const message = `${leavingPlayer.name} left the room. Table refreshed.`;

	return {
		...state,
		players,
		order,
		activePlayerId,
		table: emptyServerTable(),
		skippedPlayerIds: state.skippedPlayerIds.filter((playerId) => playerId !== userId),
		finishOrder: state.finishOrder.filter((playerId) => playerId !== userId),
		roundOver: players.length <= 1 ? true : state.roundOver,
		matchOver: players.length <= 1 ? true : state.matchOver,
		message,
		log: [message, ...state.log].slice(0, 9)
	};
}

export function sanitizeCards(value: unknown): Card[] | null {
	if (!Array.isArray(value) || value.length === 0 || value.length > 5) {
		return null;
	}

	const cards: Card[] = [];
	const seen = new Set<string>();

	for (const item of value) {
		if (!item || typeof item !== 'object') {
			return null;
		}

		const rank = 'rank' in item ? item.rank : undefined;
		const suit = 'suit' in item ? item.suit : undefined;

		if (
			typeof rank !== 'string' ||
			typeof suit !== 'string' ||
			!RANKS.includes(rank as Card['rank']) ||
			!SUITS.includes(suit as Card['suit'])
		) {
			return null;
		}

		const code = `${rank}-${suit}`;
		if (seen.has(code)) {
			return null;
		}

		seen.add(code);
		cards.push({ rank: rank as Card['rank'], suit: suit as Card['suit'] });
	}

	return cards;
}

export async function persistMatchResults(
	db: D1Database,
	state: LocalGameState,
	previousMatchOver: boolean
): Promise<void> {
	if (!state.matchOver || previousMatchOver) {
		return;
	}

	await Promise.all(
		state.players.map((player) =>
			db
				.prepare(
					`UPDATE users
					SET title = ?1,
						games_played = games_played + 1,
						updated_at = CURRENT_TIMESTAMP
					WHERE id = ?2`
				)
				.bind(player.title, player.id)
				.run()
		)
	);
}

function resolveActiveAfterLeave(
	state: LocalGameState,
	userId: string,
	order: string[],
	players: LocalPlayer[]
): string {
	const currentActiveStillHere =
		state.activePlayerId !== userId && order.includes(state.activePlayerId);

	if (currentActiveStillHere) {
		return state.activePlayerId;
	}

	const previousIndex = Math.max(0, state.order.indexOf(userId));
	const unfinishedIds = new Set(
		players.filter((player) => !player.finished).map((player) => player.id)
	);

	for (let offset = 0; offset <= state.order.length; offset += 1) {
		const nextId = state.order[(previousIndex + offset) % state.order.length];

		if (nextId !== userId && order.includes(nextId) && unfinishedIds.has(nextId)) {
			return nextId;
		}
	}

	return order[0] ?? players[0]?.id ?? state.activePlayerId;
}

function emptyServerTable(): LocalTable {
	return {
		combo: null,
		cards: [],
		playedById: null,
		history: []
	};
}
