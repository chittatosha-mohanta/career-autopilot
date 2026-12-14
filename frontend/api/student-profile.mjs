import { createRemoteJWKSet, jwtVerify } from "jose";
import { ensureStudentId, indexStudentIds } from "../server/student-id.mjs";
import { MongoClient } from "mongodb";

const keys = createRemoteJWKSet(new URL("https://www.googleapis.com/service_accounts/v1/jwk/securetoken@system.gserviceaccount.com"));
let client;
let indexReady;
const fields = { name:120, headline:160, location:160, phone:40, institution:200, degree:200, graduation:4, skills:1500, about:3000, photo:240000 };
const records = {
  education: { level:120, qualification:120, institution:200, degree:200, graduation:4, details:2000 },
  experience: { title:200, organization:200, start:7, end:7, description:4000 },
  projects: { title:200, role:200, tools:200, link:2048, description:4000 }
};

function textFields(value, limits) {
  return value && typeof value === "object" && !Array.isArray(value) &&
    Object.entries(value).every(([key, text]) => Object.hasOwn(limits, key) && typeof text === "string" && text.length <= limits[key]);
}

export function validProfile(profile) {
  if (!profile || typeof profile.name !== "string" || !profile.name.trim()) return false;
  for (const [key, value] of Object.entries(profile)) {
    if (Object.hasOwn(records, key)) {
      if (key !== "education" && typeof value === "string" && value.length <= 4000) continue;
      if (!Array.isArray(value) || !value.every(row => textFields(row, records[key]))) return false;
    } else if (!textFields({ [key]: value }, fields)) return false;
  }
  return !profile.photo || /^data:image\/jpeg;base64,[A-Za-z0-9+/]+=*$/.test(profile.photo);
}

async function body(req) {
  if (req.body !== undefined) return typeof req.body === "string" ? JSON.parse(req.body) : req.body;
  const chunks = [];
  let size = 0;
  for await (const chunk of req) {
    size += chunk.length;
    if (size > 4_000_000) throw new Error("Oversized profile");
    chunks.push(chunk);
  }
  return JSON.parse(Buffer.concat(chunks).toString());
}

export default async function handler(req, res) {
  res.setHeader("Cache-Control", "no-store");
  res.setHeader("Content-Type", "application/json");
  function send(status, data) { res.statusCode = status; res.end(JSON.stringify(data)); }
  if (!["GET", "PUT"].includes(req.method)) return send(405, { detail: "Use GET or PUT." });
  const project = process.env.VITE_FIREBASE_PROJECT_ID;
  if (!project) return send(503, { detail: "Configure the Firebase project on the server." });
  const token = req.headers.authorization?.match(/^Bearer (\S+)$/)?.[1];
  if (!token) return send(401, { detail: "Please sign in." });
  let claims;
  try {
    ({ payload: claims } = await jwtVerify(token, keys, {
      algorithms: ["RS256"], issuer: "https://securetoken.google.com/" + project, audience: project,
      requiredClaims: ["exp", "iat", "sub", "auth_time"]
    }));
    if (!claims.sub || claims.sub.length > 128) throw new Error("Invalid subject");
  } catch {
    return send(401, { detail: "The sign-in token could not be verified. Please sign in again." });
  }
  if (!process.env.MONGODB_URI) {
    if (req.method === "GET") return send(200, { uid: claims.sub, email: claims.email || "", profile: null });
    return send(503, { detail: "The administrator must configure MongoDB Atlas before profiles can be saved." });
  }
  const uid = claims.sub;
  const email = claims.email || "";
  let profile;
  if (req.method === "PUT") {
    try { profile = await body(req); } catch { return send(400, { detail: "Invalid profile data." }); }
    if (!validProfile(profile)) return send(422, { detail: "Check your profile fields and photo, then try again." });
  }
  try {
    client ??= new MongoClient(process.env.MONGODB_URI, { serverSelectionTimeoutMS: 6000, maxPoolSize: 5 });
    const collection = client.db(process.env.MONGODB_DB || "career_autopilot").collection("studentProfiles");
    indexReady ??= indexStudentIds(collection).catch(error => { indexReady = undefined; throw error; });
    await indexReady;
    const studentId = await ensureStudentId(collection, uid);
    if (req.method === "PUT") {
      await collection.updateOne({ _id: uid }, { $set: { email, profile, updatedAt: new Date() } }, { upsert: true, writeConcern: { w: "majority" } });
    } else {
      const record = await collection.findOne({ _id: uid }, { projection: { profile: 1 } });
      profile = record?.profile ?? null;
    }
    send(200, { uid, email, studentId, profile });
  } catch {
    send(503, { detail: "MongoDB Atlas is unavailable. Check the database connection and network access." });
  }
}
