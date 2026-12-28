import { useEffect, useState } from "react";
import { addOrganisation, listOrganisation } from "../../services/adminService";
import useAdminAction from "./useAdminAction";

const empty = { wing: "", level: "", division: "", zone: "", circle: "" };

export default function AdminOrganisation() {
  const { run, pending, error, setError } = useAdminAction();
  const [paths, setPaths] = useState([]);
  const [draft, setDraft] = useState(empty);
  useEffect(() => {
    let active = true;
    listOrganisation().then(
      (result) => active && setPaths(result),
      (failure) => active && setError(failure.message),
    );
    return () => {
      active = false;
    };
  }, [setError]);
  async function add(event) {
    event.preventDefault();
    const result = await run(() => addOrganisation(draft));
    if (result) {
      setPaths(result);
      setDraft((previous) => ({ ...previous, circle: "" }));
    }
  }
  return (
    <section className="profile-section">
      <header>
        <h2>Organisation master</h2>
        <p>
          Add valid wing, level, division, zone and circle combinations. These
          populate the employee registration fields.
        </p>
      </header>
      {error && (
        <p role="alert" className="admin-error">
          {error}
        </p>
      )}
      <form className="password-form" onSubmit={add}>
        {Object.keys(empty).map((field) => (
          <div key={field} className="password-field">
            <label htmlFor={`master-${field}`}>
              {field[0].toUpperCase() + field.slice(1)}
            </label>
            <input
              id={`master-${field}`}
              list={`master-options-${field}`}
              required={field === "wing" || field === "level"}
              maxLength={field === "wing" || field === "level" ? 100 : 150}
              value={draft[field]}
              onChange={(event) =>
                setDraft((previous) => ({
                  ...previous,
                  [field]: event.target.value,
                }))
              }
              disabled={pending}
            />
            <datalist id={`master-options-${field}`}>
              {[...new Set(paths.map((p) => p[field]))]
                .filter(Boolean)
                .map((name) => (
                  <option key={name} value={name} />
                ))}
            </datalist>
          </div>
        ))}
        <div className="password-actions">
          <button type="submit" disabled={pending}>
            Add organisation
          </button>
        </div>
      </form>
      <div className="admin-organisation-table">
        <table>
          <thead>
            <tr>
              <th>Wing</th>
              <th>Level</th>
              <th>Division</th>
              <th>Zone</th>
              <th>Circle</th>
            </tr>
          </thead>
          <tbody>
            {paths.map((path) => (
              <tr key={path.id}>
                <td>{path.wing}</td>
                <td>{path.level}</td>
                <td>{path.division}</td>
                <td>{path.zone}</td>
                <td>{path.circle}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  );
}
