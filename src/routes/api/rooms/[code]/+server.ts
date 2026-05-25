import { json, type RequestHandler } from '@sveltejs/kit';
import { getDb, getUserFromSession, sessionCookieName } from '$lib/server/auth';
import {
	clampPlayerCount,
	clampTargetScore,
	getRoomByCode,
	normalizeRoomCode,
	touchRoomPlayer
} from '$lib/server/rooms';

type UpdateRoomBody = {
	playerCount?: unknown;
	targetScore?: unknown;
};

type RoomAccessRow = {
	id: string;
	master_user_id: string;
	player_count: number;
	status: 'Lobby' | 'Playing';
	player_total: number;
};

export const GET: RequestHandler = async (event) => {
	const db = getDb(event);
	const user = await getUserFromSession(db, event.cookies.get(sessionCookieName));

	if (!user) {
		return json({ error: 'Login dulu.' }, { status: 401 });
	}

	const code = normalizeRoomCode(event.params.code ?? '');
	const room = await getRoomByCode(db, code);

	if (!room) {
		return json({ error: 'Room belum ketemu.' }, { status: 404 });
	}

	return json({ room });
};

export const PATCH: RequestHandler = async (event) => {
	const db = getDb(event);
	const user = await getUserFromSession(db, event.cookies.get(sessionCookieName));

	if (!user) {
		return json({ error: 'Login dulu.' }, { status: 401 });
	}

	const code = normalizeRoomCode(event.params.code ?? '');
	const room = await getRoomAccess(db, code);

	if (!room) {
		return json({ error: 'Room belum ketemu.' }, { status: 404 });
	}

	if (room.master_user_id !== user.id) {
		return json({ error: 'Cuma master room yang bisa ubah setting.' }, { status: 403 });
	}

	if (room.status !== 'Lobby') {
		return json({ error: 'Match sudah mulai.' }, { status: 409 });
	}

	const body = (await event.request.json().catch(() => ({}))) as UpdateRoomBody;
	const playerCount =
		body.playerCount === undefined
			? clampPlayerCount(room.player_count)
			: clampPlayerCount(body.playerCount);
	const targetScore =
		body.targetScore === undefined ? undefined : clampTargetScore(body.targetScore);

	if (playerCount < room.player_total) {
		return json({ error: 'Jumlah seat lebih kecil dari pemain aktif.' }, { status: 409 });
	}

	await db
		.prepare(
			`UPDATE rooms
			SET player_count = ?1,
				target_score = COALESCE(?2, target_score),
				updated_at = CURRENT_TIMESTAMP
			WHERE id = ?3`
		)
		.bind(playerCount, targetScore ?? null, room.id)
		.run();
	await touchRoomPlayer(db, room.id, user.id);

	return json({ room: await getRoomByCode(db, code) });
};

async function getRoomAccess(db: D1Database, code: string): Promise<RoomAccessRow | null> {
	return db
		.prepare(
			`SELECT
				rooms.id,
				rooms.master_user_id,
				rooms.player_count,
				rooms.status,
				COUNT(room_players.user_id) AS player_total
			FROM rooms
			LEFT JOIN room_players ON room_players.room_id = rooms.id
			WHERE rooms.code = ?1
			GROUP BY rooms.id`
		)
		.bind(code)
		.first<RoomAccessRow>();
}
