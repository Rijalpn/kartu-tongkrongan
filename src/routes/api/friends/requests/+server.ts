import { json, type RequestHandler } from '@sveltejs/kit';
import {
	cleanUsername,
	getDb,
	getUserFromSession,
	normalizeUsername,
	sessionCookieName,
	toPublicUser,
	validateUsername
} from '$lib/server/auth';

type FriendTargetRow = {
	id: string;
	email: string;
	username: string;
	title: string;
	games_played: number;
};

type ExistingRequestRow = {
	id: string;
	status: 'pending' | 'accepted';
	requester_id: string;
};

type RequestBody = {
	username?: unknown;
};

export const POST: RequestHandler = async (event) => {
	const db = getDb(event);
	const user = await getUserFromSession(db, event.cookies.get(sessionCookieName));

	if (!user) {
		return json({ error: 'Login dulu.' }, { status: 401 });
	}

	const body = (await event.request.json().catch(() => ({}))) as RequestBody;
	const username = typeof body.username === 'string' ? cleanUsername(body.username) : '';
	const usernameError = validateUsername(username);

	if (usernameError) {
		return json({ error: usernameError }, { status: 400 });
	}

	const target = await db
		.prepare(
			'SELECT id, email, username, title, games_played FROM users WHERE username_normalized = ?1'
		)
		.bind(normalizeUsername(username))
		.first<FriendTargetRow>();

	if (!target) {
		return json({ error: 'Username belum ketemu.' }, { status: 404 });
	}

	if (target.id === user.id) {
		return json({ error: 'Username itu akun kamu sendiri.' }, { status: 400 });
	}

	const existingRequest = await db
		.prepare(
			`SELECT id, status, requester_id
			FROM friend_requests
			WHERE (requester_id = ?1 AND addressee_id = ?2)
				OR (requester_id = ?2 AND addressee_id = ?1)
			LIMIT 1`
		)
		.bind(user.id, target.id)
		.first<ExistingRequestRow>();

	if (existingRequest) {
		return json({
			user: {
				...toPublicUser(target),
				relationship: existingRequest.requester_id === user.id ? 'sent' : 'incoming'
			}
		});
	}

	await db
		.prepare(
			'INSERT INTO friend_requests (id, requester_id, addressee_id, status) VALUES (?1, ?2, ?3, ?4)'
		)
		.bind(crypto.randomUUID(), user.id, target.id, 'pending')
		.run();

	return json({
		user: {
			...toPublicUser(target),
			relationship: 'sent'
		}
	});
};
