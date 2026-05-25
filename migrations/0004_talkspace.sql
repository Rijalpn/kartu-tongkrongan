CREATE TABLE IF NOT EXISTS talk_threads (
	id TEXT PRIMARY KEY,
	user_low_id TEXT NOT NULL,
	user_high_id TEXT NOT NULL,
	created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
	updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
	FOREIGN KEY (user_low_id) REFERENCES users (id) ON DELETE CASCADE,
	FOREIGN KEY (user_high_id) REFERENCES users (id) ON DELETE CASCADE,
	UNIQUE (user_low_id, user_high_id)
);

CREATE INDEX IF NOT EXISTS talk_threads_low_idx ON talk_threads (user_low_id, updated_at);
CREATE INDEX IF NOT EXISTS talk_threads_high_idx ON talk_threads (user_high_id, updated_at);

CREATE TABLE IF NOT EXISTS talk_messages (
	id TEXT PRIMARY KEY,
	thread_id TEXT NOT NULL,
	sender_id TEXT NOT NULL,
	reply_to_id TEXT,
	body TEXT NOT NULL,
	created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
	FOREIGN KEY (thread_id) REFERENCES talk_threads (id) ON DELETE CASCADE,
	FOREIGN KEY (sender_id) REFERENCES users (id) ON DELETE CASCADE,
	FOREIGN KEY (reply_to_id) REFERENCES talk_messages (id) ON DELETE SET NULL
);

CREATE INDEX IF NOT EXISTS talk_messages_thread_idx ON talk_messages (thread_id, created_at);
CREATE INDEX IF NOT EXISTS talk_messages_sender_idx ON talk_messages (sender_id, created_at);

CREATE TABLE IF NOT EXISTS talk_reactions (
	message_id TEXT NOT NULL,
	user_id TEXT NOT NULL,
	reaction TEXT NOT NULL,
	created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
	PRIMARY KEY (message_id, user_id),
	FOREIGN KEY (message_id) REFERENCES talk_messages (id) ON DELETE CASCADE,
	FOREIGN KEY (user_id) REFERENCES users (id) ON DELETE CASCADE
);

CREATE INDEX IF NOT EXISTS talk_reactions_message_idx ON talk_reactions (message_id, reaction);
