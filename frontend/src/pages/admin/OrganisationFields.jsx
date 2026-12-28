const fields = ["wing", "level", "division", "zone", "circle"];

export default function OrganisationFields({
  paths,
  value,
  onChange,
  prefix,
  disabled,
}) {
  return (
    <div className="admin-organisation-fields">
      {fields.map((name, index) => {
        const preceding = fields.slice(0, index);
        const matching = paths.filter((path) =>
          preceding.every((field) => (path[field] ?? "") === value[field]),
        );
        const options = [
          ...new Set(matching.map((path) => path[name]).filter(Boolean)),
        ];
        const label = name[0].toUpperCase() + name.slice(1);
        function select(event) {
          const next = {
            ...value,
            [name]: event.target.value,
            jurisdictionId: "",
          };
          fields.slice(index + 1).forEach((field) => {
            next[field] = "";
          });
          const complete = paths.find((path) =>
            fields.every((field) => (path[field] ?? "") === next[field]),
          );
          next.jurisdictionId = complete?.id ?? "";
          onChange(next);
        }
        return (
          <div className="password-field" key={name}>
            <label htmlFor={prefix + "-" + name}>{label}</label>
            <select
              id={prefix + "-" + name}
              value={value[name]}
              disabled={
                disabled ||
                !options.length ||
                preceding.some((field) => !value[field])
              }
              onChange={select}
            >
              <option value="">
                {options.length ? "Select " + name : "Not applicable"}
              </option>
              {options.map((option) => (
                <option key={option} value={option}>
                  {option}
                </option>
              ))}
            </select>
          </div>
        );
      })}
      {!paths.length && (
        <p>No organisation data is available in the jurisdictions table.</p>
      )}
    </div>
  );
}
