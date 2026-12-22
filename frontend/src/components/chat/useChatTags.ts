import { createContext, useContext } from "react";
import type { ChatTag } from "../../types/chat";

export const ChatTags = createContext<{
  tags: ChatTag[];
  busy: boolean;
  error: string;
  create: (name: string) => Promise<boolean>;
  assign: (tag: ChatTag, conversation: string) => Promise<boolean>;
}>({
  tags: [],
  busy: false,
  error: "",
  create: async () => false,
  assign: async () => false,
});

export function useChatTags() {
  return useContext(ChatTags);
}
