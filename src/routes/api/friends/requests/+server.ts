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
	requestId?: unknown;
	action?: unknown;
};

type FriendRequestRow = {
	id: string;
	direction: 'incoming' | 'sent';
	user_id: string;
	email: string;
	username: string;
	title: string;
	games_played: number;
};

type FriendRow = {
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

	const rows = await db
		.prepare(
			`SELECT
				friend_requests.id,
				CASE
					WHEN friend_requests.addressee_id = ?1 THEN 'incoming'
					ELSE 'sent'
				END AS direction,
				users.id AS user_id,
				users.email,
				users.username,
				users.title,
				users.games_played
			FROM friend_requests
			JOIN users ON users.id = CASE
				WHEN friend_requests.addressee_id = ?1 THEN friend_requests.requester_id
				ELSE friend_requests.addressee_id
			END
			WHERE (friend_requests.requester_id = ?1 OR friend_requests.addressee_id = ?1)
				AND friend_requests.status = 'pending'
			ORDER BY friend_requests.created_at DESC
			LIMIT 30`
		)
		.bind(user.id)
		.all<FriendRequestRow>();

	const requests = rows.results ?? [];
	const incoming = requests
		.filter((request) => request.direction === 'incoming')
		.map(toFriendRequestItem);
	const sent = requests.filter((request) => request.direction === 'sent').map(toFriendRequestItem);
	const friendRows = await db
		.prepare(
			`SELECT
				users.id,
				users.email,
				users.username,
				users.title,
				users.games_played
			FROM friend_requests
			JOIN users ON users.id = CASE
				WHEN friend_requests.addressee_id = ?1 THEN friend_requests.requester_id
				ELSE friend_requests.addressee_id
			END
			WHERE (friend_requests.requester_id = ?1 OR friend_requests.addressee_id = ?1)
				AND friend_requests.status = 'accepted'
			ORDER BY friend_requests.updated_at DESC
			LIMIT 80`
		)
		.bind(user.id)
		.all<FriendRow>();
	const friends = (friendRows.results ?? []).map((friend) => toPublicUser(friend));

	return json({ incoming, sent, friends });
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
				relationship:
					existingRequest.status === 'accepted'
						? 'friend'
						: existingRequest.requester_id === user.id
							? 'sent'
							: 'incoming'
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

export const PATCH: RequestHandler = async (event) => {
	const db = getDb(event);
	const user = await getUserFromSession(db, event.cookies.get(sessionCookieName));

	if (!user) {
		return json({ error: 'Login dulu.' }, { status: 401 });
	}

	const body = (await event.request.json().catch(() => ({}))) as RequestBody;
	const requestId = typeof body.requestId === 'string' ? body.requestId : '';
	const action = body.action === 'accept' || body.action === 'decline' ? body.action : '';

	if (!requestId || !action) {
		return json({ error: 'Request belum valid.' }, { status: 400 });
	}

	const existingRequest = await db
		.prepare(
			`SELECT id, status, requester_id
			FROM friend_requests
			WHERE id = ?1 AND addressee_id = ?2 AND status = 'pending'`
		)
		.bind(requestId, user.id)
		.first<ExistingRequestRow>();

	if (!existingRequest) {
		return json({ error: 'Request sudah tidak tersedia.' }, { status: 404 });
	}

	if (action === 'accept') {
		await db
			.prepare(
				'UPDATE friend_requests SET status = ?1, updated_at = CURRENT_TIMESTAMP WHERE id = ?2'
			)
			.bind('accepted', requestId)
			.run();
	} else {
		await db.prepare('DELETE FROM friend_requests WHERE id = ?1').bind(requestId).run();
	}

	return json({ ok: true });
};

function toFriendRequestItem(row: FriendRequestRow) {
	return {
		id: row.id,
		user: toPublicUser({
			id: row.user_id,
			email: row.email,
			username: row.username,
			title: row.title,
			games_played: row.games_played
		})
	};
}
