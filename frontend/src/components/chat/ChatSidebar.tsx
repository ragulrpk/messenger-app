import { useEffect, useState, type ReactNode } from "react";
import CurrentUserHeader from "./CurrentUserHeader";
import ConversationSearch from "./ConversationSearch";
import ConversationSection from "./ConversationSection";
import PeopleSection from "./PeopleSection";
import { useChatTags } from "./useChatTags";
import { filterConversations, sections } from "./chatState";
import type {
  Conversation,
  ConversationAction,
  ConversationFilter,
  ConversationType,
  User,
} from "../../types/chat";
// Render directory search, the conversation list, and everyone in the directory.
export default function ChatSidebar(props: {
  user: User;
  conversations: Conversation[];
  selectedId: string | null;
  query: string;
  onQuery: (value: string) => void;
  onSelect: (id: string) => void;
  onResult: (type: ConversationType, id: string, name: string) => void;
  onAction: (id: string, action: ConversationAction) => void;
  loading?: boolean;
  error?: string;
  onRetry?: () => void;
  onMore?: () => void;
  opening?: boolean;
  openError?: string;
  actionError?: string;
  onNewGroup?: () => void;
  groupPanel?: ReactNode;
}) {
  const [filter, setFilter] = useState<string>("all");
  const [creatingTag, setCreatingTag] = useState(false);
  const [tagName, setTagName] = useState("");
  const { tags, busy, error: tagError, create } = useChatTags();
  const { loading, error, onMore } = props;
  // A tag can match older conversations, so continue the existing pagination
  // while a filter is selected instead of showing only the first loaded page.
  useEffect(() => {
    if (filter !== "all" && !loading && !error) onMore?.();
  }, [filter, loading, error, onMore]);
  const filters: { id: string; label: string }[] = [
    { id: "all", label: "All" },
    { id: "unread", label: "Unread" },
    { id: "favorite", label: "Favorites" },
    { id: "groups", label: "Groups" },
    ...tags.map((tag) => ({ id: tag.id, label: tag.name })),
  ];
  function matching(id: string) {
    const custom = tags.find((tag) => tag.id === id);
    if (!custom)
      return filterConversations(props.conversations, id as ConversationFilter);
    const members = new Set(custom.conversationIds);
    return props.conversations.filter((c) => !c.hidden && members.has(c.id));
  }
  const { pinned, recent } = sections(props.conversations);
  const filtered = matching(filter).sort(
    (a, b) => Date.parse(b.updatedAt) - Date.parse(a.updatedAt),
  );
  const shared = {
    selectedId: props.selectedId,
    onSelect: props.onSelect,
    onAction: props.onAction,
  };
  return (
    <aside className="conversation-sidebar">
      <CurrentUserHeader user={props.user} />
      <ConversationSearch
        query={props.query}
        onQuery={props.onQuery}
        onSelect={props.onResult}
      />
      <div className="chat-filters" role="group" aria-label="Chat filters">
        {filters.map(({ id, label }) => {
          const count = id === "all" ? 0 : matching(id).length;
          return (
            <button
              key={id}
              type="button"
              aria-pressed={filter === id}
              onClick={() => setFilter(id)}
            >
              {label}
              {count > 0 && <span> {count}</span>}
            </button>
          );
        })}
        <button
          type="button"
          aria-expanded={creatingTag}
          onClick={() => setCreatingTag(!creatingTag)}
        >
          ＋ New tag
        </button>
      </div>
      {creatingTag && (
        <form
          className="chat-tag-form"
          onSubmit={async (event) => {
            event.preventDefault();
            if (tagName.trim() && (await create(tagName.trim()))) {
              setTagName("");
              setCreatingTag(false);
            }
          }}
        >
          <label htmlFor="new-chat-tag">Tag name</label>
          <div>
            <input
              id="new-chat-tag"
              value={tagName}
              maxLength={50}
              required
              onChange={(event) => setTagName(event.target.value)}
              disabled={busy}
              autoFocus
            />
            <button type="submit" disabled={busy || !tagName.trim()}>
              Create tag
            </button>
          </div>
        </form>
      )}
      {tagError && (
        <p className="messaging-notice" role="alert">
          {tagError}
        </p>
      )}
      {props.onNewGroup && !props.groupPanel && (
        <button className="new-group-button" onClick={props.onNewGroup}>
          ＋ New group
        </button>
      )}
      {props.groupPanel}
      {props.loading && (
        <p className="messaging-notice" role="status">
          Loading conversations…
        </p>
      )}
      {props.error && (
        <p className="messaging-notice" role="alert">
          {props.error}{" "}
          <button onClick={props.onRetry}>Retry conversations</button>
        </p>
      )}
      {props.opening && (
        <p className="messaging-notice" role="status">
          Opening conversation…
        </p>
      )}
      {props.openError && (
        <p className="messaging-notice" role="alert">
          {props.openError} Select the person to retry.
        </p>
      )}
      {props.actionError && (
        <p className="messaging-notice" role="alert">
          {props.actionError} Your change was not saved.
        </p>
      )}
      {filter === "all" ? (
        <>
          <ConversationSection
            title="PINNED"
            conversations={pinned}
            {...shared}
          />
          <ConversationSection
            title="RECENT"
            conversations={recent}
            {...shared}
          />
        </>
      ) : (
        <ConversationSection
          title={filters.find((item) => item.id === filter)?.label ?? "Tag"}
          conversations={filtered}
          {...shared}
        />
      )}
      {props.onMore && (
        <button className="history-more" onClick={props.onMore}>
          Load more conversations
        </button>
      )}
      {filter === "all" && <PeopleSection onSelect={props.onResult} />}
    </aside>
  );
}
