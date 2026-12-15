import { randomInt } from "node:crypto";

const alphabet = "23456789ABCDEFGHJKLMNPQRSTUVWXYZ";

export function newStudentId() {
  const code = Array.from({ length: 8 }, () => alphabet[randomInt(alphabet.length)]).join("");
  return "CA-" + code.slice(0, 4) + "-" + code.slice(4);
}

export function indexStudentIds(collection) {
  return collection.createIndex({ studentId: 1 }, { unique: true, sparse: true });
}

// The pipeline preserves the first assigned ID even when requests overlap.
export async function ensureStudentId(collection, uid) {
  const options = { projection: { studentId: 1 } };
  const existing = await collection.findOne({ _id: uid }, options);
  if (existing?.studentId) return existing.studentId;
  for (let attempt = 0; attempt < 8; attempt++) {
    try {
      const record = await collection.findOneAndUpdate({ _id: uid }, [
        { $set: { studentId: { $ifNull: ["$studentId", newStudentId()] } } }
      ], { ...options, upsert: true, returnDocument: "after", writeConcern: { w: "majority" } });
      return record.studentId;
    } catch (error) {
      if (error.code !== 11000 || attempt === 7) throw error;
    }
  }
}
