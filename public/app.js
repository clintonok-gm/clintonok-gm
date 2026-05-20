const state = {
  meetings: [],
  config: null,
  current: null,
  agendaId: null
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

const els = {
  meetingList: document.querySelector("#meetingList"),
  meetingTitle: document.querySelector("#meetingTitle"),
  meetingDate: document.querySelector("#meetingDate"),
  meetingLocation: document.querySelector("#meetingLocation"),
  meetingAttendees: document.querySelector("#meetingAttendees"),
  meetingStatus: document.querySelector("#meetingStatus"),
  agendaTabs: document.querySelector("#agendaTabs"),
  agendaAuthority: document.querySelector("#agendaAuthority"),
  agendaTitle: document.querySelector("#agendaTitle"),
  agendaMemberTitle: document.querySelector("#agendaMemberTitle"),
  agendaChairTitle: document.querySelector("#agendaChairTitle"),
  agendaSummary: document.querySelector("#agendaSummary"),
  sections: document.querySelector("#sections"),
  minutesOutput: document.querySelector("#minutesOutput"),
  newFromPreviousBtn: document.querySelector("#newFromPreviousBtn"),
  refreshBtn: document.querySelector("#refreshBtn"),
  saveBtn: document.querySelector("#saveBtn"),
  generateBtn: document.querySelector("#generateBtn"),
  addAgendaBtn: document.querySelector("#addAgendaBtn"),
  addSectionBtn: document.querySelector("#addSectionBtn"),
  copyMinutesBtn: document.querySelector("#copyMinutesBtn"),
  sectionTemplate: document.querySelector("#sectionTemplate"),
  itemTemplate: document.querySelector("#itemTemplate")
};

async function api(path, options = {}) {
  const response = await fetch(path, {
    headers: { "Content-Type": "application/json" },
    ...options
  });
  const data = await response.json();
  if (!response.ok) throw new Error(data.error || "Request failed");
  return data;
}

async function loadMeetings(selectId) {
  const [config, meetings] = await Promise.all([api("/api/config"), api("/api/meetings")]);
  state.config = config;
  state.meetings = meetings;
  renderMeetingList();
  const next = state.meetings.find(meeting => meeting.id === selectId) || state.meetings[0];
  if (next) selectMeeting(next.id);
}

function renderMeetingList() {
  els.meetingList.innerHTML = "";
  for (const meeting of state.meetings) {
    const button = document.createElement("button");
    button.className = `meeting-card ${state.current?.id === meeting.id ? "active" : ""}`;
    button.type = "button";
    const agendaCount = (meeting.agendas || []).length;
    button.innerHTML = `
      <strong>${escapeHtml(meeting.title)}</strong>
      <small>${escapeHtml(formatDate(meeting.meetingDate))} · ${agendaCount} ${agendaCount === 1 ? "agenda" : "agendas"} · ${escapeHtml(meeting.status)}</small>
    `;
    button.addEventListener("click", () => selectMeeting(meeting.id));
    els.meetingList.append(button);
  }
}

function selectMeeting(id) {
  state.current = structuredClone(state.meetings.find(meeting => meeting.id === id));
  state.current.agendas = state.current.agendas?.length ? state.current.agendas : [newAgenda()];
  state.current.attendees = mergedAttendees(state.current.attendees);
  state.agendaId = state.current.agendas[0].id;
  renderMeetingList();
  renderEditor();
}

function currentAgenda() {
  return state.current?.agendas.find(agenda => agenda.id === state.agendaId) || state.current?.agendas[0];
}

function renderEditor() {
  const meeting = state.current;
  if (!meeting) return;
  els.meetingTitle.value = meeting.title || "";
  els.meetingDate.value = meeting.meetingDate || "";
  els.meetingLocation.value = meeting.location || "";
  els.meetingAttendees.value = (meeting.attendees || []).join(", ");
  els.meetingStatus.value = meeting.status || "draft";
  els.minutesOutput.value = "";
  renderAgendaTabs();
  renderAgendaDetails();
  renderSections();
}

function renderAgendaTabs() {
  els.agendaTabs.innerHTML = "";
  for (const agenda of state.current.agendas) {
    const button = document.createElement("button");
    button.type = "button";
    button.className = `agenda-tab ${agenda.id === state.agendaId ? "active" : ""}`;
    button.textContent = agenda.authority || "Authority";
    button.addEventListener("click", () => {
      state.agendaId = agenda.id;
      renderAgendaTabs();
      renderAgendaDetails();
      renderSections();
    });
    els.agendaTabs.append(button);
  }
}

function renderAgendaDetails() {
  const agenda = currentAgenda();
  els.agendaAuthority.value = agenda?.authority || "";
  els.agendaTitle.value = agenda?.title || "";
  els.agendaMemberTitle.value = agenda?.memberTitle || "";
  els.agendaChairTitle.value = agenda?.chairTitle || "";
  els.agendaSummary.value = agenda?.summary || "";
}

function renderSections() {
  els.sections.innerHTML = "";
  const agenda = currentAgenda();
  if (!agenda) return;
  for (const section of agenda.sections) {
    const node = els.sectionTemplate.content.firstElementChild.cloneNode(true);
    const title = node.querySelector(".section-title");
    const items = node.querySelector(".items");
    const addItem = node.querySelector(".add-item");
    title.value = section.title;
    title.addEventListener("input", () => {
      section.title = title.value;
      markDirty();
    });
    addItem.addEventListener("click", () => {
      section.items.push(newItem());
      renderSections();
      markDirty();
    });
    for (const item of section.items) {
      items.append(renderItem(item));
    }
    els.sections.append(node);
  }
}

function renderItem(item) {
  const node = els.itemTemplate.content.firstElementChild.cloneNode(true);
  bindField(node, ".item-title", item, "title");
  bindField(node, ".item-description", item, "description");
  bindField(node, ".item-action", item, "action");
  bindPersonSelect(node, ".item-motion", item, "motionBy");
  bindPersonSelect(node, ".item-second", item, "secondBy");
  bindField(node, ".item-vote", item, "vote");
  bindField(node, ".item-comments", item, "comments");
  bindAttachments(node, item);
  return node;
}

function bindField(root, selector, object, key) {
  const field = root.querySelector(selector);
  field.value = object[key] || "";
  field.addEventListener("input", () => {
    object[key] = field.value;
    markDirty();
  });
}

function bindPersonSelect(root, selector, object, key) {
  const field = root.querySelector(selector);
  const people = attendeeOptions(object[key]);
  field.innerHTML = "";
  for (const person of people) {
    const option = document.createElement("option");
    option.value = person;
    option.textContent = person || "Not recorded";
    field.append(option);
  }
  field.value = object[key] || "";
  field.addEventListener("input", () => {
    object[key] = field.value;
    markDirty();
  });
}

function bindAttachments(root, item) {
  const input = root.querySelector(".item-attachment");
  const list = root.querySelector(".attachment-list");
  renderAttachmentList(list, item);
  input.addEventListener("change", async () => {
    const file = input.files[0];
    if (!file) return;
    try {
      const saved = await uploadAttachment(item.id, file);
      item.attachments = Array.isArray(item.attachments) ? item.attachments : [];
      item.attachments.push(saved);
      renderAttachmentList(list, item);
      toast("Document attached");
    } catch (error) {
      toast(error.message);
    } finally {
      input.value = "";
    }
  });
}

function renderAttachmentList(list, item) {
  list.innerHTML = "";
  const attachments = Array.isArray(item.attachments) ? item.attachments : [];
  if (!attachments.length) {
    const empty = document.createElement("span");
    empty.className = "attachment-empty";
    empty.textContent = "No documents attached";
    list.append(empty);
    return;
  }
  for (const attachment of attachments) {
    const link = document.createElement("a");
    link.href = attachment.url;
    link.target = "_blank";
    link.rel = "noopener";
    link.textContent = attachment.originalName || "Document";
    list.append(link);
  }
}

async function uploadAttachment(itemId, file) {
  const form = new FormData();
  form.append("file", file);
  const response = await fetch(`/api/meetings/${state.current.id}/items/${itemId}/attachments`, {
    method: "POST",
    body: form
  });
  const data = await response.json();
  if (!response.ok) throw new Error(data.error || "Upload failed");
  return data;
}

function attendeeOptions(currentValue = "") {
  const options = ["", ...votingOfficialOptions()];
  if (currentValue && !options.includes(currentValue)) options.push(currentValue);
  return options;
}

function votingOfficialOptions() {
  return state.config?.votingOfficials?.length ? state.config.votingOfficials : mergedAttendees([]);
}

function configuredAttendees() {
  return state.config?.attendees?.length ? state.config.attendees : [];
}

function mergedAttendees(existing = []) {
  const officialNames = configuredAttendees();
  const extras = existing.filter(name => !LEGACY_PLACEHOLDER_ATTENDEES.includes(name) || officialNames.includes(name));
  const names = [...officialNames, ...extras];
  return names.map(name => String(name).trim()).filter(Boolean).filter((name, index, all) => all.indexOf(name) === index);
}

function pullFormIntoState() {
  const agenda = currentAgenda();
  if (agenda) {
    agenda.authority = els.agendaAuthority.value.trim();
    agenda.title = els.agendaTitle.value.trim();
    agenda.memberTitle = els.agendaMemberTitle.value.trim();
    agenda.chairTitle = els.agendaChairTitle.value.trim();
    agenda.summary = els.agendaSummary.value.trim();
  }
  Object.assign(state.current, {
    title: els.meetingTitle.value.trim(),
    meetingDate: els.meetingDate.value,
    location: els.meetingLocation.value.trim(),
    attendees: mergedAttendees(els.meetingAttendees.value.split(",").map(name => name.trim()).filter(Boolean)),
    status: els.meetingStatus.value
  });
}

async function saveCurrent({ quiet = false } = {}) {
  pullFormIntoState();
  const saved = await api(`/api/meetings/${state.current.id}`, {
    method: "PUT",
    body: JSON.stringify(state.current)
  });
  const index = state.meetings.findIndex(meeting => meeting.id === saved.id);
  if (index >= 0) state.meetings[index] = saved;
  state.current = structuredClone(saved);
  if (!state.current.agendas.some(agenda => agenda.id === state.agendaId)) {
    state.agendaId = state.current.agendas[0]?.id;
  }
  renderMeetingList();
  renderAgendaTabs();
  if (!quiet) toast("Saved");
  return saved;
}

async function generateMinutes() {
  const saved = await saveCurrent({ quiet: true });
  const result = await api(`/api/meetings/${saved.id}/minutes`);
  els.minutesOutput.value = result.minutes;
  toast("Minutes generated");
}

async function cloneFromPrevious() {
  const sourceMeetingId = state.current?.id || state.meetings[0]?.id;
  const meeting = await api("/api/meetings/clone", {
    method: "POST",
    body: JSON.stringify({ sourceMeetingId, meetingDate: nextRegularMeetingDate() })
  });
  await loadMeetings(meeting.id);
  toast("Regular meeting created");
}

function addAgenda() {
  const agenda = newAgenda();
  state.current.agendas.push(agenda);
  state.agendaId = agenda.id;
  renderAgendaTabs();
  renderAgendaDetails();
  renderSections();
  markDirty();
}

function newAgenda() {
  return {
    id: crypto.randomUUID(),
    authority: "New Authority",
    title: "Regular Agenda",
    memberTitle: "Council Members",
    chairTitle: "Chair",
    summary: "",
    sections: [newSection()]
  };
}

function newSection() {
  return {
    id: crypto.randomUUID(),
    title: "New Section",
    items: [newItem()]
  };
}

function newItem() {
  return {
    id: crypto.randomUUID(),
    title: "New agenda item",
    description: "",
    action: "pending",
    motionBy: "",
    secondBy: "",
    vote: "",
    comments: ""
  };
}

function nextRegularMeetingDate(from = new Date()) {
  const date = new Date(from);
  date.setHours(0, 0, 0, 0);
  for (let i = 0; i < 70; i += 1) {
    const candidate = new Date(date);
    candidate.setDate(date.getDate() + i);
    if (candidate.getDay() === 2) {
      const occurrence = Math.floor((candidate.getDate() - 1) / 7) + 1;
      if (occurrence === 1 || occurrence === 3) return candidate.toISOString().slice(0, 10);
    }
  }
  return date.toISOString().slice(0, 10);
}

function markDirty() {
  document.title = "Unsaved · Municipal Meetings";
}

function clearDirty() {
  document.title = "Municipal Meetings";
}

function toast(message) {
  clearDirty();
  let node = document.querySelector(".toast");
  if (!node) {
    node = document.createElement("div");
    node.className = "toast";
    document.body.append(node);
  }
  node.textContent = message;
  node.classList.add("show");
  window.setTimeout(() => node.classList.remove("show"), 1800);
}

function escapeHtml(value) {
  return String(value).replace(/[&<>"']/g, char => ({
    "&": "&amp;",
    "<": "&lt;",
    ">": "&gt;",
    "\"": "&quot;",
    "'": "&#039;"
  }[char]));
}

