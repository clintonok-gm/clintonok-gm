const http = require("http");
const fs = require("fs");
const path = require("path");
const crypto = require("crypto");

const PORT = process.env.PORT || 3000;
const ROOT = __dirname;
const PUBLIC_DIR = path.join(ROOT, "public");
const DATA_DIR = path.join(ROOT, "data");
const DATA_FILE = path.join(DATA_DIR, "meetings.json");
const LEGACY_DATA_FILE = path.join(DATA_DIR, "meetings.legacy.json");
const MEETINGS_DIR = path.join(DATA_DIR, "meetings");
const CONFIG_FILE = path.join(DATA_DIR, "config.json");
const UPLOAD_DIR = path.join(DATA_DIR, "uploads");

const CONTENT_TYPES = {
  ".html": "text/html; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".svg": "image/svg+xml",
  ".pdf": "application/pdf",
  ".doc": "application/msword",
  ".docx": "application/vnd.openxmlformats-officedocument.wordprocessingml.document"
};

const LEGACY_PLACEHOLDER_ATTENDEES = [
  "Mayor Elena Ortiz",
  "Council Member Avery Hall",
  "Council Member Priya Shah",
  "Council Member Mateo Gomez",
  "Council Member Lin Chen",
  "City Manager Dana Lee",
  "Clerk Jordan Miles",
  "City Attorney Morgan Reed"
];

const REGULAR_MEETING_AUTHORITIES = [
  "Airport Authority",
  "Industrial Authority",
  "Public Works Authority",
  "Recreation Authority",
  "Solid Waste Authority",
  "City Council"
];

const REGULAR_MEETING_SECTIONS = [
  "Call to Order",
  "Consent Agenda",
  "Action Items",
  "New Business",
  "Council Comments",
  "Manager's Comments",
  "Audience Participation",
  "Adjournment"
];

function ensureData() {
  if (!fs.existsSync(DATA_DIR)) fs.mkdirSync(DATA_DIR, { recursive: true });
  if (!fs.existsSync(MEETINGS_DIR)) fs.mkdirSync(MEETINGS_DIR, { recursive: true });
  if (!fs.existsSync(UPLOAD_DIR)) fs.mkdirSync(UPLOAD_DIR, { recursive: true });
  if (!fs.existsSync(CONFIG_FILE)) {
    fs.writeFileSync(CONFIG_FILE, JSON.stringify(defaultConfig(), null, 2));
  }
  if (!hasMeetingFiles() && !fs.existsSync(DATA_FILE)) {
    const now = new Date().toISOString();
    const config = readConfig();
    const seed = [
      {
        id: crypto.randomUUID(),
        title: "Regular Council Meeting",
        meetingDate: "2026-05-12",
        location: "Council Chambers",
        status: "approved",
        attendees: officialAttendees(config),
        agendas: [
          {
            id: crypto.randomUUID(),
            authority: "City Council",
            title: "Regular Council Meeting",
            memberTitle: "Council Members",
            chairTitle: "Mayor",
            sections: [
              {
                id: crypto.randomUUID(),
                title: "Call to Order",
                items: [
                  {
                    id: crypto.randomUUID(),
                    title: "Roll call and quorum",
                    description: "Confirm attendance and establish quorum.",
                    action: "completed",
                    motionBy: "",
                    secondBy: "",
                    vote: "Quorum established",
                    comments: "Meeting called to order at 6:00 PM."
                  }
                ]
              },
              {
                id: crypto.randomUUID(),
                title: "Consent Agenda",
                items: [
                  {
                    id: crypto.randomUUID(),
                    title: "Approve prior meeting minutes",
                    description: "Review and approve minutes from the prior regular meeting.",
                    action: "approved",
                    motionBy: "Council Member Hall",
                    secondBy: "Council Member Shah",
                    vote: "4-0",
                    comments: "Approved without amendment."
                  },
                  {
                    id: crypto.randomUUID(),
                    title: "Approve claims register",
                    description: "Review monthly claims register.",
                    action: "approved",
                    motionBy: "Council Member Shah",
                    secondBy: "Council Member Hall",
                    vote: "4-0",
                    comments: "Finance Director noted one corrected vendor address."
                  }
                ]
              },
              {
                id: crypto.randomUUID(),
                title: "Old Business",
                items: [
                  {
                    id: crypto.randomUUID(),
                    title: "Downtown sidewalk repair contract",
                    description: "Consider award of contract for priority sidewalk panels.",
                    action: "tabled",
                    motionBy: "Council Member Hall",
                    secondBy: "Council Member Shah",
                    vote: "4-0",
                    comments: "Tabled pending updated construction schedule."
                  }
                ]
              }
            ],
            summary: "Approved consent agenda items and tabled the sidewalk repair contract pending additional scheduling information."
          }
        ],
        createdAt: now,
        updatedAt: now
      }
    ];
    for (const meeting of seed.map(meeting => safeMeeting(meeting))) {
      writeMeetingFile(meeting);
    }
  }
}

