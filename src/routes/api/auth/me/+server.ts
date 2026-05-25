import { json, type RequestHandler } from '@sveltejs/kit';
import { getDb, getUserFromSession, sessionCookieName } from '$lib/server/auth';

export const GET: RequestHandler = async (event) => {
	const user = await getUserFromSession(getDb(event), event.cookies.get(sessionCookieName));

	return json({ user });
};
