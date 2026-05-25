import { json, type RequestHandler } from '@sveltejs/kit';
import { getDb, getUserFromSession, sessionCookieName } from '$lib/server/auth';
import { getRoomByCode, normalizeRoomCode } from '$lib/server/rooms';

type StartRoomRow = {
	id: string;
	master_user_id: string;
	status: 'Lobby' | 'Playing';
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
		.first<StartRoomRow>();

	if (!room) {
		return json({ error: 'Room belum ketemu.' }, { status: 404 });
	}

	if (room.master_user_id !== user.id) {
		return json({ error: 'Cuma master room yang bisa mulai match.' }, { status: 403 });
	}

	await db
		.prepare('UPDATE rooms SET status = ?1, updated_at = CURRENT_TIMESTAMP WHERE id = ?2')
		.bind('Playing', room.id)
		.run();

	return json({ room: await getRoomByCode(db, code) });
};
