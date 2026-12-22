-- Existing uploads must also expire within 30 days of their original creation.
UPDATE chat_files SET expires_at=created_at + INTERVAL '30' DAY
WHERE expires_at > created_at + INTERVAL '30' DAY;
