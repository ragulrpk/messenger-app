import { useState } from "react";
import {
  listInvestigationConversations,
  openInvestigationCase,
  readInvestigationTranscript,
  searchInvestigationPeople,
} from "../../services/adminService";
import useAdminAction from "./useAdminAction";

const emptyPage = { items: [], hasMore: false };
const emptyDetails = { reference: "", reason: "", from: "", through: "" };

function date(value) {
  return new Date(value).toLocaleString();
}

export default function AdminInvestigations() {
  const { run, pending, error, setError } = useAdminAction();
  const [query, setQuery] = useState("");
  const [searched, setSearched] = useState(null);
  const [people, setPeople] = useState(emptyPage);
  const [subject, setSubject] = useState(null);
  const [details, setDetails] = useState(emptyDetails);
  const [caseId, setCaseId] = useState(null);
  const [conversations, setConversations] = useState(null);
  const [transcript, setTranscript] = useState(null);

  async function search(searchTerm, offset = 0) {
    const page = await run(() => searchInvestigationPeople(searchTerm, offset));
    if (!page) return;
    setSearched(searchTerm);
    setPeople((current) => ({
      ...page,
      items: offset ? [...current.items, ...page.items] : page.items,
    }));
  }

  async function loadConversations(id, offset = 0) {
    const page = await run(() => listInvestigationConversations(id, offset));
    if (!page) return;
    setConversations((current) => ({
      ...page,
      items: offset ? [...current.items, ...page.items] : page.items,
    }));
  }

  async function open(event) {
    event.preventDefault();
    const opened = await run(() =>
      openInvestigationCase({ subjectId: subject.id, ...details }),
    );
    if (!opened) return;
    setCaseId(opened.id);
    await loadConversations(opened.id);
  }

  async function read(conversation, before) {
    const page = await run(() =>
      readInvestigationTranscript(caseId, conversation.id, before),
    );
    if (!page) return;
    setTranscript((current) => ({
      ...page,
      conversation,
      items: before == null ? page.items : [...current.items, ...page.items],
    }));
  }

  function choose(person) {
    setSubject(person);
    setDetails(emptyDetails);
    setCaseId(null);
    setConversations(null);
    setTranscript(null);
    setError("");
  }

  return (
    <>
      {error && (
        <p role="alert" className="admin-error">
          {error}
        </p>
      )}
      <section className="profile-section">
        <header>
          <h2>Investigations</h2>
          <p>
            Review retained messages for a specific user and case. Access is
            logged.
          </p>
        </header>
        <form
          className="password-form"
          role="search"
          onSubmit={(event) => {
            event.preventDefault();
            void search(query);
          }}
        >
          <div className="password-field">
            <label htmlFor="investigation-search">
              Name, username or GPF number
            </label>
            <input
              id="investigation-search"
              type="search"
              maxLength={100}
              value={query}
              onChange={(event) => setQuery(event.target.value)}
            />
          </div>
          <div className="password-actions">
            <button type="submit" disabled={pending}>
              Find users
            </button>
          </div>
          {searched !== null && people.items.length === 0 && (
            <p>No matching users.</p>
          )}
          <ul className="admin-accounts">
            {people.items.map((person) => (
              <li key={person.id}>
                <button
                  type="button"
                  className="admin-row"
                  disabled={pending}
                  onClick={() => choose(person)}
                >
                  {person.name}{" "}
                  <span className="admin-username">@{person.loginId}</span>
                </button>
              </li>
            ))}
          </ul>
          {people.hasMore && (
            <div className="password-actions">
              <button
                type="button"
                disabled={pending}
                onClick={() => void search(searched, people.items.length)}
              >
                More users
              </button>
            </div>
          )}
        </form>
      </section>
      {subject && !caseId && (
        <section className="profile-section">
          <header>
            <h2>Open a case for {subject.name}</h2>
            <p>The selected dates are inclusive and use UTC.</p>
          </header>
          <form className="password-form" onSubmit={open}>
            {[
              ["reference", "Case reference", "text", 80],
              ["reason", "Reason for access", "text", 500],
              ["from", "From date", "date"],
              ["through", "Through date", "date"],
            ].map(([field, label, type, maxLength]) => (
              <div className="password-field" key={field}>
                <label htmlFor={`investigation-${field}`}>{label}</label>
                <input
                  id={`investigation-${field}`}
                  type={type}
                  maxLength={maxLength}
                  value={details[field]}
                  required
                  disabled={pending}
                  onChange={(event) =>
                    setDetails({ ...details, [field]: event.target.value })
                  }
                />
              </div>
            ))}
            <div className="password-actions">
              <button type="submit" disabled={pending}>
                Open case
              </button>
            </div>
          </form>
        </section>
      )}
      {caseId && (
        <section className="profile-section">
          <header>
            <h2>Conversations for {subject.name}</h2>
            <p>
              {details.reference} · {details.from} through {details.through} UTC
            </p>
          </header>
          <div className="password-form">
            {conversations?.items.length === 0 && (
              <p>No conversations in this date range.</p>
            )}
            <ul className="admin-accounts">
              {conversations?.items.map((conversation) => (
                <li key={conversation.id}>
                  <button
                    type="button"
                    className="admin-row"
                    disabled={pending}
                    onClick={() => void read(conversation)}
                  >
                    {conversation.name}{" "}
                    <span className="admin-username">
                      {conversation.type === "DIRECT" ? "Direct" : "Group"}
                    </span>
                  </button>
                </li>
              ))}
            </ul>
            {(!conversations || conversations.hasMore) && (
              <div className="password-actions">
                <button
                  type="button"
                  disabled={pending}
                  onClick={() =>
                    void loadConversations(
                      caseId,
                      conversations?.items.length ?? 0,
                    )
                  }
                >
                  {conversations ? "More conversations" : "Load conversations"}
                </button>
              </div>
            )}
          </div>
        </section>
      )}
      {transcript && (
        <section className="profile-section">
          <header>
            <h2>{transcript.conversation.name}</h2>
            <p>Read-only transcript · newest messages first</p>
          </header>
          <div className="password-form">
            <ol className="investigation-transcript">
              {transcript.items.map((message) => (
                <li key={message.id}>
                  <small>
                    {message.sender} (@{message.username}) ·{" "}
                    {date(message.sentAt)}
                    {message.editedAt && " · Edited"}
                    {message.unsentAt && " · Unsent"}
                  </small>
                  <p>
                    {message.text ||
                      (message.attachments.length
                        ? ""
                        : "Message text unavailable")}
                  </p>
                  {message.attachments.length > 0 && (
                    <ul>
                      {message.attachments.map((file, index) => (
                        <li key={index}>
                          <strong>{file.filename}</strong> ·{" "}
                          {file.size.toLocaleString()} bytes · uploaded by @
                          {file.uploader} on {date(file.uploadedAt)}
                          {" · "}
                          {file.deletedAt
                            ? `File removed ${date(file.deletedAt)}`
                            : Date.parse(file.expiresAt) <= Date.now()
                              ? "File expired"
                              : `Expires ${date(file.expiresAt)}`}
                        </li>
                      ))}
                    </ul>
                  )}
                </li>
              ))}
            </ol>
            {transcript.nextBefore != null && (
              <div className="password-actions">
                <button
                  type="button"
                  disabled={pending}
                  onClick={() =>
                    void read(transcript.conversation, transcript.nextBefore)
                  }
                >
                  Older messages
                </button>
              </div>
            )}
          </div>
        </section>
      )}
    </>
  );
}
