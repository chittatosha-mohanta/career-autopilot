import { chmod, mkdir, rename, rm } from "node:fs/promises";
import { randomUUID } from "node:crypto";
import { fileURLToPath } from "node:url";
import { setTimeout as pause } from "node:timers/promises";
import { applicationDefault, initializeApp } from "firebase-admin/app";
import { getFirestore } from "firebase-admin/firestore";
import { MongoClient } from "mongodb";
import { getAuth } from "firebase-admin/auth";
import { ensureStudentId, indexStudentIds } from "../../frontend/server/student-id.mjs";
import { createWorkbook } from "./workbook.mjs";

process.umask(0o077);
const folder = fileURLToPath(new URL("../../exports/", import.meta.url));
const target = folder + "students.xlsx";
const app = initializeApp({ projectId: "autoapply-b7e96", credential: applicationDefault() });
const db = getFirestore(app);
const auth = getAuth(app);
if (!process.env.MONGODB_URI) throw new Error("Set MONGODB_URI for the student exporter.");
const mongo = new MongoClient(process.env.MONGODB_URI);
const collection = mongo.db(process.env.MONGODB_DB || "career_autopilot").collection("studentProfiles");

async function refresh() {
  const profiles = await db.collection("studentProfiles").get();
  const students = new Map(profiles.docs.map(doc => [doc.id, { uid: doc.id, profile: doc.data() }]));
  // Overlay Atlas saves on older profiles that have only been saved in Firestore.
  for await (const document of collection.find()) {
    students.set(document._id, { uid: document._id, email: document.email, studentId: document.studentId, profile: document.profile ?? students.get(document._id)?.profile ?? {} });
  }
  let token;
  do {
    const page = await auth.listUsers(1000, token);
    for (const account of page.users) {
      const student = students.get(account.uid) ?? { uid: account.uid, profile: {} };
      student.email = account.email;
      students.set(account.uid, student);
    }
    token = page.pageToken;
  } while (token);
  if (process.argv.includes("--assign-ids")) {
    await indexStudentIds(collection);
    for (const student of students.values()) {
      if (!student.studentId) student.studentId = await ensureStudentId(collection, student.uid);
    }
  }
  const missing = [...students.values()].filter(student => !student.studentId).length;
  if (missing) throw new Error(missing + " students need IDs. Run npm start -- --assign-ids with Atlas write access once.");
  const workbook = createWorkbook(students.values());
  await mkdir(folder, { recursive: true, mode: 0o700 });
  const temporary = folder + randomUUID() + ".xlsx";
  try {
    await workbook.xlsx.writeFile(temporary);
    await chmod(temporary, 0o600);
    await rename(temporary, target);
  } finally {
    await rm(temporary, { force: true });
  }
  console.log(`Saved ${students.size} students to ${target}`);
}

const watch = process.argv.includes("--watch");
do {
  try { await refresh(); }
  catch (error) {
    console.error("Excel refresh failed:", error.message);
    if (!watch) { process.exitCode = 1; break; }
  }
  if (watch) await pause(60000);
} while (watch);

await mongo.close();