function defaultConfig() {
  return {
    mayorChair: "Mayor Elena Ortiz",
    councilMembers: [
      "Council Member Avery Hall",
      "Council Member Priya Shah",
      "Council Member Mateo Gomez",
      "Council Member Lin Chen"
    ],
    cityManager: "City Manager Dana Lee",
    clerk: "Clerk Jordan Miles",
    cityAttorney: "City Attorney Morgan Reed"
  };
}

function readConfig() {
  if (!fs.existsSync(DATA_DIR)) fs.mkdirSync(DATA_DIR, { recursive: true });
  if (!fs.existsSync(CONFIG_FILE)) {
    fs.writeFileSync(CONFIG_FILE, JSON.stringify(defaultConfig(), null, 2));
  }
  const config = safeConfig(JSON.parse(fs.readFileSync(CONFIG_FILE, "utf8")));
  fs.writeFileSync(CONFIG_FILE, JSON.stringify(config, null, 2));
  return config;
}

function writeConfig(config) {
  if (!fs.existsSync(DATA_DIR)) fs.mkdirSync(DATA_DIR, { recursive: true });
  const safe = safeConfig(config);
  fs.writeFileSync(CONFIG_FILE, JSON.stringify(safe, null, 2));
  return safe;
}

function safeConfig(input = {}) {
  const fallback = defaultConfig();
  const members = Array.isArray(input.councilMembers) ? input.councilMembers : fallback.councilMembers;
  return {
    mayorChair: String(input.mayorChair || fallback.mayorChair).trim(),
    councilMembers: [0, 1, 2, 3].map(index => String(members[index] || fallback.councilMembers[index]).trim()),
    cityManager: String(input.cityManager || fallback.cityManager).trim(),
    clerk: String(input.clerk || fallback.clerk).trim(),
    cityAttorney: String(input.cityAttorney || fallback.cityAttorney).trim()
  };
}

function officialAttendees(config = readConfig()) {
  return uniqueNames([
    config.mayorChair,
    ...config.councilMembers,
    config.cityManager,
    config.clerk,
    config.cityAttorney
  ]);
}

function votingOfficials(config = readConfig()) {
  return uniqueNames([config.mayorChair, ...config.councilMembers]);
}

function uniqueNames(names) {
  return names.map(String).map(name => name.trim()).filter(Boolean).filter((name, index, all) => all.indexOf(name) === index);
}

function attendeeExtras(attendees, config = readConfig()) {
  const officials = officialAttendees(config);
  return attendees.filter(name => !LEGACY_PLACEHOLDER_ATTENDEES.includes(name) || officials.includes(name));
}

function readMeetings() {
  ensureData();
  if (!hasMeetingFiles() && fs.existsSync(DATA_FILE)) {
    const legacyMeetings = JSON.parse(fs.readFileSync(DATA_FILE, "utf8"));
    writeMeetings(legacyMeetings.map(normalizeMeetingShape));
  }
  archiveLegacyMeetingsFile();
  const meetings = readMeetingFiles();
  const migrated = meetings.map(normalizeMeetingShape);
  if (JSON.stringify(meetings) !== JSON.stringify(migrated)) {
    writeMeetings(migrated);
  }
  return migrated;
}

