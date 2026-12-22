ALTER TABLE user_presence ADD COLUMN note_starts_at TIMESTAMP WITH TIME ZONE;
ALTER TABLE user_presence ADD COLUMN note_ends_at TIMESTAMP WITH TIME ZONE;
ALTER TABLE user_presence ADD CONSTRAINT note_window_valid CHECK (
    (note_starts_at IS NULL AND note_ends_at IS NULL)
    OR (note_starts_at IS NOT NULL AND note_ends_at IS NOT NULL AND note_starts_at < note_ends_at)
);
