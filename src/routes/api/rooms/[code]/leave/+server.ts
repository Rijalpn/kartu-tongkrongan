import { json, type RequestHandler } from '@sveltejs/kit';
import { getDb, getUserFromSession, sessionCookieName } from '$lib/server/auth';
import { getRoomByCode, normalizeRoomCode } from '$lib/server/rooms';

type LeaveRoomRow = {
	id: string;
	master_user_id: string;
	status: 'Lobby' | 'Playing';
};

type RemainingPlayerRow = {
	user_id: string;
	seat_index: number;
};

export const POST: RequestHandler = async (event) => {
	const db = getDb(event);
	const user = await getUserFromSession(db, event.cookies.get(sessionCookieName));

	if (!user) {
		return json({ error: 'Login dulu.' }, { status: 401 });
	}

	const code = normalizeRoomCode(event.params.code ?? '');
	const room = await db
		.prepare('SELECT id, master_user_id, status FROM rooms WHERE code = ?1')
		.bind(code)
		.first<LeaveRoomRow>();

	if (!room) {
		return json({ room: null });
	}

	await db
		.prepare('DELETE FROM room_players WHERE room_id = ?1 AND user_id = ?2')
		.bind(room.id, user.id)
		.run();

	const remainingRows = await db
		.prepare('SELECT user_id, seat_index FROM room_players WHERE room_id = ?1 ORDER BY seat_index')
		.bind(room.id)
		.all<RemainingPlayerRow>();
	const remainingPlayers = remainingRows.results ?? [];

	if (remainingPlayers.length === 0) {
		await db.prepare('DELETE FROM rooms WHERE id = ?1').bind(room.id).run();
		return json({ room: null });
	}

	const nextMasterId =
		room.master_user_id === user.id ? remainingPlayers[0].user_id : room.master_user_id;

	await db.batch([
		db
			.prepare(
				`UPDATE rooms
				SET master_user_id = ?1,
					status = CASE WHEN status = 'Playing' THEN 'Lobby' ELSE status END,
					game_state = CASE WHEN status = 'Playing' THEN NULL ELSE game_state END,
					game_version = game_version + 1,
					updated_at = CURRENT_TIMESTAMP
				WHERE id = ?2`
			)
			.bind(nextMasterId, room.id),
		db.prepare("UPDATE room_players SET status = 'Ready' WHERE room_id = ?1").bind(room.id),
		db
			.prepare("UPDATE room_players SET status = 'Master' WHERE room_id = ?1 AND user_id = ?2")
			.bind(room.id, nextMasterId)
	]);

	return json({ room: await getRoomByCode(db, code) });
};
