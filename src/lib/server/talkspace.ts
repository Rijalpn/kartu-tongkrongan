import { toPublicUser, type PublicUser } from '$lib/server/auth';

export const TALK_REACTIONS = ['heart', 'laugh', 'fire', 'clap'] as const;

export type TalkReaction = (typeof TALK_REACTIONS)[number];

export type TalkThreadInfo = {
	id: string;
	friend: PublicUser;
	lastMessage: {
		body: string;
		senderName: string;
		createdAt: string;
	} | null;
};

type UserRow = {
	id: string;
	email: string;
	username: string;
	title: string;
	games_played: number;
};

type ThreadRow = {
	id: string;
	user_low_id: string;
	user_high_id: string;
};

type FriendThreadRow = UserRow & {
	thread_id: string | null;
	last_body: string | null;
	last_sender_name: string | null;
	last_created_at: string | null;
};

export function normalizeTalkReaction(value: unknown): TalkReaction | null {
	return typeof value === 'string' && TALK_REACTIONS.includes(value as TalkReaction)
		? (value as TalkReaction)
		: null;
}

export function cleanMessageBody(value: unknown): string {
	return typeof value === 'string' ? value.trim().replace(/\s+/g, ' ').slice(0, 500) : '';
}

export function threadPair(leftUserId: string, rightUserId: string): [string, string] {
	return [leftUserId, rightUserId].sort() as [string, string];
}

export async function areFriends(
	db: D1Database,
	leftUserId: string,
	rightUserId: string
): Promise<boolean> {
	const friendship = await db
		.prepare(
			`SELECT id
			FROM friend_requests
			WHERE status = 'accepted'
				AND (
					(requester_id = ?1 AND addressee_id = ?2)
					OR (requester_id = ?2 AND addressee_id = ?1)
				)
			LIMIT 1`
		)
		.bind(leftUserId, rightUserId)
		.first<{ id: string }>();

	return Boolean(friendship);
}

export async function getOrCreateThread(
	db: D1Database,
	currentUserId: string,
	friendUserId: string
): Promise<ThreadRow | null> {
	if (currentUserId === friendUserId || !(await areFriends(db, currentUserId, friendUserId))) {
		return null;
	}

	const [userLowId, userHighId] = threadPair(currentUserId, friendUserId);

	await db
		.prepare(
			`INSERT OR IGNORE INTO talk_threads (id, user_low_id, user_high_id)
			VALUES (?1, ?2, ?3)`
		)
		.bind(crypto.randomUUID(), userLowId, userHighId)
		.run();

	return db
		.prepare(
			`SELECT id, user_low_id, user_high_id
			FROM talk_threads
			WHERE user_low_id = ?1 AND user_high_id = ?2`
		)
		.bind(userLowId, userHighId)
		.first<ThreadRow>();
}

export async function getThreadForUser(
	db: D1Database,
	threadId: string,
	userId: string
): Promise<ThreadRow | null> {
	return db
		.prepare(
			`SELECT id, user_low_id, user_high_id
			FROM talk_threads
			WHERE id = ?1 AND (user_low_id = ?2 OR user_high_id = ?2)`
		)
		.bind(threadId, userId)
		.first<ThreadRow>();
}

export function otherThreadUserId(thread: ThreadRow, userId: string): string {
	return thread.user_low_id === userId ? thread.user_high_id : thread.user_low_id;
}

export async function listTalkThreads(db: D1Database, userId: string): Promise<TalkThreadInfo[]> {
	const rows = await db
		.prepare(
			`SELECT
				users.id,
				users.email,
				users.username,
				users.title,
				users.games_played,
				talk_threads.id AS thread_id,
				(
					SELECT talk_messages.body
					FROM talk_messages
					WHERE talk_messages.thread_id = talk_threads.id
					ORDER BY talk_messages.created_at DESC
					LIMIT 1
				) AS last_body,
				(
					SELECT sender.username
					FROM talk_messages
					JOIN users AS sender ON sender.id = talk_messages.sender_id
					WHERE talk_messages.thread_id = talk_threads.id
					ORDER BY talk_messages.created_at DESC
					LIMIT 1
				) AS last_sender_name,
				(
					SELECT talk_messages.created_at
					FROM talk_messages
					WHERE talk_messages.thread_id = talk_threads.id
					ORDER BY talk_messages.created_at DESC
					LIMIT 1
				) AS last_created_at
			FROM friend_requests
			JOIN users ON users.id = CASE
				WHEN friend_requests.addressee_id = ?1 THEN friend_requests.requester_id
				ELSE friend_requests.addressee_id
			END
			LEFT JOIN talk_threads
				ON talk_threads.user_low_id = CASE WHEN users.id < ?1 THEN users.id ELSE ?1 END
				AND talk_threads.user_high_id = CASE WHEN users.id < ?1 THEN ?1 ELSE users.id END
			WHERE (friend_requests.requester_id = ?1 OR friend_requests.addressee_id = ?1)
				AND friend_requests.status = 'accepted'
			ORDER BY COALESCE(talk_threads.updated_at, friend_requests.updated_at) DESC, users.username`
		)
		.bind(userId)
		.all<FriendThreadRow>();

	return (rows.results ?? []).map((row) => ({
		id: row.thread_id ?? '',
		friend: toPublicUser(row),
		lastMessage: row.last_body
			? {
					body: row.last_body,
					senderName: row.last_sender_name ?? row.username,
					createdAt: row.last_created_at ?? ''
				}
			: null
	}));
}
