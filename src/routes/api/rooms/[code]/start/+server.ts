import { json, type RequestHandler } from '@sveltejs/kit';
import { getDb, getUserFromSession, sessionCookieName } from '$lib/server/auth';
import { createGameForRoom, serializeGame } from '$lib/server/game-state';
import { getRoomByCode, normalizeRoomCode } from '$lib/server/rooms';

type StartRoomRow = {
	id: string;
	master_user_id: string;
	status: 'Lobby' | 'Playing';
	target_score: number;
	player_total: number;
	game_state: string | null;
};

export const POST: RequestHandler = async (event) => {
	const db = getDb(event);
	const user = await getUserFromSession(db, event.cookies.get(sessionCookieName));

	if (!user) {
		return json({ error: 'Login dulu.' }, { status: 401 });
	}

	const code = normalizeRoomCode(event.params.code ?? '');
	const room = await db
		.prepare(
			`SELECT
				rooms.id,
				rooms.master_user_id,
				rooms.status,
				rooms.target_score,
				rooms.game_state,
				COUNT(room_players.user_id) AS player_total
			FROM rooms
			LEFT JOIN room_players ON room_players.room_id = rooms.id
			WHERE rooms.code = ?1
			GROUP BY rooms.id`
		)
		.bind(code)
		.first<StartRoomRow>();

	if (!room) {
		return json({ error: 'Room belum ketemu.' }, { status: 404 });
	}

	if (room.master_user_id !== user.id) {
		return json({ error: 'Cuma master room yang bisa mulai match.' }, { status: 403 });
	}

	if (room.player_total < 2) {
		return json({ error: 'Minimal 2 akun di room dulu biar match sinkron.' }, { status: 409 });
	}

	const game =
		room.game_state && room.status === 'Playing'
			? null
			: await createGameForRoom(db, room.id, room.target_score);

	await db
		.prepare(
			`UPDATE rooms
			SET status = ?1,
				game_state = COALESCE(?2, game_state),
				game_version = game_version + 1,
				updated_at = CURRENT_TIMESTAMP
			WHERE id = ?3`
		)
		.bind('Playing', game ? serializeGame(game) : null, room.id)
		.run();

	return json({ room: await getRoomByCode(db, code) });
};
