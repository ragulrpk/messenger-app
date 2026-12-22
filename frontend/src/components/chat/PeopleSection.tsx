import { useEffect, useState } from "react";
import Avatar from "./Avatar";
import { findPeople } from "../../services/chatService";
import type { ConversationType, UserProfile } from "../../types/chat";

// List everyone in the directory alphabetically.
export default function PeopleSection({
  onSelect,
}: {
  onSelect: (type: ConversationType, id: string, name: string) => void;
}) {
  const [people, setPeople] = useState<UserProfile[] | null>(null);
  const [error, setError] = useState("");
  const [retry, setRetry] = useState(0);
  useEffect(() => {
    let active = true;
    findPeople("").then(
      (found) => {
        if (active)
          setPeople(
            [...found].sort((a, b) =>
              a.name.localeCompare(b.name, undefined, { sensitivity: "base" }),
            ),
          );
      },
      (e) => active && setError((e as Error).message),
    );
    return () => {
      active = false;
    };
  }, [retry]);
  return (
    <section className="conversation-section" aria-label="PEOPLE">
      <h2>
        PEOPLE
        <span>{people?.length ?? 0}</span>
      </h2>
      {error ? (
        <p className="list-empty" role="alert">
          {error}{" "}
          <button
            onClick={() => {
              setError("");
              setRetry((v) => v + 1);
            }}
          >
            Retry
          </button>
        </p>
      ) : !people ? (
        <p className="list-empty" role="status">
          Loading people…
        </p>
      ) : !people.length ? (
        <p className="list-empty">No people yet</p>
      ) : (
        people.map((person) => (
          <button
            className="search-result"
            key={person.id}
            onClick={() => onSelect("DIRECT", person.id, person.name)}
          >
            <Avatar name={person.name} />
            <span>
              <strong>{person.name}</strong>
              <small>@{person.username}</small>
            </span>
          </button>
        ))
      )}
    </section>
  );
}
