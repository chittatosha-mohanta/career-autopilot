import React, { useEffect, useState } from "react";
import { entryTypes, entriesOf, PortfolioEditor, PortfolioSummary } from "./PortfolioEntries";
import { EducationEditor, EducationSummary, educationOf } from "./Education";
import { mergeEducation } from "./resumeEducation";
import { parseResume, readResume } from "./resume";
import { apiClient } from "../../core/apiClient";

const portfolioTitle = "Skills, experience & projects";
const sections = [
  ["Personal details", [["name", "Full name", 120], ["headline", "Career headline", 160], ["location", "Location", 160], ["phone", "Phone number", 40]]],
  ["Education", [["institution", "School or university", 200], ["degree", "Degree or program", 200], ["graduation", "Graduation year", 4]]],
  [portfolioTitle, [["skills", "Skills", 1500], ["about", "About you", 3000]]]
];
const steps = ["Resume", "Photo", ...sections.map(([title]) => title)];
const empty = Object.fromEntries(sections.flatMap(([, fields]) => fields.map(([key]) => [key, ""])));

const useFirebase = import.meta.env.PROD || Object.keys(import.meta.env).some(
  key => key.startsWith("VITE_FIREBASE_") && import.meta.env[key]
);

async function request(path, method = "GET", body, current) {
  if (useFirebase) {
    const { firebaseRequest } = await import("./firebaseProfile");
    return firebaseRequest(path, method, body, current);
  }
  const res = await apiClient("/api/profile/" + path, {
    method, headers: { "Content-Type": "application/json" }, body: JSON.stringify(body)
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    const detail = typeof data.detail === "string" ? data.detail : data.detail?.[0]?.msg;
    const error = new Error(detail || "The profile service is unavailable. Please try again.");
    error.status = res.status;
    throw error;
  }
  return data;
}

function Entry({ onSubmit, busy }) {
  const [join, setJoin] = useState(true);
  return <div className="entry">
    <aside className="cover"><div className="folio"><span className="spine"></span><small>Career Autopilot</small><p>Student<br/><i>portfolio</i></p><div className="folio-lines" aria-hidden="true"></div></div></aside>
    <section className="entry-form"><h1>{join ? "Create your account" : "Welcome back"}</h1>
      <p>{join ? "Build your student profile with your education, skills and work." : "Sign in to view and update your student profile."}</p>
      <form onSubmit={e => { e.preventDefault(); const form = e.currentTarget.elements; onSubmit(join ? "signup" : "login", { email: form.email.value, password: form.password.value }); }}>
        <label>Email address<input type="email" name="email" autoComplete="email" required maxLength={254}/></label>
        <label>Password<input type="password" name="password" autoComplete={join ? "new-password" : "current-password"} required minLength={8} maxLength={128}/></label>
        {join && <small>Use at least 8 characters.</small>}
        <button disabled={busy}>{join ? "Create account" : "Sign in"} →</button>
      </form>
      {useFirebase && <button type="button" className="google-auth" disabled={busy} onClick={() => onSubmit("google")}>
        {join ? "Sign up with Google" : "Sign in with Google"}
      </button>}
      <p>{join ? "Already registered?" : "New here?"} <button className="link" disabled={busy} onClick={() => {setJoin(!join); onSubmit(null);}}>{join ? "Sign in" : "Create an account"}</button></p>
    </section></div>;
}

function Editor({ user, onSave, busy, cancel, report }) {
  const [step, setStep] = useState(0);
  const lastStep = step === steps.length - 1;
  const [draft, setDraft] = useState({ ...empty, photo: "", ...user.profile });
  const [reading, setReading] = useState(false);
  const [resumeStatus, setResumeStatus] = useState("");
  async function importResume(file) {
    if (!file) return;
    setReading(true);
    setResumeStatus("Reading resume…");
    try {
      const values = parseResume(await readResume(file));
      const additions = {};
      const labels = [];
      for (const [, fields] of sections) {
        for (const [key, label, max] of fields) {
          if (draft.education?.length && ["institution", "degree", "graduation"].includes(key)) continue;
          if (!draft[key]?.trim() && values[key]?.trim()) {
            additions[key] = values[key].trim().slice(0, max);
            labels.push(label);
          }
        }
      }
      for (const [label, { key }] of Object.entries(entryTypes)) {
        if (!entriesOf(draft[key]).length && values[key]) {
          additions[key] = [{ description: values[key].slice(0, 4000) }];
          labels.push(label);
        }
      }
      const existing = educationOf(draft);
      const education = mergeEducation(existing, values.education);
      if (values.education.length && JSON.stringify(education) !== JSON.stringify(existing)) {
        const first = education[0];
        Object.assign(additions, { education, institution: first.institution, degree: first.degree, graduation: first.graduation });
        labels.push("Education (" + education.length + " qualifications)");
      }
      setDraft(prev => ({ ...prev, ...additions }));
      setResumeStatus(labels.length ? "Filled: " + labels.join(", ") + ". Review before saving." :
        "No new fields found. Try a text-based resume or enter your details below.");
    } catch (error) {
      setResumeStatus(error.name === "PasswordException" ? "Choose an unlocked PDF." :
        error.name === "Error" ? error.message : "Could not read this resume. Try another PDF or text file.");
    } finally {
      setReading(false);
    }
  }
  function update(key, value) { setDraft(prev => ({ ...prev, [key]: value })); }
  function photo(file) {
    if (!file) return;
    if (!["image/jpeg", "image/png"].includes(file.type) || file.size > 2 * 1024 ** 2) {
      report("Choose a JPG or PNG photo up to 2 MB."); return;
    }
    setReading(true);
    const reader = new window.FileReader();
    reader.onload = () => {update("photo", reader.result); report("");};
    reader.onerror = () => report("This photo could not be read.");
    reader.onloadend = () => setReading(false);
    reader.readAsDataURL(file);
  }
  function navigate(next) {
    report("");
    setStep(next);
    window.scrollTo(0, 0);
  }
  function advance(event) {
    event.preventDefault();
    if (busy || reading) return;
    if (lastStep) {
      const profile = { ...draft, education: educationOf(draft) };
      for (const { key } of Object.values(entryTypes)) {
        profile[key] = entriesOf(draft[key]).filter(row => Object.values(row).some(v => v?.trim()));
      }
      onSave(profile);
    }
    else navigate(step + 1);
  }
  return <form className="sheet" onSubmit={advance}>
    <h1>{user.profile ? "Edit profile" : "Build your profile"}</h1><p>{user.email}</p>{user.studentId && <p>Student ID <strong>{user.studentId}</strong></p>}
    <ol className="profile-steps" aria-label="Profile progress">
      {steps.map((label, index) => <li key={label} aria-current={index === step ? "step" : undefined}
        className={index <= step ? "reached" : ""}>{label}</li>)}
    </ol>
    <p className="step-status" aria-live="polite">Step {step + 1} of {steps.length} · {steps[step]}</p>
    {step === 0 && <fieldset disabled={busy || reading}><legend>Auto fill with resume</legend>
      <label>Choose your resume <small>Text-based PDF or TXT · up to 5 MB. Fills empty fields on this device.</small>
        <input type="file" accept=".pdf,.txt" onChange={e => { const file = e.target.files[0]; e.target.value = ""; importResume(file); }}/>
      </label>
      <p role="status">{resumeStatus}</p>
    </fieldset>}
    {step === 1 && <fieldset disabled={busy || reading}><legend>Profile photo</legend>
      {draft.photo && <img className="avatar" src={draft.photo} alt="Profile preview"/>}
      <label>Upload a photo <small>JPG or PNG · up to 2 MB</small><input type="file" accept="image/jpeg,image/png" onChange={e => photo(e.target.files[0])}/></label>
      {draft.photo && <button type="button" className="link" onClick={() => update("photo", "")}>Remove photo</button>}
    </fieldset>}
    {sections.map(([title, fields], index) => step === index + 2 && <fieldset key={title} disabled={busy || reading}><legend>{title}</legend>{title === "Education" ?
      <EducationEditor rows={educationOf(draft)} change={education => {
        const first = education[0] || {};
        setDraft(prev => ({ ...prev, education, institution: first.institution || "", degree: first.degree || "", graduation: first.graduation || "" }));
      }}/> : <div className="fields">{fields.map(([key, label, max]) => <label key={key}>{label}{key === "name" ? " (required)" : ""}{max > 1000 ?
      <textarea rows={3} maxLength={max} value={draft[key]} onChange={e => update(key, e.target.value)}/> :
      <input required={key === "name"} type={key === "phone" ? "tel" : "text"} pattern={key === "graduation" ? "[0-9]{4}" : key === "name" ? ".*\\S.*" : undefined} maxLength={max} value={draft[key]} onChange={e => update(key, e.target.value)}/>}</label>)}</div>}
      {title === portfolioTitle && Object.entries(entryTypes).map(([label, type]) =>
        <fieldset key={type.key}><legend>{label}</legend>
          <PortfolioEditor type={type} value={draft[type.key]} change={rows => update(type.key, rows)}/>
        </fieldset>)}
    </fieldset>)}
    <div className="actions">
      {step > 0 && <button type="button" className="link" disabled={busy || reading} onClick={() => navigate(step - 1)}>Back</button>}
      <button type="submit" disabled={busy || reading}>{lastStep ? (busy ? "Saving…" : "Save profile") : "Next →"}</button>{user.profile && <button type="button" className="link" disabled={busy} onClick={cancel}>Cancel</button>}</div>
  </form>;
}

function ProfileView({ user, edit }) {
  const p = user.profile;
  return <article className="sheet"><div className="identity">{p.photo && <img className="avatar" src={p.photo} alt={p.name}/>}<div><h1>{p.name}</h1>{user.studentId && <p>Student ID <strong>{user.studentId}</strong></p>}<p>{p.headline}</p></div></div>
    <button onClick={edit}>Edit profile</button>
    {sections.map(([title, fields], i) => title === "Education" ? <EducationSummary key={title} rows={educationOf(p)}/> : <section className="details" key={title}><h2>{title}</h2><dl>{i === 0 && <><dt>Email address</dt><dd>{user.email}</dd></>}
      {fields.filter(([key]) => !["name", "headline"].includes(key) && p[key]).map(([key, label]) => <React.Fragment key={key}><dt>{label}</dt><dd>{p[key]}</dd></React.Fragment>)}</dl>
      {title === portfolioTitle && Object.entries(entryTypes).map(([label, type]) =>
        <PortfolioSummary key={type.key} title={label} value={p[type.key]}/>)}</section>)}</article>;
}

export default function StudentWorkspace() {
  const [user, setUser] = useState(null), [editing, setEditing] = useState(false);
  const [busy, setBusy] = useState(false), [loading, setLoading] = useState(true), [error, report] = useState("");
  useEffect(() => {
    request("me").then(setUser).catch(e => { if (e.status !== 401) report(e.message); }).finally(() => setLoading(false));
  }, []);
  async function act(path, data) {
    report("");
    if (!path) return;
    setBusy(true);
    try {
      const result = await request(path, path === "me" ? "PUT" : "POST", data, user);
      setUser(path === "logout" ? null : result); setEditing(false);
      window.scrollTo(0, 0);
    } catch (e) { report(e.message); if (e.status === 401 && user) setUser(null); }
    finally { setBusy(false); }
  }
  return <><header><a className="brand" href="/"><b aria-hidden="true">↗</b> Career Autopilot</a>{user && <button disabled={busy} className="link" onClick={() => act("logout")}>Sign out</button>}</header>
    <main>{error && <p role="alert">{error}</p>}{loading ? <p>Opening profile…</p> : !user ? <Entry onSubmit={act} busy={busy}/> :
      editing || !user.profile ? <Editor user={user} onSave={d => act("me", d)} busy={busy} report={report} cancel={() => setEditing(false)}/> :
      <ProfileView user={user} edit={() => setEditing(true)}/>}</main></>;
}
