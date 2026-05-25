import { json, type RequestHandler } from '@sveltejs/kit';
import {
	getDb,
	getUserFromSession,
	normalizeUsername,
	sessionCookieName,
	toPublicUser
} from '$lib/server/auth';

type FriendSearchRow = {
	id: string;
	email: string;
	username: string;
	title: string;
	games_played: number;
	request_status: 'pending' | 'accepted' | null;
	requester_id: string | null;
};

function relationshipFor(
	row: FriendSearchRow,
	currentUserId: string
): 'sent' | 'incoming' | 'friend' | null {
	if (!row.request_status) {
		return null;
	}

	if (row.request_status === 'accepted') {
		return 'friend';
	}

	return row.requester_id === currentUserId ? 'sent' : 'incoming';
}

export const GET: RequestHandler = async (event) => {
	const db = getDb(event);
	const user = await getUserFromSession(db, event.cookies.get(sessionCookieName));

	if (!user) {
		return json({ error: 'Login dulu.' }, { status: 401 });
	}

	const query = event.url.searchParams.get('username') ?? '';
	const normalizedQuery = normalizeUsername(query);

	if (normalizedQuery.length < 3) {
		return json({ users: [] });
	}

	const results = await db
		.prepare(
			`SELECT
				users.id,
				users.email,
				users.username,
				users.title,
				users.games_played,
				friend_requests.status AS request_status,
				friend_requests.requester_id
			FROM users
			LEFT JOIN friend_requests
				ON (
					(friend_requests.requester_id = ?1 AND friend_requests.addressee_id = users.id)
					OR (friend_requests.addressee_id = ?1 AND friend_requests.requester_id = users.id)
				)
			WHERE users.id != ?1
				AND users.username_normalized LIKE ?2
			ORDER BY
				CASE WHEN users.username_normalized = ?3 THEN 0 ELSE 1 END,
				users.username_normalized
			LIMIT 8`
		)
		.bind(user.id, `%${normalizedQuery}%`, normalizedQuery)
		.all<FriendSearchRow>();

	const users =
		results.results?.map((row) => ({
			...toPublicUser(row),
			relationship: relationshipFor(row, user.id)
		})) ?? [];

	return json({ users });
};
