import { json, type RequestHandler } from '@sveltejs/kit';
import {
	cleanUsername,
	createSalt,
	createSession,
	getDb,
	hashPassword,
	normalizeEmail,
	normalizeUsername,
	setSessionCookie,
	toPublicUser,
	validateEmail,
	validatePassword,
	validateUsername
} from '$lib/server/auth';

type RegisterBody = {
	email?: unknown;
	password?: unknown;
	username?: unknown;
};

export const POST: RequestHandler = async (event) => {
	const db = getDb(event);
	const body = (await event.request.json().catch(() => ({}))) as RegisterBody;
	const email = typeof body.email === 'string' ? normalizeEmail(body.email) : '';
	const password = typeof body.password === 'string' ? body.password : '';
	const username = typeof body.username === 'string' ? cleanUsername(body.username) : '';
	const emailError = validateEmail(email);
	const passwordError = validatePassword(password);
	const usernameError = validateUsername(username);

	if (emailError || passwordError || usernameError) {
		return json({ error: emailError ?? passwordError ?? usernameError }, { status: 400 });
	}

	const salt = createSalt();
	const passwordHash = await hashPassword(password, salt);
	const userId = crypto.randomUUID();

	try {
		await db
			.prepare(
				`INSERT INTO users (
					id,
					email,
					email_normalized,
					username,
					username_normalized,
					password_hash,
					password_salt
				) VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7)`
			)
			.bind(userId, email, email, username, normalizeUsername(username), passwordHash, salt)
			.run();
	} catch (error) {
		const message = error instanceof Error ? error.message : '';
		const lowered = message.toLowerCase();

		if (lowered.includes('email_normalized')) {
			return json({ error: 'Email ini sudah terdaftar.' }, { status: 409 });
		}

		if (lowered.includes('username_normalized')) {
			return json({ error: 'Username ini sudah dipakai.' }, { status: 409 });
		}

		return json({ error: 'Register gagal. Coba lagi.' }, { status: 500 });
	}

	const user = await db
		.prepare('SELECT id, email, username, title, games_played FROM users WHERE id = ?1')
		.bind(userId)
		.first<{
			id: string;
			email: string;
			username: string;
			title: string;
			games_played: number;
		}>();

	if (!user) {
		return json({ error: 'Register gagal. Coba lagi.' }, { status: 500 });
	}

	setSessionCookie(event.cookies, await createSession(db, user.id));

	return json({ user: toPublicUser(user) }, { status: 201 });
};
