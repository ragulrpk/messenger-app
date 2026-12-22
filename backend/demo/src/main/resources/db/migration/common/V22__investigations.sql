ALTER TABLE app_users ADD COLUMN investigator BOOLEAN NOT NULL DEFAULT FALSE;

CREATE TABLE investigation_cases (
    id UUID PRIMARY KEY,
    investigator_id UUID NOT NULL REFERENCES app_users(id),
    subject_id UUID NOT NULL REFERENCES app_users(id),
    case_reference VARCHAR(80) NOT NULL,
    reason VARCHAR(500) NOT NULL,
    starts_at TIMESTAMP WITH TIME ZONE NOT NULL,
    ends_at TIMESTAMP WITH TIME ZONE NOT NULL,
    created_at TIMESTAMP WITH TIME ZONE NOT NULL,
    CHECK (starts_at < ends_at)
);

CREATE TABLE chat_membership_periods (
    conversation_id UUID NOT NULL REFERENCES chat_conversations(id) ON DELETE CASCADE,
    user_id UUID NOT NULL REFERENCES app_users(id) ON DELETE CASCADE,
    joined_at TIMESTAMP WITH TIME ZONE NOT NULL,
    left_at TIMESTAMP WITH TIME ZONE NOT NULL,
    PRIMARY KEY (user_id, conversation_id, joined_at)
);
