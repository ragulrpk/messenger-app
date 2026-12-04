import { statusLabels } from "./presence";
// Render a profile image or initials with presence styling.
export default function Avatar({
  name,
  group = false,
  online,
  url,
}: {
  name: string;
  group?: boolean;
  online?: boolean;
  url?: string;
}) {
  return (
    <span
      className={`chat-avatar${group ? " group-avatar" : ""}${online === false ? " offline-avatar" : ""}`}
    >
      {url ? (
        <img src={url} alt="" />
      ) : group ? (
        "#"
      ) : (
        name
          .split(" ")
          .map((w) => w.replace(/[^\p{L}\p{N}]/gu, "")[0])
          .filter(Boolean)
          .slice(0, 2)
          .join("")
          .toUpperCase()
      )}
      {online !== undefined && (
        <span
          className={"presence " + (online ? "online" : "offline")}
          role="img"
          aria-label={statusLabels[online ? "online" : "offline"]}
          title={statusLabels[online ? "online" : "offline"]}
        />
      )}
    </span>
  );
}
