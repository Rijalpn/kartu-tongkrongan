import { json, type RequestHandler } from '@sveltejs/kit';
import {
	cleanUsername,
	createSalt,
	getDb,
	getUserFromSession,
	hashPassword,
	normalizeUsername,
	sessionCookieName,
	toPublicUser,
	validatePassword,
	validateUsername
} from '$lib/server/auth';

type AccountBody = {
	username?: unknown;
	currentPassword?: unknown;
	newPassword?: unknown;
};

type AccountRow = {
	id: string;
	email: string;
	username: string;
	title: string;
	games_played: number;
	password_hash: string;
	password_salt: string;
};

type ExistingUsernameRow = {
	id: string;
};

export const PATCH: RequestHandler = async (event) => {
	const db = getDb(event);
	const user = await getUserFromSession(db, event.cookies.get(sessionCookieName));

	if (!user) {
		return json({ error: 'Login dulu.' }, { status: 401 });
	}

	const current = await db
		.prepare(
			`SELECT
				id,
				email,
				username,
				title,
				games_played,
				password_hash,
				password_salt
			FROM users
			WHERE id = ?1`
		)
		.bind(user.id)
		.first<AccountRow>();

	if (!current) {
		return json({ error: 'Akun belum ketemu.' }, { status: 404 });
	}

	const body = (await event.request.json().catch(() => ({}))) as AccountBody;
	const username =
		typeof body.username === 'string' ? cleanUsername(body.username) : current.username;
	const currentPassword = typeof body.currentPassword === 'string' ? body.currentPassword : '';
	const newPassword = typeof body.newPassword === 'string' ? body.newPassword : '';

	const usernameError = validateUsername(username);
	if (usernameError) {
		return json({ error: usernameError }, { status: 400 });
	}

	if (normalizeUsername(username) !== normalizeUsername(current.username)) {
		const existing = await db
			.prepare('SELECT id FROM users WHERE username_normalized = ?1 AND id <> ?2')
			.bind(normalizeUsername(username), user.id)
			.first<ExistingUsernameRow>();

		if (existing) {
			return json({ error: 'Username sudah dipakai.' }, { status: 409 });
		}
	}

	let passwordHash = current.password_hash;
	let passwordSalt = current.password_salt;

	if (newPassword.length > 0) {
		const passwordError = validatePassword(newPassword);
		if (passwordError) {
			return json({ error: passwordError }, { status: 400 });
		}

		const currentHash = await hashPassword(currentPassword, current.password_salt);
		if (currentHash !== current.password_hash) {
			return json({ error: 'Password lama belum cocok.' }, { status: 403 });
		}

		passwordSalt = createSalt();
		passwordHash = await hashPassword(newPassword, passwordSalt);
	}

	await db
		.prepare(
			`UPDATE users
			SET username = ?1,
				username_normalized = ?2,
				password_hash = ?3,
				password_salt = ?4,
				updated_at = CURRENT_TIMESTAMP
			WHERE id = ?5`
		)
		.bind(username, normalizeUsername(username), passwordHash, passwordSalt, user.id)
		.run();

	return json({
		user: toPublicUser({
			...current,
			username
		})
	});
};
