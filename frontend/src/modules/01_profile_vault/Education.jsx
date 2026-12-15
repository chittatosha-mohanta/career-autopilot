import React from "react";

const levels = ["10th", "12th", "Graduation", "Post graduation", "PhD", "Custom"];
const blank = { level: "Graduation", qualification: "", institution: "", degree: "", graduation: "" };

export function educationOf(profile) {
  if (Array.isArray(profile.education)) return profile.education;
  const { institution = "", degree = "", graduation = "" } = profile;
  return institution || degree || graduation ? [{ ...blank, level: "Custom", qualification: "Education", institution, degree, graduation }] : [];
}

export function EducationEditor({ rows, change }) {
  function edit(index, key, value) {
    change(rows.map((row, i) => i === index ? { ...row, [key]: value } : row));
  }
  return <>{rows.map((row, index) => <fieldset key={index}><legend>Qualification {index + 1}</legend>
    <div className="fields"><label>Education level<select value={row.level} onChange={e => edit(index, "level", e.target.value)}>
      {levels.map(level => <option key={level}>{level}</option>)}</select></label>
      {row.level === "Custom" && <label>Qualification name<input required maxLength={120} value={row.qualification} onChange={e => edit(index, "qualification", e.target.value)}/></label>}
      <label>School, college or university<input maxLength={200} value={row.institution} onChange={e => edit(index, "institution", e.target.value)}/></label>
      <label>Degree, stream or subject<input maxLength={200} value={row.degree} onChange={e => edit(index, "degree", e.target.value)}/></label>
      <label>Completion year<input inputMode="numeric" pattern="[0-9]{4}" maxLength={4} value={row.graduation} onChange={e => edit(index, "graduation", e.target.value)}/></label>
      <label>Additional details<textarea maxLength={2000} value={row.details || ""} onChange={e => edit(index, "details", e.target.value)}/></label>
    </div><button type="button" className="link" onClick={() => change(rows.filter((_, i) => i !== index))}>Remove qualification {index + 1}</button>
  </fieldset>)}
    <div className="education-add"><button type="button" onClick={() => change([...rows, { ...blank }])}>Add qualification</button></div></>;
}

export function EducationSummary({ rows }) {
  return <section className="details"><h2>Education</h2>
    {rows.length ? rows.map((row, i) => <div key={i}><h3>{row.level === "Custom" ? row.qualification : row.level}</h3>
      <p>{[row.institution, row.degree, row.graduation].filter(Boolean).join(" · ")}</p>{row.details && <p className="education-notes">{row.details}</p>}</div>) : <p>No details added yet.</p>}
  </section>;
}
