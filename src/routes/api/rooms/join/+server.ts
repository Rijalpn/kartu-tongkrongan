import { json, type RequestHandler } from '@sveltejs/kit';
import { getDb, getUserFromSession, sessionCookieName } from '$lib/server/auth';
import { findOpenSeat, getRoomByCode, normalizeRoomCode } from '$lib/server/rooms';

type JoinRoomBody = {
	code?: unknown;
};

type JoinRoomRow = {
	id: string;
	player_count: number;
	status: 'Lobby' | 'Playing';
};

type ExistingPlayerRow = {
	user_id: string;
};

export const POST: RequestHandler = async (event) => {
	const db = getDb(event);
	const user = await getUserFromSession(db, event.cookies.get(sessionCookieName));

	if (!user) {
		return json({ error: 'Login dulu.' }, { status: 401 });
	}

	const body = (await event.request.json().catch(() => ({}))) as JoinRoomBody;
	const code = typeof body.code === 'string' ? normalizeRoomCode(body.code) : '';

	if (code.length < 4) {
		return json({ error: 'Kode room belum valid.' }, { status: 400 });
	}

	const room = await db
		.prepare('SELECT id, player_count, status FROM rooms WHERE code = ?1')
		.bind(code)
		.first<JoinRoomRow>();

	if (!room) {
		return json({ error: 'Room belum ketemu.' }, { status: 404 });
	}

	const existingPlayer = await db
		.prepare('SELECT user_id FROM room_players WHERE room_id = ?1 AND user_id = ?2')
		.bind(room.id, user.id)
		.first<ExistingPlayerRow>();

	if (existingPlayer) {
		return json({ room: await getRoomByCode(db, code) });
	}

	if (room.status !== 'Lobby') {
		return json({ error: 'Room sudah mulai.' }, { status: 409 });
	}

	const openSeat = await findOpenSeat(db, room.id, room.player_count);

	if (openSeat === null) {
		return json({ error: 'Room sudah penuh.' }, { status: 409 });
	}

	await db
		.prepare(
			'INSERT INTO room_players (room_id, user_id, seat_index, status) VALUES (?1, ?2, ?3, ?4)'
		)
		.bind(room.id, user.id, openSeat, 'Ready')
		.run();

	return json({ room: await getRoomByCode(db, code) });
};