function archiveLegacyMeetingsFile() {
  if (!hasMeetingFiles() || !fs.existsSync(DATA_FILE) || fs.existsSync(LEGACY_DATA_FILE)) return;
  fs.renameSync(DATA_FILE, LEGACY_DATA_FILE);
}

function writeMeetings(meetings) {
  ensureData();
  for (const meeting of meetings) {
    writeMeetingFile(meeting);
  }
}

function hasMeetingFiles() {
  if (!fs.existsSync(MEETINGS_DIR)) return false;
  return meetingFilePaths().length > 0;
}

function readMeetingFiles() {
  return meetingFilePaths().map(filePath => JSON.parse(fs.readFileSync(filePath, "utf8")));
}

function meetingFilePaths() {
  if (!fs.existsSync(MEETINGS_DIR)) return [];
  const paths = [];
  for (const yearEntry of fs.readdirSync(MEETINGS_DIR, { withFileTypes: true })) {
    if (!yearEntry.isDirectory()) continue;
    const yearPath = path.join(MEETINGS_DIR, yearEntry.name);
    for (const fileEntry of fs.readdirSync(yearPath, { withFileTypes: true })) {
      if (fileEntry.isFile() && fileEntry.name.endsWith(".json")) {
        paths.push(path.join(yearPath, fileEntry.name));
      }
    }
  }
  return paths;
}

function writeMeetingFile(meeting) {
  const year = meetingYear(meeting);
  const yearDir = path.join(MEETINGS_DIR, year);
  if (!fs.existsSync(yearDir)) fs.mkdirSync(yearDir, { recursive: true });
  removeMovedMeetingFile(meeting.id, path.join(yearDir, `${meeting.id}.json`));
  fs.writeFileSync(path.join(yearDir, `${meeting.id}.json`), JSON.stringify(meeting, null, 2));
}

function removeMovedMeetingFile(meetingId, targetPath) {
  for (const filePath of meetingFilePaths()) {
    if (filePath === targetPath) continue;
    try {
      const meeting = JSON.parse(fs.readFileSync(filePath, "utf8"));
      if (meeting.id === meetingId) fs.unlinkSync(filePath);
    } catch {
      // Ignore malformed files; readMeetings will surface them when they are current.
    }
  }
}

function meetingYear(meeting) {
  const year = String(meeting.meetingDate || "").slice(0, 4);
  return /^\d{4}$/.test(year) ? year : "unscheduled";
}

function sendJson(res, status, data) {
  res.writeHead(status, { "Content-Type": "application/json; charset=utf-8" });
  res.end(JSON.stringify(data));
}

function sendText(res, status, message) {
  res.writeHead(status, { "Content-Type": "text/plain; charset=utf-8" });
  res.end(message);
}

function parseBody(req) {
  return new Promise((resolve, reject) => {
    let body = "";
    req.on("data", chunk => {
      body += chunk;
      if (body.length > 1_000_000) {
        reject(new Error("Request body too large"));
        req.destroy();
      }
    });
    req.on("end", () => {
      if (!body) return resolve({});
      try {
        resolve(JSON.parse(body));
      } catch (error) {
        reject(error);
      }
    });
  });
}

function readRequestBuffer(req) {
  return new Promise((resolve, reject) => {
    const chunks = [];
    let size = 0;
    req.on("data", chunk => {
      size += chunk.length;
      if (size > 25_000_000) {
        reject(new Error("File upload is too large"));
        req.destroy();
        return;
      }
      chunks.push(chunk);
    });
    req.on("end", () => resolve(Buffer.concat(chunks)));
    req.on("error", reject);
  });
}

