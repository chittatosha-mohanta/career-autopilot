import React from "react";

export const entryTypes = {
  Experience: {
    key: "experience", singular: "experience",
    fields: [["title", "Job or internship title"], ["organization", "Company or organization"],
      ["start", "Start month", "month"], ["end", "End month (leave blank if ongoing)", "month"],
      ["description", "Responsibilities and achievements", "textarea"]]
  },
  Projects: {
    key: "projects", singular: "project",
    fields: [["title", "Project name"], ["role", "Your role"], ["tools", "Tools or technologies"],
      ["link", "Project URL", "url"], ["description", "Description and outcomes", "textarea"]]
  }
};

export function entriesOf(value) {
  if (Array.isArray(value)) return value;
  return value?.trim() ? [{ description: value }] : [];
}

export function PortfolioEditor({ type, value, change }) {
  const rows = entriesOf(value);
  function update(index, key, text) {
    change(rows.map((row, i) => i === index ? { ...row, [key]: text } : row));
  }
  return <>{rows.map((row, index) => <fieldset key={index}>
    <legend>{type.singular === "project" ? "Project" : "Experience"} {index + 1}</legend>
    <div className="fields">{type.fields.map(([key, label, input]) => <label key={key}>{label}
      {input === "textarea" ? <textarea rows={4} maxLength={4000} value={row[key] || ""} onChange={e => update(index, key, e.target.value)}/> :
        <input type={input || "text"} maxLength={input === "url" ? 2048 : 200}
          min={key === "end" ? row.start : undefined} value={row[key] || ""} onChange={e => update(index, key, e.target.value)}/>}
    </label>)}</div>
    <button type="button" className="link" onClick={() => change(rows.filter((_, i) => i !== index))}>Remove {type.singular} {index + 1}</button>
  </fieldset>)}
    <div className="education-add"><button type="button" onClick={() => change([...rows, {}])}>Add {type.singular}</button></div>
  </>;
}

export function PortfolioSummary({ title, value }) {
  const rows = entriesOf(value).filter(row => Object.values(row).some(Boolean));
  return <section className="details"><h2>{title}</h2>{rows.length ? rows.map((row, i) =>
    <div key={i}><h3>{row.title || (title === "Projects" ? "Project" : "Experience") + " " + (i + 1)}</h3>
      <dl>{entryTypes[title].fields.filter(([key]) => key !== "title" && row[key]).map(([key,label]) =>
        <React.Fragment key={key}><dt>{label.split(" (")[0]}</dt><dd>{row[key]}</dd></React.Fragment>)}</dl>
    </div>) : <p>No details added yet.</p>}</section>;
}
