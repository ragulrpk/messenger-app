CREATE TABLE chat_live_presence (
    socket_id VARCHAR(128) PRIMARY KEY,
    user_id UUID NOT NULL REFERENCES app_users(id) ON DELETE CASCADE,
    expires_at TIMESTAMP WITH TIME ZONE NOT NULL
);

CREATE INDEX chat_live_presence_user_expiry ON chat_live_presence(user_id, expires_at);
CREATE INDEX chat_live_presence_expiry ON chat_live_presence(expires_at);