function parseMultipart(buffer, contentType = "") {
  const boundaryMatch = contentType.match(/boundary=(?:"([^"]+)"|([^;]+))/i);
  if (!boundaryMatch) throw new Error("Missing multipart boundary");
  const boundary = `--${boundaryMatch[1] || boundaryMatch[2]}`;
  const raw = buffer.toString("binary");
  const parts = raw.split(boundary).slice(1, -1);
  return parts.map(part => {
    const normalized = part.startsWith("\r\n") ? part.slice(2) : part;
    const splitAt = normalized.indexOf("\r\n\r\n");
    if (splitAt === -1) return null;
    const headerText = normalized.slice(0, splitAt);
    let body = normalized.slice(splitAt + 4);
    if (body.endsWith("\r\n")) body = body.slice(0, -2);
    const disposition = headerText.match(/content-disposition:\s*form-data;\s*name="?([^";]+)"?(?:;\s*filename="?([^";\r\n]*)"?)?/i);
    const contentTypeMatch = headerText.match(/content-type:\s*([^\r\n]+)/i);
    return {
      name: disposition?.[1] || "",
      filename: disposition?.[2] || "",
      contentType: contentTypeMatch?.[1]?.trim() || "application/octet-stream",
      data: Buffer.from(body, "binary")
    };
  }).filter(Boolean);
}

function safeUploadName(filename) {
  const ext = path.extname(filename).toLowerCase();
  const base = path.basename(filename, ext).replace(/[^a-z0-9-_]+/gi, "-").replace(/^-+|-+$/g, "").slice(0, 80) || "document";
  return `${base}${ext}`;
}

function validateAttachment(filename) {
  const ext = path.extname(filename).toLowerCase();
  if (![".pdf", ".doc", ".docx"].includes(ext)) {
    throw new Error("Only PDF, DOC, and DOCX files can be attached");
  }
}

function findItem(meeting, itemId) {
  for (const agenda of meeting.agendas || []) {
    for (const section of agenda.sections || []) {
      const item = (section.items || []).find(candidate => candidate.id === itemId);
      if (item) return item;
    }
  }
  return null;
}

function saveAttachment(filePart) {
  validateAttachment(filePart.filename);
  ensureData();
  const storedName = `${crypto.randomUUID()}-${safeUploadName(filePart.filename)}`;
  const filePath = path.join(UPLOAD_DIR, storedName);
  fs.writeFileSync(filePath, filePart.data);
  return {
    id: crypto.randomUUID(),
    originalName: path.basename(filePart.filename),
    storedName,
    contentType: filePart.contentType,
    size: filePart.data.length,
    url: `/uploads/${storedName}`,
    uploadedAt: new Date().toISOString()
  };
}

function regularMeetingAgendas(sourceAgendas = []) {
  const byAuthority = new Map();
  for (const agenda of sourceAgendas) {
    const key = normalizeName(agenda.authority || agenda.body || "");
    if (key) byAuthority.set(key, agenda);
  }

  return REGULAR_MEETING_AUTHORITIES.map(authority => {
    const source = byAuthority.get(normalizeName(authority));
    return cloneAgendaForRegularMeeting(source, authority);
  });
}

function cloneAgendaForRegularMeeting(source, authority) {
  const sourceSections = Array.isArray(source?.sections) ? source.sections : [];
  const bySection = new Map();
  for (const section of sourceSections) {
    bySection.set(normalizeName(section.title), section);
  }

  return {
    id: crypto.randomUUID(),
    authority,
    title: source?.title || "Regular Agenda",
    memberTitle: source?.memberTitle || "Council Members",
    chairTitle: source?.chairTitle || "Chair",
    summary: "",
    sections: REGULAR_MEETING_SECTIONS.map(title => {
      const sourceSection = bySection.get(normalizeName(title));
      return cloneSectionForNewMeeting(sourceSection, title);
    })
  };
}

function cloneSectionForNewMeeting(source, title) {
  return {
    id: crypto.randomUUID(),
    title,
    items: Array.isArray(source?.items) ? source.items.map(cloneItemForNewMeeting) : []
  };
}

