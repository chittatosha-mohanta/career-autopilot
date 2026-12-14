import ExcelJS from "exceljs";

const columns = {
  Students: ["Student ID", "Email", "Name", "Career headline", "Location", "Phone", "Skills", "About", "Photo", "Firebase UID"],
  Education: ["Student ID", "Level", "Qualification", "Institution", "Degree or stream", "Completion year", "Additional details"],
  Experience: ["Student ID", "Title", "Organization", "Start month", "End month", "Responsibilities and achievements"],
  Projects: ["Student ID", "Project", "Role", "Tools", "URL", "Description and outcomes"]
};

function entries(value) {
  if (Array.isArray(value)) return value;
  return typeof value === "string" && value.trim() ? [{ description: value }] : [];
}

export function createWorkbook(students) {
  const workbook = new ExcelJS.Workbook();
  const sheets = {};
  for (const [name, headers] of Object.entries(columns)) {
    const sheet = workbook.addWorksheet(name, { views: [{ state: "frozen", ySplit: 1 }] });
    sheet.columns = headers.map(header => ({ header, width: header === "Student ID" ? 32 : 26 }));
    const heading = sheet.getRow(1);
    heading.font = { bold: true, color: { argb: "FFFFFFFF" } };
    heading.fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FF264938" } };
    sheets[name] = sheet;
  }
  function add(sheet, values) {
    // Only literal strings enter Excel, including student-supplied links and text.
    const row = sheet.addRow(values.map(value => typeof value === "string" ? value : ""));
    row.alignment = { vertical: "top", wrapText: true };
    return row;
  }
  for (const { uid, studentId, email, profile: p } of students) {
    const row = add(sheets.Students, [studentId, email, p.name, p.headline, p.location, p.phone, p.skills, p.about, "", uid]);
    if (typeof p.photo === "string" && p.photo.startsWith("data:image/jpeg;base64,")) {
      const image = workbook.addImage({ base64: p.photo, extension: "jpeg" });
      sheets.Students.addImage(image, { tl: { col: 8, row: row.number - 1 }, ext: { width: 64, height: 64 } });
      row.height = 50;
    }
    const education = p.education ?? (p.institution || p.degree || p.graduation ? [p] : []);
    for (const q of education) add(sheets.Education, [studentId, q.level, q.qualification, q.institution, q.degree, q.graduation, q.details]);
    for (const e of entries(p.experience)) add(sheets.Experience, [studentId, e.title, e.organization, e.start, e.end, e.description]);
    for (const e of entries(p.projects)) add(sheets.Projects, [studentId, e.title, e.role, e.tools, e.link, e.description]);
  }
  for (const sheet of workbook.worksheets) sheet.autoFilter = { from: "A1", to: sheet.getCell(sheet.rowCount, sheet.columnCount).address };

  return workbook;
}
