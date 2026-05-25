import { json, type RequestHandler } from '@sveltejs/kit';
import { clearSessionCookie, deleteSession, getDb, sessionCookieName } from '$lib/server/auth';

export const POST: RequestHandler = async (event) => {
	await deleteSession(getDb(event), event.cookies.get(sessionCookieName));
	clearSessionCookie(event.cookies);

	return json({ ok: true });
};
