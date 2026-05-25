import { json, type RequestHandler } from '@sveltejs/kit';
import { playCards } from '$lib/game/local-round';
import { getDb, getUserFromSession, sessionCookieName } from '$lib/server/auth';
import {
	parseStoredGame,
	persistMatchResults,
	sanitizeCards,
	sanitizeGameForUser,
	serializeGame
} from '$lib/server/game-state';
import { getRoomByCode, normalizeRoomCode, touchRoomPlayer } from '$lib/server/rooms';

type RoomGameRow = {
	id: string;
	status: 'Lobby' | 'Playing';
	game_state: string | null;
};

type MoveBody = {
	cards?: unknown;
};

export const POST: RequestHandler = async (event) => {
	const db = getDb(event);
	const user = await getUserFromSession(db, event.cookies.get(sessionCookieName));

	if (!user) {
		return json({ error: 'Login dulu.' }, { status: 401 });
	}

	const code = normalizeRoomCode(event.params.code ?? '');
	const room = await db
		.prepare('SELECT id, status, game_state FROM rooms WHERE code = ?1')
		.bind(code)
		.first<RoomGameRow>();

	if (!room) {
		return json({ error: 'Room belum ketemu.' }, { status: 404 });
	}

	const body = (await event.request.json().catch(() => ({}))) as MoveBody;
	const cards = sanitizeCards(body.cards);

	if (!cards) {
		return json({ error: 'Kartu belum valid.' }, { status: 400 });
	}

	const game = parseStoredGame(room.game_state);

	if (room.status !== 'Playing' || !game) {
		return json({ error: 'Match belum mulai.' }, { status: 409 });
	}

	if (!game.players.some((player) => player.id === user.id)) {
		return json({ error: 'Kamu bukan pemain di match ini.' }, { status: 403 });
	}

	const wasRoundOver = game.roundOver;
	const wasMatchOver = game.matchOver;
	const result = playCards(game, user.id, cards);

	if (!result.ok) {
		return json(
			{
				error: result.message,
				game: sanitizeGameForUser(result.state, user.id),
				room: await getRoomByCode(db, code),
				userPlayerId: user.id
			},
			{ status: 400 }
		);
	}

	await persistMatchResults(db, result.state, wasMatchOver);
	await db
		.prepare(
			`UPDATE rooms
			SET game_state = ?1,
				game_version = game_version + 1,
				total_moves = total_moves + 1,
				rounds_played = rounds_played + ?2,
				updated_at = CURRENT_TIMESTAMP
			WHERE id = ?3`
		)
		.bind(serializeGame(result.state), !wasRoundOver && result.state.roundOver ? 1 : 0, room.id)
		.run();
	await touchRoomPlayer(db, room.id, user.id);

	return json({
		room: await getRoomByCode(db, code),
		game: sanitizeGameForUser(result.state, user.id),
		userPlayerId: user.id
	});
};
