ALTER TABLE chat_membership_periods ADD COLUMN last_read_sequence BIGINT NOT NULL DEFAULT 0;
ALTER TABLE chat_members ADD COLUMN seen_sequence BIGINT NOT NULL DEFAULT 0;
ALTER TABLE chat_members ADD COLUMN retain_history BOOLEAN NOT NULL DEFAULT FALSE;
UPDATE chat_members SET seen_sequence=last_read_sequence;
