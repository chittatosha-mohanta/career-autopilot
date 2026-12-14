const levels = [
  ["PhD", /\b(?:ph\.?\s?d|doctorate|doctor of philosophy)\b/i],
  ["Post graduation", /\b(?:post[- ]?graduat\w*|master\w*|m\.?\s?(?:tech|sc|com|ba|ca)|m\.?a\b)\b/i],
  ["Graduation", /\b(?:graduation|undergraduat\w*|bachelor\w*|b\.?\s?(?:tech|sc|com|ba|ca|eng)|b\.(?:a|e))\b/i],
  ["12th", /\b(?:12th|class\s*(?:12|xii)|xii|higher secondary|senior secondary|hsc|intermediate)\b/i],
  ["10th", /\b(?:10th|class\s*(?:10|x)|secondary school certificate|matriculation|ssc)\b/i],
  ["Custom", /\b(?:diploma|certificate|associate degree)\b/i]
];
const school = /\b(?:university|school|college|institute|academy|polytechnic|iit|nit)\b/i;
function levelOf(line) {
  return levels.find(([, pattern]) => pattern.test(line))?.[0];
}

export function extractEducation(lines) {
  const blocks = [];
  let block = [];
  const institutionFirst = lines.length && school.test(lines[0]) && !levelOf(lines[0]);
  for (const line of lines) {
    const newDegree = levelOf(line) && block.some(levelOf);
    const nextSchool = institutionFirst && school.test(line) && block.some(levelOf) && block.some(s => school.test(s));
    if (newDegree || nextSchool) { blocks.push(block); block = []; }
    block.push(line);
  }
  if (block.length) blocks.push(block);
  return blocks.map(parts => {
    const chunks = parts.flatMap(line => line.split(/\s*[|;]\s*|\s+[–—-]\s+|,\s+(?=[^,]*(?:University|College|Institute|School)\b)/i)).filter(Boolean);
    const degree = chunks.find(levelOf) || chunks[0];
    const level = levelOf(degree) || "Custom";
    const institution = chunks.find(s => school.test(s) && s !== degree) || chunks.find(s => school.test(s)) || "";
    const graduation = parts.join(" ").match(/\b(?:19|20)\d{2}\b/g)?.at(-1) || "";
    const details = chunks.filter(s => s !== degree && s !== institution && s !== graduation).join("\n");
    return { level, qualification: level === "Custom" ? degree.slice(0,120) : "",
      degree: degree.slice(0,200), institution: institution.slice(0,200), graduation, details: details.slice(0,2000) };
  });
}

export function mergeEducation(existing, incoming) {
  const rows = existing.map(row => ({ ...row }));
  const norm = value => (value || "").trim().toLowerCase();
  for (const item of incoming) {
    const match = rows.find(row => row.level === item.level &&
      ["institution", "degree", "graduation"].every(key => !row[key] || !item[key] || norm(row[key]) === norm(item[key])) &&
      ["institution", "degree"].some(key => item[key] && norm(row[key]) === norm(item[key])));
    if (!match) rows.push({ ...item });
    else for (const [key, value] of Object.entries(item)) if (!match[key]) match[key] = value;
  }
  return rows;
}