function cloneItemForNewMeeting(item) {
  return {
    id: crypto.randomUUID(),
    title: item.title || "Agenda Item",
    description: item.description || "",
    action: "pending",
    motionBy: "",
    secondBy: "",
    vote: "",
    comments: "",
    attachments: []
  };
}

function normalizeName(value) {
  return String(value || "").toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();
}

function cloneAgendaFrom(meeting, overrides = {}) {
  const now = new Date().toISOString();
  const agendas = regularMeetingAgendas(meeting.agendas || []);
  return {
    id: crypto.randomUUID(),
    title: overrides.title || meeting.title || "Regular Meeting",
    meetingDate: overrides.meetingDate || nextRegularMeetingDate(),
    location: overrides.location || meeting.location || "Council Chambers",
    status: "draft",
    attendees: officialAttendees(),
    agendas,
    sourceMeetingId: meeting.id,
    createdAt: now,
    updatedAt: now
  };
}

function generateMinutes(meeting) {
  const lines = [];
  lines.push(`${meeting.title || "Meeting"} Minutes`);
  lines.push(`Date: ${formatDate(meeting.meetingDate)}`);
  lines.push(`Location: ${meeting.location || "Not specified"}`);
  lines.push("");
  lines.push("Attendees");
  lines.push((meeting.attendees || []).filter(Boolean).join(", ") || "Attendance not recorded.");
  lines.push("");

  for (const agenda of meeting.agendas || []) {
    lines.push(`${agenda.authority || "Authority"} Agenda`);
    if (agenda.title) lines.push(agenda.title);
    lines.push(`Members acting as: ${agenda.memberTitle || "Members"}`);
    lines.push(`Presiding title: ${agenda.chairTitle || "Chair"}`);
    lines.push("");

    for (const section of agenda.sections || []) {
      lines.push(section.title);
      for (const item of section.items || []) {
        const action = item.action && item.action !== "pending" ? item.action : "no final action recorded";
        const vote = item.vote ? ` Vote: ${item.vote}.` : "";
        const motion = item.motionBy || item.secondBy
          ? ` Motion by ${item.motionBy || "not recorded"}; second by ${item.secondBy || "not recorded"}.`
          : "";
        const comments = item.comments ? ` Notes: ${item.comments}` : "";
        lines.push(`- ${item.title}: ${sentenceCase(action)}.${motion}${vote}${comments}`);
      }
      lines.push("");
    }

    if (agenda.summary) {
      lines.push(`${agenda.authority || "Authority"} Summary`);
      lines.push(agenda.summary);
      lines.push("");
    }
  }

  return lines.join("\n").trim();
}

function sentenceCase(value) {
  if (!value) return "";
  const text = String(value).replace(/-/g, " ");
  return text.charAt(0).toUpperCase() + text.slice(1);
}

function formatDate(value) {
  if (!value) return "Not scheduled";
  const date = new Date(`${value}T00:00:00`);
  if (Number.isNaN(date.getTime())) return value;
  return date.toLocaleDateString("en-US", { year: "numeric", month: "long", day: "numeric" });
}

function nextRegularMeetingDate(from = new Date()) {
  const date = new Date(from);
  date.setHours(0, 0, 0, 0);
  for (let i = 0; i < 70; i += 1) {
    const candidate = new Date(date);
    candidate.setDate(date.getDate() + i);
    if (isFirstOrThirdTuesday(candidate)) return candidate.toISOString().slice(0, 10);
  }
  return date.toISOString().slice(0, 10);
}

function isFirstOrThirdTuesday(date) {
  if (date.getDay() !== 2) return false;
  const occurrence = Math.floor((date.getDate() - 1) / 7) + 1;
  return occurrence === 1 || occurrence === 3;
}

