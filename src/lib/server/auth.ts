import type { Cookies, RequestEvent } from '@sveltejs/kit';

export const sessionCookieName = 'cd_session';

const sessionMaxAgeSeconds = 60 * 60 * 24 * 30;
const passwordIterations = 100_000;

export type PublicUser = {
	id: string;
	email: string;
	username: string;
	avatar: string;
	title: string;
	gamesPlayed: number;
};

type UserRow = {
	id: string;
	email: string;
	username: string;
	title: string;
	games_played: number;
	password_hash?: string;
	password_salt?: string;
};

export function getDb(event: RequestEvent): D1Database {
	const db = event.platform?.env.DB;

	if (!db) {
		throw new Error('Database binding DB is not available.');
	}

	return db;
}

export function normalizeEmail(email: string): string {
	return email.trim().toLowerCase();
}

export function normalizeUsername(username: string): string {
	return username.trim().replace(/\s+/g, ' ').toLowerCase();
}

export function cleanUsername(username: string): string {
	return username.trim().replace(/\s+/g, ' ');
}

export function validateEmail(email: string): string | null {
	if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
		return 'Email belum valid.';
	}

	return null;
}

export function validatePassword(password: string): string | null {
	if (password.length < 6) {
		return 'Password minimal 6 karakter.';
	}

	return null;
}

export function validateUsername(username: string): string | null {
	if (username.length < 3) {
		return 'Username minimal 3 karakter.';
	}

	if (username.length > 18) {
		return 'Username maksimal 18 karakter.';
	}

	if (!/^[a-zA-Z0-9_ ]+$/.test(username)) {
		return 'Username hanya boleh huruf, angka, spasi, dan underscore.';
	}

	return null;
}

export function toPublicUser(row: UserRow): PublicUser {
	return {
		id: row.id,
		email: row.email,
		username: row.username,
		avatar: avatarForName(row.username),
		title: row.title,
		gamesPlayed: row.games_played
	};
}

export async function hashPassword(password: string, salt: string): Promise<string> {
	const encoder = new TextEncoder();
	const key = await crypto.subtle.importKey('raw', encoder.encode(password), 'PBKDF2', false, [
		'deriveBits'
	]);
	const bits = await crypto.subtle.deriveBits(
		{
			name: 'PBKDF2',
			hash: 'SHA-256',
			salt: base64UrlToBytes(salt),
			iterations: passwordIterations
		},
		key,
		256
	);

	return bytesToBase64Url(new Uint8Array(bits));
}

export function createSalt(): string {
	return randomToken(16);
}

export function createSessionToken(): string {
	return randomToken(32);
}

export async function hashSessionToken(token: string): Promise<string> {
	const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(token));
	return bytesToBase64Url(new Uint8Array(digest));
}

export async function createSession(db: D1Database, userId: string): Promise<string> {
	const token = createSessionToken();
	const tokenHash = await hashSessionToken(token);
	const expiresAt = Math.floor(Date.now() / 1000) + sessionMaxAgeSeconds;

	await db
		.prepare('INSERT INTO sessions (id, user_id, token_hash, expires_at) VALUES (?1, ?2, ?3, ?4)')
		.bind(crypto.randomUUID(), userId, tokenHash, expiresAt)
		.run();

	return token;
}

export function setSessionCookie(cookies: Cookies, token: string): void {
	cookies.set(sessionCookieName, token, {
		path: '/',
		httpOnly: true,
		sameSite: 'lax',
		secure: true,
		maxAge: sessionMaxAgeSeconds
	});
}

export function clearSessionCookie(cookies: Cookies): void {
	cookies.delete(sessionCookieName, {
		path: '/'
	});
}

export async function getUserFromSession(
	db: D1Database,
	token: string | undefined
): Promise<PublicUser | null> {
	if (!token) {
		return null;
	}

	const tokenHash = await hashSessionToken(token);
	const now = Math.floor(Date.now() / 1000);
	const row = await db
		.prepare(
			`SELECT users.id, users.email, users.username, users.title, users.games_played
			FROM sessions
			JOIN users ON users.id = sessions.user_id
			WHERE sessions.token_hash = ?1 AND sessions.expires_at > ?2`
		)
		.bind(tokenHash, now)
		.first<UserRow>();

	return row ? toPublicUser(row) : null;
}

export async function deleteSession(db: D1Database, token: string | undefined): Promise<void> {
	if (!token) {
		return;
	}

	await db
		.prepare('DELETE FROM sessions WHERE token_hash = ?1')
		.bind(await hashSessionToken(token))
		.run();
}

function avatarForName(name: string): string {
	const initials = name
		.replace(/[^a-z0-9]/gi, '')
		.slice(0, 2)
		.toUpperCase();

	return initials || 'CD';
}

function randomToken(byteLength: number): string {
	const bytes = new Uint8Array(byteLength);
	crypto.getRandomValues(bytes);
	return bytesToBase64Url(bytes);
}

function bytesToBase64Url(bytes: Uint8Array): string {
	let binary = '';
	for (const byte of bytes) {
		binary += String.fromCharCode(byte);
	}

	return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

function base64UrlToBytes(value: string): Uint8Array<ArrayBuffer> {
	const padded = value
		.replace(/-/g, '+')
		.replace(/_/g, '/')
		.padEnd(Math.ceil(value.length / 4) * 4, '=');
	const binary = atob(padded);
	const bytes = new Uint8Array(new ArrayBuffer(binary.length));

	for (let index = 0; index < binary.length; index += 1) {
		bytes[index] = binary.charCodeAt(index);
	}

	return bytes;
}
