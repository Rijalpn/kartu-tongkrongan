import { RANKS, SUITS, type Card } from '$lib/game/types';
import {
	createInitialLocalGame,
	type LocalGameState,
	type LocalPlayer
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
