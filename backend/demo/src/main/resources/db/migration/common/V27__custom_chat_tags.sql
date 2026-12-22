CREATE TABLE chat_tags (
    id UUID PRIMARY KEY,
    user_id UUID NOT NULL REFERENCES app_users(id) ON DELETE CASCADE,
    name VARCHAR(50) NOT NULL,
    normalized_name VARCHAR(50) NOT NULL,
    UNIQUE (user_id, normalized_name),
    UNIQUE (id, user_id)
);
CREATE TABLE chat_tag_conversations (
    tag_id UUID NOT NULL,
    user_id UUID NOT NULL,
    conversation_id UUID NOT NULL,
    PRIMARY KEY (tag_id, conversation_id),
    FOREIGN KEY (tag_id, user_id) REFERENCES chat_tags(id, user_id) ON DELETE CASCADE,
    FOREIGN KEY (conversation_id, user_id) REFERENCES chat_members(conversation_id, user_id) ON DELETE CASCADE
);
-- Preserve existing Work assignments as a personal tag when upgrading.
INSERT INTO chat_tags(id,user_id,name,normalized_name)
SELECT DISTINCT user_id,user_id,'Work','work' FROM chat_members WHERE work=true;
INSERT INTO chat_tag_conversations(tag_id,user_id,conversation_id)
SELECT user_id,user_id,conversation_id FROM chat_members WHERE work=true;
