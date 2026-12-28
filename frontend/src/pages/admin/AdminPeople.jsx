import { useEffect, useRef, useState } from "react";
import {
  bulkAddPeople,
  createPerson,
  getPerson,
  listOrganisation,
  listPeople,
  resetPersonPassword,
  setPersonAdministrator,
  setPersonEnabled,
  signOutPerson,
  updatePerson,
} from "../../services/adminService";
import useAdminAction from "./useAdminAction";
import OrganisationFields from "./OrganisationFields";
import {
  newPasswordError,
  passwordPolicy,
} from "../profile/passwordValidation";

const EMPTY = {
  hasGpf: true,
  gpfNumber: "",
  username: "",
  name: "",
  email: "",
  mobile: "",
  cadre: "",
  role: "employee",
};

function organisationSelection(person = {}) {
  return {
    wing: person.wing ?? "",
    level: person.level ?? "",
    division: person.division ?? "",
    zone: person.zone ?? "",
    circle: person.circle ?? "",
    jurisdictionId: person.jurisdictionId ?? "",
  };
}

function TextField({ id, label, value, onChange, disabled, ...input }) {
  return (
    <div className="password-field">
      <label htmlFor={id}>{label}</label>
      <input
        id={id}
        value={value}
        disabled={disabled}
        onChange={(event) => onChange(event.target.value)}
        {...input}
      />
    </div>
  );
}

