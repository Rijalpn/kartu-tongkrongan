import { json, type RequestHandler } from '@sveltejs/kit';
import { getDb, getUserFromSession, sessionCookieName, toPublicUser } from '$lib/server/auth';
import { cleanMessageBody, getThreadForUser, otherThreadUserId } from '$lib/server/talkspace';

type MessageBody = {
	body?: unknown;
	replyToId?: unknown;
};

type MessageRow = {
	id: string;
	body: string;
	created_at: string;
	sender_id: string;
	sender_email: string;
	sender_username: string;
	sender_title: string;
	sender_games_played: number;
	reply_to_id: string | null;
	reply_body: string | null;
	reply_sender_username: string | null;
};

type ReactionRow = {
	message_id: string;
	reaction: string;
	count: number;
	reacted_by_me: number;
};

type UserRow = {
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

	const threadId = event.params.threadId ?? '';
	const thread = await getThreadForUser(db, threadId, user.id);

	if (!thread) {
		return json({ error: 'Talkspace belum ketemu.' }, { status: 404 });
	}

	const friend = await db
		.prepare('SELECT id, email, username, title, games_played FROM users WHERE id = ?1')
		.bind(otherThreadUserId(thread, user.id))
		.first<UserRow>();

	const messageRows = await db
		.prepare(
			`SELECT
				talk_messages.id,
				talk_messages.body,
				talk_messages.created_at,
				sender.id AS sender_id,
				sender.email AS sender_email,
				sender.username AS sender_username,
				sender.title AS sender_title,
				sender.games_played AS sender_games_played,
				reply.id AS reply_to_id,
				reply.body AS reply_body,
				reply_sender.username AS reply_sender_username
			FROM talk_messages
			JOIN users AS sender ON sender.id = talk_messages.sender_id
			LEFT JOIN talk_messages AS reply ON reply.id = talk_messages.reply_to_id
			LEFT JOIN users AS reply_sender ON reply_sender.id = reply.sender_id
			WHERE talk_messages.thread_id = ?1
			ORDER BY talk_messages.created_at DESC
			LIMIT 80`
		)
		.bind(thread.id)
		.all<MessageRow>();
	const messages = (messageRows.results ?? []).reverse();
	const reactionRows = await db
		.prepare(
			`SELECT
				talk_reactions.message_id,
				talk_reactions.reaction,
				COUNT(*) AS count,
				MAX(CASE WHEN talk_reactions.user_id = ?1 THEN 1 ELSE 0 END) AS reacted_by_me
			FROM talk_reactions
			JOIN talk_messages ON talk_messages.id = talk_reactions.message_id
			WHERE talk_messages.thread_id = ?2
			GROUP BY talk_reactions.message_id, talk_reactions.reaction`
		)
		.bind(user.id, thread.id)
		.all<ReactionRow>();
	const reactionsByMessage = groupReactions(reactionRows.results ?? []);

	return json({
		thread: {
			id: thread.id,
			friend: friend ? toPublicUser(friend) : null
		},
		messages: messages.map((message) => ({
			id: message.id,
			body: message.body,
			createdAt: message.created_at,
			sender: toPublicUser({
				id: message.sender_id,
				email: message.sender_email,
				username: message.sender_username,
				title: message.sender_title,
				games_played: message.sender_games_played
			}),
			replyTo: message.reply_to_id
				? {
						id: message.reply_to_id,
						body: message.reply_body ?? '',
						senderName: message.reply_sender_username ?? 'Friend'
					}
				: null,
			reactions: reactionsByMessage.get(message.id) ?? []
		}))
	});
};

export const POST: RequestHandler = async (event) => {
	const db = getDb(event);
	const user = await getUserFromSession(db, event.cookies.get(sessionCookieName));

	if (!user) {
		return json({ error: 'Login dulu.' }, { status: 401 });
	}

	const threadId = event.params.threadId ?? '';
	const thread = await getThreadForUser(db, threadId, user.id);

	if (!thread) {
		return json({ error: 'Talkspace belum ketemu.' }, { status: 404 });
	}

	const body = (await event.request.json().catch(() => ({}))) as MessageBody;
	const message = cleanMessageBody(body.body);
	const replyToId = typeof body.replyToId === 'string' && body.replyToId ? body.replyToId : null;

	if (message.length === 0) {
		return json({ error: 'Pesan masih kosong.' }, { status: 400 });
	}

	if (replyToId) {
		const reply = await db
			.prepare('SELECT id FROM talk_messages WHERE id = ?1 AND thread_id = ?2')
			.bind(replyToId, thread.id)
			.first<{ id: string }>();

		if (!reply) {
			return json({ error: 'Pesan reply belum ketemu.' }, { status: 404 });
		}
	}

	await db.batch([
		db
			.prepare(
				`INSERT INTO talk_messages (id, thread_id, sender_id, reply_to_id, body)
				VALUES (?1, ?2, ?3, ?4, ?5)`
			)
			.bind(crypto.randomUUID(), thread.id, user.id, replyToId, message),
		db
			.prepare('UPDATE talk_threads SET updated_at = CURRENT_TIMESTAMP WHERE id = ?1')
			.bind(thread.id)
	]);

	return GET(event);
};

function groupReactions(rows: ReactionRow[]) {
	const grouped = new Map<
		string,
		Array<{ reaction: string; count: number; reactedByMe: boolean }>
	>();

	for (const row of rows) {
		const existing = grouped.get(row.message_id) ?? [];
		existing.push({
			reaction: row.reaction,
			count: Number(row.count),
			reactedByMe: Boolean(row.reacted_by_me)
		});
		grouped.set(row.message_id, existing);
	}

	return grouped;
}
