CREATE TABLE IF NOT EXISTS rooms (
	id TEXT PRIMARY KEY,
	code TEXT NOT NULL UNIQUE,
	master_user_id TEXT NOT NULL,
	player_count INTEGER NOT NULL,
	target_score INTEGER NOT NULL,
	rounds_played INTEGER NOT NULL DEFAULT 0,
	total_moves INTEGER NOT NULL DEFAULT 0,
	status TEXT NOT NULL DEFAULT 'Lobby',
	created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
	updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
	FOREIGN KEY (master_user_id) REFERENCES users (id) ON DELETE CASCADE
);

CREATE INDEX IF NOT EXISTS rooms_code_idx ON rooms (code);
CREATE INDEX IF NOT EXISTS rooms_master_idx ON rooms (master_user_id);

CREATE TABLE IF NOT EXISTS room_players (
	room_id TEXT NOT NULL,
	user_id TEXT NOT NULL,
	seat_index INTEGER NOT NULL,
	status TEXT NOT NULL DEFAULT 'Ready',
	joined_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
	last_seen_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
	PRIMARY KEY (room_id, user_id),
	UNIQUE (room_id, seat_index),
	FOREIGN KEY (room_id) REFERENCES rooms (id) ON DELETE CASCADE,
	FOREIGN KEY (user_id) REFERENCES users (id) ON DELETE CASCADE
);

CREATE INDEX IF NOT EXISTS room_players_user_idx ON room_players (user_id);
CREATE INDEX IF NOT EXISTS room_players_room_idx ON room_players (room_id, seat_index);
