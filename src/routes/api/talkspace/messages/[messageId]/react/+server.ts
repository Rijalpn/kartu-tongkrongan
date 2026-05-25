import { json, type RequestHandler } from '@sveltejs/kit';
import { getDb, getUserFromSession, sessionCookieName } from '$lib/server/auth';
import { getThreadForUser, normalizeTalkReaction } from '$lib/server/talkspace';

type ReactionBody = {
	reaction?: unknown;
};

type MessageThreadRow = {
	id: string;
	thread_id: string;
};

type ExistingReactionRow = {
	reaction: string;
};

export const POST: RequestHandler = async (event) => {
	const db = getDb(event);
	const user = await getUserFromSession(db, event.cookies.get(sessionCookieName));

	if (!user) {
		return json({ error: 'Login dulu.' }, { status: 401 });
	}

	const body = (await event.request.json().catch(() => ({}))) as ReactionBody;
	const reaction = normalizeTalkReaction(body.reaction);

	if (!reaction) {
		return json({ error: 'React belum valid.' }, { status: 400 });
	}

	const messageId = event.params.messageId ?? '';
	const message = await db
		.prepare('SELECT id, thread_id FROM talk_messages WHERE id = ?1')
		.bind(messageId)
		.first<MessageThreadRow>();

	if (!message || !(await getThreadForUser(db, message.thread_id, user.id))) {
		return json({ error: 'Pesan belum ketemu.' }, { status: 404 });
	}

	const existing = await db
		.prepare('SELECT reaction FROM talk_reactions WHERE message_id = ?1 AND user_id = ?2')
		.bind(message.id, user.id)
		.first<ExistingReactionRow>();

	if (existing?.reaction === reaction) {
		await db
			.prepare('DELETE FROM talk_reactions WHERE message_id = ?1 AND user_id = ?2')
			.bind(message.id, user.id)
			.run();
		return json({ ok: true, reaction: null });
	}

	await db
		.prepare(
			`INSERT INTO talk_reactions (message_id, user_id, reaction)
			VALUES (?1, ?2, ?3)
			ON CONFLICT(message_id, user_id)
			DO UPDATE SET reaction = excluded.reaction, created_at = CURRENT_TIMESTAMP`
		)
		.bind(message.id, user.id, reaction)
		.run();

	return json({ ok: true, reaction });
};
