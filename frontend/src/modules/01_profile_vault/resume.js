import { extractEducation } from "./resumeEducation.js";

const headings = {
  skills: /^(?:technical |key )?skills$/i,
  about: /^(?:about me|summary|professional summary|objective|career objective)$/i,
  projects: /^(?:academic |personal |selected )?projects?$/i,
  experience: /^(?:(?:work|professional|relevant) experience|experience|internships?)$/i,
  education: /^(?:education(?:al background|al qualifications?| history)?|academics|academic (?:background|qualifications?))$/i,
  other: /^(?:certifications?|awards|languages|interests|references|activities|achievements)$/i
};

export function parseResume(text) {
  const lines = text.split(/\r?\n/).map(line => line.trim()).filter(Boolean);
  const groups = {};
  let section = "header";
  for (const line of lines) {
    const [label, ...rest] = line.split(":");
    const heading = Object.keys(headings).find(key => headings[key].test(label.trim()));
    if (heading) section = heading;
    const content = heading ? rest.join(":").trim() : line;
    if (content) (groups[section] ??= []).push(content);
  }
  const fields = {};
  for (const key of ["skills", "about", "projects", "experience"]) {
    if (groups[key]) fields[key] = groups[key].join("\n");
  }
  const header = groups.header || [];
  const first = header.find(line => !/^(resume|résumé|curriculum vitae)$/i.test(line)) || "";
  const name = first.replace(/^(?:full )?name:\s*/i, "");
  if (/^[\p{L}][\p{L}.'’ -]{1,80}$/u.test(name) && name.trim().split(/\s+/).length <= 5) fields.name = name;
  const contact = header.join("\n");
  fields.phone = contact.match(/(?:\+?\d[\d ().-]{7,}\d)/)?.[0];
  fields.location = contact.match(/^(?:location|city|address):\s*(.+)$/im)?.[1];
  fields.headline = contact.match(/^(?:headline|title):\s*(.+)$/im)?.[1];
  fields.education = extractEducation(groups.education || []);
  return fields;
}

export async function readResume(file) {
  if (file.size > 5 * 1024 ** 2) throw new Error("Choose a resume under 5 MB.");
  if (/\.txt$/i.test(file.name)) return file.text();
  if (!/\.pdf$/i.test(file.name)) throw new Error("Choose a PDF or plain text file.");
  const pdfjs = await import("pdfjs-dist");
  const { default: worker } = await import("pdfjs-dist/build/pdf.worker.min.mjs?url");
  pdfjs.GlobalWorkerOptions.workerSrc = worker;
  const task = pdfjs.getDocument({ data: await file.arrayBuffer(), isEvalSupported: false });
  try {
    const pdf = await task.promise;
    if (pdf.numPages > 30) throw new Error("Choose a resume with 30 pages or fewer.");
    const pages = [];
    for (let n = 1; n <= pdf.numPages; n++) {
      const page = await pdf.getPage(n);
      const { items } = await page.getTextContent();
      pages.push(items.map(item => (item.str || "") + (item.hasEOL ? "\n" : " ")).join(""));
    }
    return pages.join("\n");
  } finally {
    await task.destroy();
  }
}
