import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { getMessageReceipts } from "../../services/chatService";
import type { ChatMessage } from "../../types/chat";

type Receipts = Awaited<ReturnType<typeof getMessageReceipts>>;

export default function MessageInfoDialog({
  message,
  onClose,
}: {
  message: ChatMessage;
  onClose: () => void;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const close = useRef<HTMLButtonElement>(null);
  const [receipts, setReceipts] = useState<Receipts | null>(null);
  const [error, setError] = useState("");
  useEffect(() => {
    const popup = dialog.current!;
    const previous = document.activeElement as HTMLElement | null;
    if (typeof popup.showModal === "function") popup.showModal();
    else popup.setAttribute("open", "");
    close.current?.focus();
    return () => {
      if (typeof popup.close === "function") popup.close();
      else popup.removeAttribute("open");
      if (previous?.isConnected) previous.focus();
    };
  }, []);
  useEffect(() => {
    let active = true;
    getMessageReceipts(message.id).then(
      (result) => {
        if (active) setReceipts(result);
      },
      (failure) => {
        if (active) setError(failure.message);
      },
    );
    return () => {
      active = false;
    };
  }, [message.id]);
  const files = message.attachments?.length
    ? message.attachments
    : message.attachment
      ? [message.attachment]
      : [];

  return createPortal(
    <dialog
      ref={dialog}
      className="message-info-dialog"
      aria-label="Message info"
      onCancel={(event) => {
        event.preventDefault();
        onClose();
      }}
      onClick={(event) => {
        if (event.target === event.currentTarget) onClose();
      }}
    >
      <header>
        <h2>Message info</h2>
        <button
          ref={close}
          type="button"
          className="icon-button"
          aria-label="Close message info"
          onClick={onClose}
        >
          ×
        </button>
      </header>
      <div className="message-info-preview">
        {message.text && <p>{message.text}</p>}
        {files.map((file) => (
          <div key={file.id}>{file.name}</div>
        ))}
        <small>{new Date(message.sentAt).toLocaleString()}</small>
      </div>
      {error ? (
        <p role="alert">{error}</p>
      ) : receipts === null ? (
        <p role="status">Loading message receipts…</p>
      ) : (
        <div className="message-info-sections">
          {[
            { title: "Sent", state: "sent", ticks: "✓", people: receipts.sent },
            {
              title: "Delivered",
              state: "delivered",
              ticks: "✓✓",
              people: receipts.delivered,
            },
            {
              title: "Read by",
              state: "seen",
              ticks: "✓✓",
              people: receipts.readBy,
            },
          ].map(({ title, state, ticks, people }) => (
            <section key={state}>
              <h3>
                <span className={`receipt ${state}`} aria-hidden="true">
                  {ticks}
                </span>{" "}
                {title} ({people.length})
              </h3>
              {people.length ? (
                <ul>
                  {people.map((person) => (
                    <li key={person.id}>{person.name}</li>
                  ))}
                </ul>
              ) : (
                <p>No recipients</p>
              )}
            </section>
          ))}
        </div>
      )}
    </dialog>,
    document.body,
  );
}
