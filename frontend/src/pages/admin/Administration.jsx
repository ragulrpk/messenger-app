import { useEffect, useRef, useState } from "react";
import { Link, Navigate } from "react-router-dom";
import { useAuth } from "../../context/useAuth";
import Brand from "../../components/Brand";
import AdminPeople from "./AdminPeople";
import AdminGroups from "./AdminGroups";
import AdminActivity from "./AdminActivity";
import AdminInvestigations from "./AdminInvestigations";
import AdminOrganisation from "./AdminOrganisation";
import "../profile/Profile.css";

const TABS = [
  ["people", "People"],
  ["create-user", "Create user"],
  ["groups", "Groups"],
  ["activity", "Activity"],
  ["organisation", "Organisation master"],
];

// Workspace administration, like Slack or Teams: people, groups and an
// activity record. The server checks for an administrator who signed in with
// the emailed code on every request; this page only follows along.
export default function Administration() {
  const { user } = useAuth();
  const [tab, setTab] = useState("people");
  const heading = useRef(null);
  useEffect(() => heading.current?.focus(), []);
  if (user?.administrator !== true) return <Navigate to="/chat" replace />;
  const tabs = user.scopedAdministrator
    ? TABS.slice(0, 2)
    : user.investigator
      ? [...TABS, ["investigations", "Investigations"]]
      : TABS;
  const activeTab = tabs.some(([id]) => id === tab) ? tab : "people";

  return (
    <div className="profile-page">
      <header className="profile-topbar">
        <Brand />
        <Link to="/chat">← Back to chat</Link>
      </header>
      <main className="profile-content" aria-labelledby="admin-title">
        <div className="profile-heading">
          <span>
            {user.scopedAdministrator
              ? "SECOND-LEVEL ADMINISTRATION"
              : "GLOBAL ADMINISTRATION"}
          </span>
          <h1 id="admin-title" ref={heading} tabIndex={-1}>
            Workspace
          </h1>
          <p>
            {user.scopedAdministrator
              ? `Manage employees in ${[user.wing, user.level, user.division, user.zone, user.circle].filter(Boolean).join(" / ") || "your assigned organisation"}.`
              : "Manage people, groups and organisation master data. Review administrative activity across the workspace."}
          </p>
        </div>
        <div className="admin-tabs" role="tablist" aria-label="Administration">
          {tabs.map(([id, label]) => (
            <button
              key={id}
              id={`admin-tab-${id}`}
              type="button"
              role="tab"
              aria-selected={activeTab === id}
              aria-controls={`admin-panel-${id}`}
              onClick={() => setTab(id)}
            >
              {label}
            </button>
          ))}
        </div>
        <div
          id={`admin-panel-${activeTab}`}
          role="tabpanel"
          aria-labelledby={`admin-tab-${activeTab}`}
          className="profile-sections"
        >
          {activeTab === "people" && <AdminPeople key="people" self={user} />}
          {activeTab === "create-user" && (
            <AdminPeople key="create" self={user} creating />
          )}
          {activeTab === "groups" && <AdminGroups />}
          {activeTab === "activity" && <AdminActivity />}
          {activeTab === "investigations" && <AdminInvestigations />}
          {activeTab === "organisation" && <AdminOrganisation />}
        </div>
      </main>
    </div>
  );
}
