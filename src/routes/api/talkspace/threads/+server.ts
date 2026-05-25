import { json, type RequestHandler } from '@sveltejs/kit';
import { getDb, getUserFromSession, sessionCookieName, toPublicUser } from '$lib/server/auth';
import { getOrCreateThread, listTalkThreads, otherThreadUserId } from '$lib/server/talkspace';

type CreateThreadBody = {
	userId?: unknown;
};

type UserRow = {
	id: string;
	email: string;
	username: string;
	title: string;
	games_played: number;
};

export const GET: RequestHandler = async (event) => {
	const db = getDb(event);
	const user = await getUserFromSession(db, event.cookies.get(sessionCookieName));

	if (!user) {
		return json({ error: 'Login dulu.' }, { status: 401 });
	}

	return json({ threads: await listTalkThreads(db, user.id) });
};

export const POST: RequestHandler = async (event) => {
	const db = getDb(event);
	const user = await getUserFromSession(db, event.cookies.get(sessionCookieName));

	if (!user) {
		return json({ error: 'Login dulu.' }, { status: 401 });
	}

	const body = (await event.request.json().catch(() => ({}))) as CreateThreadBody;
	const friendUserId = typeof body.userId === 'string' ? body.userId : '';

	if (!friendUserId) {
		return json({ error: 'Teman belum dipilih.' }, { status: 400 });
	}

	const thread = await getOrCreateThread(db, user.id, friendUserId);

	if (!thread) {
		return json({ error: 'Chat cuma bisa dengan teman.' }, { status: 403 });
	}

	const friend = await db
		.prepare('SELECT id, email, username, title, games_played FROM users WHERE id = ?1')
		.bind(otherThreadUserId(thread, user.id))
		.first<UserRow>();

	if (!friend) {
		return json({ error: 'Teman belum ketemu.' }, { status: 404 });
	}

	return json({
		thread: {
			id: thread.id,
			friend: toPublicUser(friend),
			lastMessage: null
		}
	});
};
