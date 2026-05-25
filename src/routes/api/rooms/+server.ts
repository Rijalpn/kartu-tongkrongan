import { json, type RequestHandler } from '@sveltejs/kit';
import { getDb, getUserFromSession, sessionCookieName } from '$lib/server/auth';
import {
	clampPlayerCount,
	clampTargetScore,
	createRoomCode,
	getRoomByCode
} from '$lib/server/rooms';

type CreateRoomBody = {
	playerCount?: unknown;
	targetScore?: unknown;
};

export const POST: RequestHandler = async (event) => {
	const db = getDb(event);
	const user = await getUserFromSession(db, event.cookies.get(sessionCookieName));

	if (!user) {
		return json({ error: 'Login dulu.' }, { status: 401 });
	}

	const body = (await event.request.json().catch(() => ({}))) as CreateRoomBody;
	const playerCount = clampPlayerCount(body.playerCount);
	const targetScore = clampTargetScore(body.targetScore);
	const roomId = crypto.randomUUID();
	let code = createRoomCode();

	for (let attempt = 0; attempt < 8; attempt += 1) {
		const existingRoom = await getRoomByCode(db, code);
		if (!existingRoom) break;
		code = createRoomCode();
	}

	await db
		.prepare(
			`INSERT INTO rooms (
				id,
				code,
				master_user_id,
				player_count,
				target_score,
				status
			) VALUES (?1, ?2, ?3, ?4, ?5, ?6)`
		)
		.bind(roomId, code, user.id, playerCount, targetScore, 'Lobby')
		.run();

	await db
		.prepare(
			'INSERT INTO room_players (room_id, user_id, seat_index, status) VALUES (?1, ?2, ?3, ?4)'
		)
		.bind(roomId, user.id, 0, 'Master')
		.run();

	return json({ room: await getRoomByCode(db, code) }, { status: 201 });
};