function validateDetails(details) {
  if (
    !details.name.trim() ||
    !/^[\p{L}\p{M} .'-]+$/u.test(details.name.trim()) ||
    !/\p{L}/u.test(details.name)
  )
    return "Enter a valid full name.";
  if (
    !/^[a-z0-9._%+'-]+@[a-z0-9-]+(\.[a-z0-9-]+)+$/i.test(details.email.trim())
  )
    return "Enter a valid email address.";
  if (details.mobile && !/^[6-9][0-9]{9}$/.test(details.mobile))
    return "Mobile number must be 10 digits starting with 6, 7, 8 or 9.";
  return "";
}

// People: search, details and sign-in history, adding (one or from a CSV file)
// and account actions. New people get a temporary password shown once; their
// first sign-in needs a code sent to their own email, so it is safe to hand over.
export default function AdminPeople({ self, creating = false }) {
  const { run, pending, error, setError } = useAdminAction();
  const [query, setQuery] = useState("");
  const [page, setPage] = useState({ items: [], hasMore: false });
  const [selected, setSelected] = useState(null);
  const [edit, setEdit] = useState(null);
  const [draft, setDraft] = useState(() => ({
    ...EMPTY,
    organisation: organisationSelection(self.scopedAdministrator ? self : {}),
  }));
  const [paths, setPaths] = useState([]);
  const [bulkOrganisation, setBulkOrganisation] = useState(() =>
    organisationSelection(self.scopedAdministrator ? self : {}),
  );
  const [role, setRole] = useState("employee");
  const [issued, setIssued] = useState(null);
  const [report, setReport] = useState(null);
  const [file, setFile] = useState(null);
  const [reset, setReset] = useState(null);
  const [resetNotice, setResetNotice] = useState("");
  const [confirmation, setConfirmation] = useState(null);
  const dialog = useRef(null);

  useEffect(() => {
    let active = true;
    listOrganisation().then(
      (found) => active && setPaths(found),
      (failure) => active && setError(failure.message),
    );
    return () => {
      active = false;
    };
  }, [setError]);

  useEffect(() => {
    if (!confirmation) return;
    const popup = dialog.current;
    const previous = document.activeElement;
    if (typeof popup.showModal === "function") popup.showModal();
    else popup.setAttribute("open", "");
    popup.querySelector("button").focus();
    return () => {
      if (typeof popup.close === "function") popup.close();
      if (previous?.isConnected) previous.focus();
    };
  }, [confirmation]);

  useEffect(() => {
    if (creating) return;
    let active = true;
    listPeople("").then(
      (found) => active && setPage(found),
      (failure) => active && setError(failure.message),
    );
    return () => {
      active = false;
    };
  }, [creating, setError]);

  async function search(event) {
    event?.preventDefault();
    const found = await run(() => listPeople(query));
    if (found) setPage(found);
  }

  async function more() {
    const found = await run(() => listPeople(query, page.items.length));
    if (found)
      setPage((previous) => ({
        items: [...previous.items, ...found.items],
        hasMore: found.hasMore,
      }));
  }

  async function open(id) {
    const detail = await run(() => getPerson(id));
    if (!detail) return;
    setSelected(detail);
    setReset(null);
    setResetNotice("");
    const { name, email, mobile, cadre } = detail.person;
    setEdit({
      name,
      email: email ?? "",
      mobile: mobile ?? "",
      cadre: cadre ?? "",
      organisation: organisationSelection(detail.person),
    });
    setRole(
      detail.person.administrator
        ? detail.person.scopedAdministrator
          ? "scoped"
          : "global"
        : "employee",
    );
  }

  // Applies an account action and refreshes the details and list.
  async function act(prompt, work) {
    if (prompt && !window.confirm(prompt)) return;
    const person = await run(work);
    if (!person) return;
    await open(person.id);
    setPage((previous) => ({
      ...previous,
      items: previous.items.map((p) => (p.id === person.id ? person : p)),
    }));
    return person;
  }

  async function submitReset(event) {
    event.preventDefault();
    const validation = newPasswordError(reset.password);
    if (validation) {
      setError(validation);
      return;
    }
    const changed = await act(null, () =>
      resetPersonPassword(person.id, reset.password),
    );
    if (changed) {
      setReset(null);
      setResetNotice(`Password reset for ${changed.name}.`);
    }
  }

  async function add(event) {
    event.preventDefault();
    const { hasGpf, gpfNumber, username, organisation, role, ...details } =
      draft;
    const validation =
      validateDetails(details) ||
      (!organisation.jurisdictionId
        ? "Select a valid organisation combination."
        : "") ||
      (hasGpf
        ? !/^[a-z0-9._-]{3,32}$/i.test(gpfNumber.trim())
          ? "Enter a valid GPF number (3–32 characters)."
          : ""
        : !/^[a-z0-9._-]{3,64}$/i.test(username.trim())
          ? "Enter a valid username (3–64 characters)."
          : "");
    if (validation) {
      setError(validation);
      return;
    }
    const result = await run(() =>
      createPerson({
        ...details,
        gpfNumber: hasGpf ? gpfNumber : "",
        username: hasGpf ? "" : username,
        jurisdictionId: organisation.jurisdictionId,
        role: self.scopedAdministrator ? "employee" : role,
      }),
    );
    if (!result) return;
    setIssued(result);
    setDraft({
      ...EMPTY,
      organisation: organisationSelection(self.scopedAdministrator ? self : {}),
    });
  }

  async function upload(event) {
    event.preventDefault();
    if (!file || !bulkOrganisation.jurisdictionId) return;
    const result = await run(() =>
      bulkAddPeople(file, bulkOrganisation.jurisdictionId),
    );
    if (!result) return;
    setReport(result);
  }

  const person = selected?.person;
  const isSelf = person?.loginId === self.username;
  const set = (field) => (value) =>
    setDraft((previous) => ({ ...previous, [field]: value }));

  return (
    <>
      {error && (
        <p className="admin-error" role="alert">
          {error}
        </p>
      )}
      {issued && (
        <section className="profile-section admin-issued" role="status">
          <header>
            <h2>Temporary password for {issued.loginId}</h2>
            <p>
              Shown only once. Share it directly with the user. At first sign-in
              they choose their own password.
            </p>
          </header>
          <div className="password-form">
            <code className="admin-secret">{issued.temporaryPassword}</code>
            <div className="password-actions">
              <button type="button" onClick={() => setIssued(null)}>
                Done
              </button>
            </div>
          </div>
        </section>
      )}

      {!creating && (
        <>
          <section className="profile-section">
            <header>
              <h2>People</h2>
              <p>Search by name, GPF number or username, email or mobile.</p>
            </header>
            <div className="password-form">
              <form className="password-field" role="search" onSubmit={search}>
                <label htmlFor="admin-people-search">Search</label>
                <input
                  id="admin-people-search"
                  type="search"
                  maxLength={100}
                  value={query}
                  onChange={(event) => setQuery(event.target.value)}
                />
              </form>
              <ul className="admin-accounts">
                {page.items.map((p) => (
                  <li key={p.id}>
                    <button
                      type="button"
                      className="admin-row"
                      onClick={() => {
                        if (person?.id === p.id) {
                          setSelected(null);
                          setEdit(null);
                          setConfirmation(null);
                          setReset(null);
                        } else void open(p.id);
                      }}
                      aria-expanded={person?.id === p.id}
                      disabled={pending}
                      aria-label={`Open ${p.name} (${p.loginId})`}
                    >
                      <strong>{p.name}</strong>{" "}
                      <span className="admin-username">
                        {p.gpfNumber ? `GPF ${p.gpfNumber}` : `@${p.loginId}`}
                        {p.cadre ? ` · ${p.cadre}` : ""}
                      </span>
                      <span className="admin-badges">
                        {p.administrator && (
                          <span>
                            {p.scopedAdministrator
                              ? "Second-level administrator"
                              : "Global administrator"}
                          </span>
                        )}
                        {!p.enabled && <span>Disabled</span>}
                        {p.mustChangePassword && <span>Password not set</span>}
                      </span>
                    </button>
                    {person?.id === p.id && edit && (
                      <section
                        className="profile-section admin-inline-details"
                        aria-label="Person details"
                      >
                        <header>
                          <h2>{person.name}</h2>
                          <p>
                            {person.gpfNumber
                              ? `GPF ${person.gpfNumber}`
                              : `Username ${person.loginId}`}
                            {person.lastLoginAt
                              ? ` · last signed in ${new Date(person.lastLoginAt).toLocaleString()}`
                              : " · never signed in"}
                          </p>
                        </header>
                        <form
                          className="password-form"
                          noValidate
                          onSubmit={(event) => {
                            event.preventDefault();
                            const validation = validateDetails(edit);
                            if (validation) {
                              setError(validation);
                              return;
                            }
                            const { organisation, ...details } = edit;
                            void act(null, () =>
                              updatePerson(person.id, {
                                ...details,
                                jurisdictionId:
                                  organisation.jurisdictionId || null,
                              }),
                            );
                          }}
                        >
                          <TextField
                            id="admin-edit-username"
                            label="Username (login ID)"
                            value={person.loginId}
                            readOnly
                            onChange={() => {}}
                          />
                          <TextField
                            id="admin-edit-password"
                            label="Password status"
                            value={
                              person.mustChangePassword
                                ? "Temporary password — reset required"
                                : "Password set"
                            }
                            readOnly
                            onChange={() => {}}
                          />
                          {[
                            ["name", "Full name", 100],
                            ["email", "Email", 254],
                            ["mobile", "Mobile", 10],
                            ["cadre", "Cadre", 100],
                          ].map(([field, label, max]) => (
                            <TextField
                              key={field}
                              id={`admin-edit-${field}`}
                              label={label}
                              maxLength={max}
                              type={
                                field === "email"
                                  ? "email"
                                  : field === "mobile"
                                    ? "tel"
                                    : "text"
                              }
                              inputMode={
                                field === "mobile" ? "numeric" : undefined
                              }
                              value={edit[field]}
                              disabled={pending}
                              onChange={(value) =>
                                setEdit((previous) => ({
                                  ...previous,
                                  [field]:
                                    field === "mobile"
                                      ? value
                                          .replace(/[^0-9]/g, "")
                                          .slice(0, 10)
                                      : value,
                                }))
                              }
                            />
                          ))}
                          <OrganisationFields
                            paths={paths}
                            value={edit.organisation}
                            prefix="admin-edit-org"
                            disabled={pending || self.scopedAdministrator}
                            onChange={(organisation) =>
                              setEdit((previous) => ({
                                ...previous,
                                organisation,
                              }))
                            }
                          />
                          <div className="password-actions">
                            <button type="submit" disabled={pending}>
                              Save details
                            </button>
                          </div>
                        </form>
                        <div className="password-form">
                          <div className="password-actions">
                            {!isSelf && (
                              <button
                                type="button"
                                disabled={pending}
                                onClick={() =>
                                  setConfirmation({
                                    title: person.enabled
                                      ? "Disable account"
                                      : "Enable account",
                                    message: person.enabled
                                      ? `Are you sure you want to disable ${person.name}'s account? They will be signed out everywhere and cannot sign in.`
                                      : `Are you sure you want to enable ${person.name}'s account? They will be able to sign in again.`,
                                    work: () =>
                                      setPersonEnabled(
                                        person.id,
                                        !person.enabled,
                                      ),
                                  })
                                }
                              >
                                {person.enabled
                                  ? "Disable account"
                                  : "Enable account"}
                              </button>
                            )}
                            {!isSelf && (
                              <button
                                type="button"
                                disabled={pending}
                                onClick={() =>
                                  setConfirmation({
                                    title: "Sign out everywhere",
                                    message: `Are you sure you want to sign ${person.name} out everywhere? All active sessions will end.`,
                                    work: () => signOutPerson(person.id),
                                  })
                                }
                              >
                                Sign out everywhere
                              </button>
                            )}
                            {!isSelf && (
                              <button
                                type="button"
                                disabled={pending}
                                onClick={() => {
                                  setError("");
                                  setResetNotice("");
                                  setReset({ password: "", visible: false });
                                }}
                              >
                                Reset password
                              </button>
                            )}
                            {!self.scopedAdministrator && (
                              <div className="password-field admin-role-control">
                                <label htmlFor="admin-edit-role">
                                  Account role
                                </label>
                                <select
                                  id="admin-edit-role"
                                  value={role}
                                  disabled={pending}
                                  onChange={(event) =>
                                    setRole(event.target.value)
                                  }
                                >
                                  <option value="employee">Employee</option>
                                  <option value="scoped">
                                    Second-level administrator
                                  </option>
                                  <option value="global">
                                    Global administrator
                                  </option>
                                </select>
                                <button
                                  type="button"
                                  disabled={pending}
                                  onClick={() =>
                                    act(
                                      `Change ${person.name}'s account role? They will be signed out.`,
                                      () =>
                                        setPersonAdministrator(person.id, role),
                                    )
                                  }
                                >
                                  Save role
                                </button>
                              </div>
                            )}
                          </div>
                        </div>
                        {reset && (
                          <form
                            className="password-form"
                            onSubmit={submitReset}
                          >
                            <p>
                              This signs {person.name} out on all devices. Share
                              the temporary password directly so they can sign
                              in and choose their own.
                            </p>
                            <small>{passwordPolicy}</small>
                            <TextField
                              id="admin-reset-password"
                              label="New temporary password"
                              type={reset.visible ? "text" : "password"}
                              autoComplete="new-password"
                              minLength={8}
                              maxLength={72}
                              required
                              autoFocus
                              disabled={pending}
                              value={reset.password}
                              onChange={(password) =>
                                setReset({ ...reset, password })
                              }
                            />
                            <label className="password-visibility">
                              <input
                                type="checkbox"
                                checked={reset.visible}
                                disabled={pending}
                                onChange={(event) =>
                                  setReset({
                                    ...reset,
                                    visible: event.target.checked,
                                  })
                                }
                              />
                              Show temporary password
                            </label>
                            <div className="password-actions">
                              <button type="submit" disabled={pending}>
                                Save temporary password
                              </button>
                              <button
                                type="button"
                                disabled={pending}
                                onClick={() => setReset(null)}
                              >
                                Cancel
                              </button>
                            </div>
                          </form>
                        )}
                        {resetNotice && <p role="status">{resetNotice}</p>}
                        {confirmation && (
                          <dialog
                            ref={dialog}
                            className="admin-confirm-dialog"
                            aria-labelledby="admin-confirm-title"
                            aria-describedby="admin-confirm-description"
                            onCancel={(event) => {
                              event.preventDefault();
                              setConfirmation(null);
                            }}
                          >
                            <h2 id="admin-confirm-title">
                              {confirmation.title}
                            </h2>
                            <p id="admin-confirm-description">
                              {confirmation.message}
                            </p>
                            <div className="password-actions">
                              <button
                                type="button"
                                onClick={() => setConfirmation(null)}
                              >
                                Cancel
                              </button>
                              <button
                                type="button"
                                className="admin-confirm-button"
                                onClick={() => {
                                  const work = confirmation.work;
                                  setConfirmation(null);
                                  void act(null, work);
                                }}
                              >
                                Confirm
                              </button>
                            </div>
                          </dialog>
                        )}
                        <ol
                          className="admin-audit"
                          aria-label="Recent sign-ins"
                        >
                          {selected.signIns.map((event, index) => (
                            <li key={`${event.occurredAt}-${index}`}>
                              <time dateTime={event.occurredAt}>
                                {new Date(event.occurredAt).toLocaleString()}
                              </time>{" "}
                              {event.outcome.replaceAll("_", " ").toLowerCase()}
                              {event.clientAddress
                                ? ` from ${event.clientAddress}`
                                : ""}
                            </li>
                          ))}
                        </ol>
                      </section>
                    )}
                  </li>
                ))}
              </ul>
              {page.hasMore && (
                <div className="password-actions">
                  <button type="button" disabled={pending} onClick={more}>
                    Show more
                  </button>
                </div>
              )}
            </div>
          </section>
        </>
      )}
      {creating && (
        <>
          <section className="profile-section">
            <header>
              <h2>Create user</h2>
              <p>Their GPF number is their login ID; others get a username.</p>
            </header>
            <form className="password-form" noValidate onSubmit={add}>
              <fieldset className="admin-choice">
                <legend>Login ID</legend>
                <label>
                  <input
                    type="radio"
                    name="admin-login-type"
                    checked={draft.hasGpf}
                    onChange={() => set("hasGpf")(true)}
                  />{" "}
                  GPF number
                </label>
                <label>
                  <input
                    type="radio"
                    name="admin-login-type"
                    checked={!draft.hasGpf}
                    onChange={() => set("hasGpf")(false)}
                  />{" "}
                  No GPF number: assign a username
                </label>
              </fieldset>
              {draft.hasGpf ? (
                <TextField
                  id="admin-new-gpfNumber"
                  label="GPF number"
                  maxLength={32}
                  autoComplete="off"
                  value={draft.gpfNumber}
                  disabled={pending}
                  onChange={set("gpfNumber")}
                />
              ) : (
                <TextField
                  id="admin-new-username"
                  label="Username"
                  maxLength={64}
                  autoComplete="off"
                  value={draft.username}
                  disabled={pending}
                  onChange={set("username")}
                />
              )}
              {[
                ["name", "Full name", 100],
                ["email", "Email", 254],
                ["mobile", "Mobile (optional)", 10],
                ["cadre", "Cadre (optional)", 100],
              ].map(([field, label, max]) => (
                <TextField
                  key={field}
                  id={`admin-new-${field}`}
                  label={label}
                  maxLength={max}
                  type={
                    field === "email"
                      ? "email"
                      : field === "mobile"
                        ? "tel"
                        : "text"
                  }
                  inputMode={field === "mobile" ? "numeric" : undefined}
                  autoComplete="off"
                  value={draft[field]}
                  disabled={pending}
                  onChange={(value) =>
                    set(field)(
                      field === "mobile"
                        ? value.replace(/[^0-9]/g, "").slice(0, 10)
                        : value,
                    )
                  }
                />
              ))}
              <OrganisationFields
                paths={paths}
                value={draft.organisation}
                prefix="admin-new-org"
                disabled={pending || self.scopedAdministrator}
                onChange={set("organisation")}
              />
              {!self.scopedAdministrator && (
                <div className="password-field">
                  <label htmlFor="admin-new-role">Account role</label>
                  <select
                    id="admin-new-role"
                    value={draft.role}
                    disabled={pending}
                    onChange={(event) => set("role")(event.target.value)}
                  >
                    <option value="employee">Employee</option>
                    <option value="scoped">Second-level administrator</option>
                    <option value="global">Global administrator</option>
                  </select>
                </div>
              )}
              <div className="password-actions">
                <button type="submit" disabled={pending}>
                  Add person
                </button>
              </div>
            </form>
          </section>
          <section className="profile-section">
            <header>
              <h2>Add many people</h2>
              <p>
                A CSV file (Excel: Save as CSV UTF-8) with the columns
                gpf_number, username, name, email, mobile, cadre. No passwords:
                people set theirs with &quot;Forgot password&quot;. Up to 1000
                rows.
              </p>
            </header>
            <form className="password-form" onSubmit={upload}>
              <OrganisationFields
                paths={paths}
                value={bulkOrganisation}
                prefix="admin-bulk-org"
                disabled={pending || self.scopedAdministrator}
                onChange={setBulkOrganisation}
              />
              <div className="password-field">
                <label htmlFor="admin-bulk-file">CSV file</label>
                <input
                  id="admin-bulk-file"
                  type="file"
                  accept=".csv,text/csv"
                  disabled={pending}
                  onChange={(event) => setFile(event.target.files?.[0] ?? null)}
                />
              </div>
              <div className="password-actions">
                <button
                  type="submit"
                  disabled={
                    pending || !file || !bulkOrganisation.jurisdictionId
                  }
                >
                  Add from file
                </button>
              </div>
              {report && (
                <div role="status">
                  <p>
                    Added {report.imported}. Skipped {report.skipped.length}.
                  </p>
                  <ul className="admin-audit">
                    {report.skipped.map((problem) => (
                      <li key={problem.line}>
                        Line {problem.line}: {problem.reason}
                      </li>
                    ))}
                  </ul>
                </div>
              )}
            </form>
          </section>
        </>
      )}
    </>
  );
}