function normalizeMeetingShape(meeting) {
  if (Array.isArray(meeting.agendas)) {
    return safeMeeting(meeting, meeting);
  }

  const agenda = {
    id: crypto.randomUUID(),
    authority: meeting.body || "City Council",
    title: meeting.title || "Regular Agenda",
    sections: Array.isArray(meeting.sections) ? meeting.sections : [],
    summary: meeting.summary || ""
  };

  return safeMeeting({
    ...meeting,
    title: meeting.title || "Regular Meeting",
    agendas: [agenda]
  }, meeting);
}

function safeMeeting(input, existing = {}) {
  const now = new Date().toISOString();
  const existingAgendas = Array.isArray(existing.agendas) ? existing.agendas : [];
  const requestedAttendees = Array.isArray(input.attendees) ? input.attendees.map(String).map(s => s.trim()).filter(Boolean) : [];
  const config = readConfig();
  return {
    id: existing.id || input.id || crypto.randomUUID(),
    title: String(input.title || "Regular Meeting").trim(),
    meetingDate: String(input.meetingDate || nextRegularMeetingDate()),
    location: String(input.location || "Council Chambers").trim(),
    status: ["draft", "ready", "approved"].includes(input.status) ? input.status : existing.status || "draft",
    attendees: uniqueNames([...officialAttendees(config), ...attendeeExtras(requestedAttendees, config)]),
    agendas: Array.isArray(input.agendas) ? input.agendas.map((agenda, index) => safeAgenda(agenda, existingAgendas[index])) : [safeAgenda({ authority: input.body, sections: input.sections, summary: input.summary })],
    sourceMeetingId: input.sourceMeetingId || existing.sourceMeetingId,
    createdAt: existing.createdAt || now,
    updatedAt: now
  };
}

function safeAgenda(agenda = {}, existing = {}) {
  return {
    id: existing.id || agenda.id || crypto.randomUUID(),
    authority: String(agenda.authority || agenda.body || "City Council").trim(),
    title: String(agenda.title || "Regular Agenda").trim(),
    memberTitle: String(agenda.memberTitle || "Council Members").trim(),
    chairTitle: String(agenda.chairTitle || "Chair").trim(),
    sections: Array.isArray(agenda.sections) ? agenda.sections.map(safeSection) : [],
    summary: String(agenda.summary || "").trim()
  };
}

function safeSection(section) {
  return {
    id: section.id || crypto.randomUUID(),
    title: String(section.title || "Agenda Section").trim(),
    items: Array.isArray(section.items) ? section.items.map(safeItem) : []
  };
}

function safeItem(item) {
  return {
    id: item.id || crypto.randomUUID(),
    title: String(item.title || "Agenda Item").trim(),
    description: String(item.description || "").trim(),
    action: String(item.action || "pending").trim(),
    motionBy: String(item.motionBy || "").trim(),
    secondBy: String(item.secondBy || "").trim(),
    vote: String(item.vote || "").trim(),
    comments: String(item.comments || "").trim(),
    attachments: Array.isArray(item.attachments) ? item.attachments.map(safeAttachment).filter(Boolean) : []
  };
}

function safeAttachment(attachment) {
  if (!attachment || !attachment.storedName) return null;
  const storedName = path.basename(String(attachment.storedName));
  return {
    id: attachment.id || crypto.randomUUID(),
    originalName: String(attachment.originalName || storedName).trim(),
    storedName,
    contentType: String(attachment.contentType || CONTENT_TYPES[path.extname(storedName).toLowerCase()] || "application/octet-stream"),
    size: Number(attachment.size || 0),
    url: `/uploads/${storedName}`,
    uploadedAt: attachment.uploadedAt || new Date().toISOString()
  };
}

