ALTER TABLE chat_members ADD COLUMN received_sequence BIGINT NOT NULL DEFAULT 0;
UPDATE chat_members SET received_sequence=last_delivered_sequence;
ALTER TABLE chat_membership_periods ADD COLUMN last_delivered_sequence BIGINT NOT NULL DEFAULT 0;
UPDATE chat_membership_periods SET last_delivered_sequence=last_read_sequence;
