import { useEffect, useRef, useState, type ReactNode } from "react";
import {
  createChatTag,
  listChatTags,
  setChatTag,
} from "../../services/chatService";
import type { ChatTag } from "../../types/chat";
import { ChatTags } from "./useChatTags";

export function ChatTagsProvider({ children }: { children: ReactNode }) {
  const [tags, setTags] = useState<ChatTag[]>([]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const version = useRef(0);
  const mutating = useRef(false);
  const alive = useRef(false);
  useEffect(() => {
    let active = true;
    alive.current = true;
    const refresh = async () => {
      if (mutating.current) return;
      const request = ++version.current;
      try {
        const result = await listChatTags();
        if (active && request === version.current) {
          setTags(result);
          setError("");
        }
      } catch (failure) {
        if (active && request === version.current)
          setError((failure as Error).message);
      }
    };
    void refresh();
    const timer = window.setInterval(() => {
      if (document.visibilityState !== "hidden") void refresh();
    }, 30000);
    window.addEventListener("focus", refresh);
    return () => {
      alive.current = false;
      active = false;
      window.clearInterval(timer);
      window.removeEventListener("focus", refresh);
    };
  }, []);

  async function change(work: () => Promise<ChatTag[]>) {
    if (mutating.current) return false;
    mutating.current = true;
    version.current++;
    setBusy(true);
    setError("");
    try {
      const result = await work();
      if (alive.current) setTags(result);
      return true;
    } catch (failure) {
      if (alive.current) setError((failure as Error).message);
      return false;
    } finally {
      mutating.current = false;
      if (alive.current) setBusy(false);
    }
  }

  return (
    <ChatTags.Provider
      value={{
        tags,
        busy,
        error,
        create: (name) => change(() => createChatTag(name)),
        assign: (tag, conversation) =>
          change(() =>
            setChatTag(
              tag.id,
              conversation,
              !tag.conversationIds.includes(conversation),
            ),
          ),
      }}
    >
      {children}
    </ChatTags.Provider>
  );
}
