import { json, type RequestHandler } from '@sveltejs/kit';
import {
	createSession,
	getDb,
	hashPassword,
	normalizeEmail,
	setSessionCookie,
	toPublicUser,
	validateEmail,
	validatePassword
} from '$lib/server/auth';

type LoginBody = {
	email?: unknown;
	password?: unknown;
};

type LoginUserRow = {
	id: string;
	email: string;
	username: string;
	title: string;
	games_played: number;
	password_hash: string;
	password_salt: string;
};

export const POST: RequestHandler = async (event) => {
	const db = getDb(event);
	const body = (await event.request.json().catch(() => ({}))) as LoginBody;
	const email = typeof body.email === 'string' ? normalizeEmail(body.email) : '';
	const password = typeof body.password === 'string' ? body.password : '';
	const emailError = validateEmail(email);
	const passwordError = validatePassword(password);

	if (emailError || passwordError) {
		return json({ error: emailError ?? passwordError }, { status: 400 });
	}

	const user = await db
		.prepare(
			`SELECT id, email, username, title, games_played, password_hash, password_salt
			FROM users
			WHERE email_normalized = ?1`
		)
		.bind(email)
		.first<LoginUserRow>();

	if (!user) {
		return json({ error: 'Email atau password salah.' }, { status: 401 });
	}

	const passwordHash = await hashPassword(password, user.password_salt);

	if (passwordHash !== user.password_hash) {
		return json({ error: 'Email atau password salah.' }, { status: 401 });
	}

	setSessionCookie(event.cookies, await createSession(db, user.id));

	return json({ user: toPublicUser(user) });
};
