import { json, type RequestHandler } from '@sveltejs/kit';
import { getDb, getUserFromSession, sessionCookieName } from '$lib/server/auth';
import { parseStoredGame, sanitizeGameForUser } from '$lib/server/game-state';
import { getRoomByCode, normalizeRoomCode, touchRoomPlayer } from '$lib/server/rooms';

type RoomGameRow = {
	id: string;
	code: string;
	status: 'Lobby' | 'Playing';
	game_state: string | null;
};

type RoomMemberRow = {
	user_id: string;
};

export const GET: RequestHandler = async (event) => {
	const db = getDb(event);
	const user = await getUserFromSession(db, event.cookies.get(sessionCookieName));

	if (!user) {
		return json({ error: 'Login dulu.' }, { status: 401 });
	}

	const code = normalizeRoomCode(event.params.code ?? '');
	const room = await db
		.prepare('SELECT id, code, status, game_state FROM rooms WHERE code = ?1')
		.bind(code)
		.first<RoomGameRow>();

	if (!room) {
		return json({ error: 'Room belum ketemu.' }, { status: 404 });
	}

	const member = await db
		.prepare('SELECT user_id FROM room_players WHERE room_id = ?1 AND user_id = ?2')
		.bind(room.id, user.id)
		.first<RoomMemberRow>();

	if (!member) {
		return json({ error: 'Kamu belum join room ini.' }, { status: 403 });
	}

	const game = parseStoredGame(room.game_state);

	if (room.status !== 'Playing' || !game) {
		return json(
			{ error: 'Match belum mulai.', room: await getRoomByCode(db, code) },
			{ status: 409 }
		);
	}

	await touchRoomPlayer(db, room.id, user.id);

	return json({
		room: await getRoomByCode(db, code),
		game: sanitizeGameForUser(game, user.id),
		userPlayerId: user.id
	});
};