async function handleApi(req, res, url) {
  const meetings = readMeetings();
  const parts = url.pathname.split("/").filter(Boolean);

  if (req.method === "GET" && url.pathname === "/api/config") {
    return sendJson(res, 200, { ...readConfig(), attendees: officialAttendees(), votingOfficials: votingOfficials() });
  }

  if (req.method === "PUT" && url.pathname === "/api/config") {
    const body = await parseBody(req);
    const config = writeConfig(body);
    return sendJson(res, 200, { ...config, attendees: officialAttendees(config), votingOfficials: votingOfficials(config) });
  }

  if (req.method === "GET" && url.pathname === "/api/meetings") {
    return sendJson(res, 200, meetings.sort((a, b) => String(b.meetingDate).localeCompare(String(a.meetingDate))));
  }

  if (req.method === "POST" && url.pathname === "/api/meetings") {
    const body = await parseBody(req);
    const meeting = safeMeeting(body);
    meetings.push(meeting);
    writeMeetings(meetings);
    return sendJson(res, 201, meeting);
  }

  if (req.method === "POST" && url.pathname === "/api/meetings/clone") {
    const body = await parseBody(req);
    const source = meetings.find(meeting => meeting.id === body.sourceMeetingId) || meetings[0];
    if (!source) return sendJson(res, 404, { error: "No source meeting found" });
    const meeting = cloneAgendaFrom(source, body);
    meetings.push(meeting);
    writeMeetings(meetings);
    return sendJson(res, 201, meeting);
  }

  if (parts[0] === "api" && parts[1] === "meetings" && parts[2]) {
    const index = meetings.findIndex(meeting => meeting.id === parts[2]);
    if (index === -1) return sendJson(res, 404, { error: "Meeting not found" });

    if (req.method === "GET" && parts.length === 3) {
      return sendJson(res, 200, meetings[index]);
    }

    if (req.method === "PUT" && parts.length === 3) {
      const body = await parseBody(req);
      const meeting = safeMeeting(body, meetings[index]);
      meetings[index] = meeting;
      writeMeetings(meetings);
      return sendJson(res, 200, meeting);
    }

    if (req.method === "GET" && parts[3] === "minutes") {
      return sendJson(res, 200, { minutes: generateMinutes(meetings[index]) });
    }

    if (req.method === "POST" && parts[3] === "items" && parts[4] && parts[5] === "attachments") {
      const item = findItem(meetings[index], parts[4]);
      if (!item) return sendJson(res, 404, { error: "Agenda item not found" });
      const buffer = await readRequestBuffer(req);
      const multipart = parseMultipart(buffer, req.headers["content-type"]);
      const filePart = multipart.find(part => part.name === "file" && part.filename);
      if (!filePart) return sendJson(res, 400, { error: "No file was uploaded" });
      const attachment = saveAttachment(filePart);
      item.attachments = Array.isArray(item.attachments) ? item.attachments : [];
      item.attachments.push(attachment);
      meetings[index].updatedAt = new Date().toISOString();
      writeMeetings(meetings);
      return sendJson(res, 201, attachment);
    }
  }

  return sendJson(res, 404, { error: "API route not found" });
}

function serveStatic(req, res, url) {
  const isUpload = url.pathname.startsWith("/uploads/");
  const requested = url.pathname === "/" ? "/index.html" : decodeURIComponent(url.pathname);
  const root = isUpload ? UPLOAD_DIR : PUBLIC_DIR;
  const relative = isUpload ? requested.replace(/^\/uploads\//, "") : requested;
  const filePath = path.normalize(path.join(root, relative));
  if (!filePath.startsWith(root)) return sendText(res, 403, "Forbidden");

  fs.readFile(filePath, (error, content) => {
    if (error) return sendText(res, 404, "Not found");
    const ext = path.extname(filePath);
    res.writeHead(200, { "Content-Type": CONTENT_TYPES[ext] || "application/octet-stream" });
    res.end(content);
  });
}

const server = http.createServer(async (req, res) => {
  const url = new URL(req.url, `http://${req.headers.host}`);
  try {
    if (url.pathname.startsWith("/api/")) {
      await handleApi(req, res, url);
    } else {
      serveStatic(req, res, url);
    }
  } catch (error) {
    sendJson(res, 500, { error: error.message || "Internal server error" });
  }
});

ensureData();
server.listen(PORT, () => {
  console.log(`Municipal meetings app running at http://localhost:${PORT}`);
});