function formatDate(value) {
  if (!value) return "Not scheduled";
  const date = new Date(`${value}T00:00:00`);
  if (Number.isNaN(date.getTime())) return value;
  return date.toLocaleDateString(undefined, { month: "short", day: "numeric", year: "numeric" });
}

for (const field of [
  els.meetingTitle,
  els.meetingDate,
  els.meetingLocation,
  els.meetingStatus,
  els.agendaAuthority,
  els.agendaTitle,
  els.agendaMemberTitle,
  els.agendaChairTitle,
  els.agendaSummary
]) {
  field.addEventListener("input", markDirty);
}

els.meetingAttendees.addEventListener("input", () => {
  markDirty();
  renderSections();
});

els.agendaAuthority.addEventListener("input", () => {
  const agenda = currentAgenda();
  if (!agenda) return;
  agenda.authority = els.agendaAuthority.value;
  renderAgendaTabs();
});

els.agendaTitle.addEventListener("input", () => {
  const agenda = currentAgenda();
  if (agenda) agenda.title = els.agendaTitle.value;
});

els.agendaMemberTitle.addEventListener("input", () => {
  const agenda = currentAgenda();
  if (agenda) agenda.memberTitle = els.agendaMemberTitle.value;
});

els.agendaChairTitle.addEventListener("input", () => {
  const agenda = currentAgenda();
  if (agenda) agenda.chairTitle = els.agendaChairTitle.value;
});

els.agendaSummary.addEventListener("input", () => {
  const agenda = currentAgenda();
  if (agenda) agenda.summary = els.agendaSummary.value;
});

els.saveBtn.addEventListener("click", () => saveCurrent().catch(error => toast(error.message)));
els.generateBtn.addEventListener("click", () => generateMinutes().catch(error => toast(error.message)));
els.refreshBtn.addEventListener("click", () => loadMeetings(state.current?.id).catch(error => toast(error.message)));
els.newFromPreviousBtn.addEventListener("click", () => cloneFromPrevious().catch(error => toast(error.message)));
els.addAgendaBtn.addEventListener("click", addAgenda);
els.addSectionBtn.addEventListener("click", () => {
  const agenda = currentAgenda();
  if (!agenda) return;
  agenda.sections.push(newSection());
  renderSections();
  markDirty();
});
els.copyMinutesBtn.addEventListener("click", async () => {
  await navigator.clipboard.writeText(els.minutesOutput.value);
  toast("Minutes copied");
});

loadMeetings().catch(error => toast(error.message));
