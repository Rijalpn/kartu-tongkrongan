import { toPublicUser } from '$lib/server/auth';

export type RoomStatus = 'Lobby' | 'Playing';

export type RoomPlayer = {
	name: string;
	avatar: string;
	title: string;
	status: 'Master' | 'Ready' | 'Waiting' | 'Bot';
	score: number;
};

export type RoomInfo = {
	code: string;
	masterName: string;
	masterUserId: string;
	playerCount: 3 | 4;
	occupiedSeats: number;
	targetScore: number;
	roundsPlayed: number;
	totalMoves: number;
	status: RoomStatus;
	players: RoomPlayer[];
};

type RoomRow = {
	id: string;
	code: string;
	master_user_id: string;
	master_username: string;
	player_count: number;
	target_score: number;
	rounds_played: number;
	total_moves: number;
	status: RoomStatus;
};

type RoomPlayerRow = {
	seat_index: number;
	status: 'Master' | 'Ready';
	id: string;
	email: string;
	username: string;
	title: string;
	games_played: number;
};

export function normalizeRoomCode(code: string): string {
	return code
		.trim()
		.replace(/[^a-z0-9]/gi, '')
		.toUpperCase()
		.slice(0, 6);
}

export function clampPlayerCount(value: unknown): 3 | 4 {
	return Number(value) === 3 ? 3 : 4;
}

export function clampTargetScore(value: unknown): number {
	const targetScore = Number(value);

	if (!Number.isFinite(targetScore)) {
		return 100;
	}

	return Math.max(10, Math.min(500, Math.round(targetScore)));
}

export function createRoomCode(): string {
	const alphabet = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
	return Array.from(
		{ length: 5 },
		() => alphabet[Math.floor(Math.random() * alphabet.length)]
	).join('');
}

export async function getRoomByCode(db: D1Database, code: string): Promise<RoomInfo | null> {
	const room = await db
		.prepare(
			`SELECT
				rooms.id,
				rooms.code,
				rooms.master_user_id,
				users.username AS master_username,
				rooms.player_count,
				rooms.target_score,
				rooms.rounds_played,
				rooms.total_moves,
				rooms.status
			FROM rooms
			JOIN users ON users.id = rooms.master_user_id
			WHERE rooms.code = ?1`
		)
		.bind(normalizeRoomCode(code))
		.first<RoomRow>();

	if (!room) {
		return null;
	}

	const playerRows = await db
		.prepare(
			`SELECT
				room_players.seat_index,
				room_players.status,
				users.id,
				users.email,
				users.username,
				users.title,
				users.games_played
			FROM room_players
			JOIN users ON users.id = room_players.user_id
			WHERE room_players.room_id = ?1
			ORDER BY room_players.seat_index`
		)
		.bind(room.id)
		.all<RoomPlayerRow>();

	return toRoomInfo(room, playerRows.results ?? []);
}

export async function findOpenSeat(
	db: D1Database,
	roomId: string,
	playerCount: number
): Promise<number | null> {
	const rows = await db
		.prepare('SELECT seat_index FROM room_players WHERE room_id = ?1 ORDER BY seat_index')
		.bind(roomId)
		.all<{ seat_index: number }>();
	const occupiedSeats = new Set((rows.results ?? []).map((row) => row.seat_index));

	for (let index = 0; index < playerCount; index += 1) {
		if (!occupiedSeats.has(index)) {
			return index;
		}
	}

	return null;
}

export async function touchRoomPlayer(
	db: D1Database,
	roomId: string,
	userId: string
): Promise<void> {
	await db
		.prepare(
			'UPDATE room_players SET last_seen_at = CURRENT_TIMESTAMP WHERE room_id = ?1 AND user_id = ?2'
		)
		.bind(roomId, userId)
		.run();
}

function toRoomInfo(room: RoomRow, playerRows: RoomPlayerRow[]): RoomInfo {
	const playersBySeat = new Map(playerRows.map((player) => [player.seat_index, player]));
	const players: RoomPlayer[] = [];

	for (let index = 0; index < room.player_count; index += 1) {
		const player = playersBySeat.get(index);

		if (player) {
			players.push(toRoomPlayer(player));
		} else {
			players.push({
				name: `Seat ${index + 1}`,
				avatar: `S${index + 1}`,
				title: 'Waiting',
				status: 'Waiting',
				score: 0
			});
		}
	}

	return {
		code: room.code,
		masterName: room.master_username,
		masterUserId: room.master_user_id,
		playerCount: clampPlayerCount(room.player_count),
		occupiedSeats: playerRows.length,
		targetScore: room.target_score,
		roundsPlayed: room.rounds_played,
		totalMoves: room.total_moves,
		status: room.status,
		players
	};
}

function toRoomPlayer(row: RoomPlayerRow): RoomPlayer {
	const user = toPublicUser(row);

	return {
		name: user.username,
		avatar: user.avatar,
		title: user.title,
		status: row.status,
		score: 0
	};
}
