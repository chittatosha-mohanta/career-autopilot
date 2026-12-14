import React from "react";

import StudentWorkspace from "./modules/01_profile_vault/StudentWorkspace";

const modules = Object.entries(import.meta.glob("./modules/*/index.js", { eager: true, import: "default" }))
  .map(([file, label]) => ({ path: "/" + file.split("/")[2], label }));

export default function App() {
  if (["/", "/01_profile_vault"].includes(window.location.pathname)) return <StudentWorkspace />;
  const current = modules.find(({ path }) => path === window.location.pathname);
  return <main className="mx-auto max-w-3xl space-y-6 p-8">
    <h1 className="text-3xl font-semibold">Career Autopilot</h1>
    <nav aria-label="Modules"><ul>{modules.map(({ path, label }) =>
      <li key={path}><a className="underline" href={path}>{label}</a></li>
    )}</ul></nav>
    {current && <h2>{current.label}</h2>}
  </main>;
}
