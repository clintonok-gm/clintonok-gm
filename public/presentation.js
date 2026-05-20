const state = {
  meetings: [],
  meeting: null,
  pages: [],
  pageIndex: 0
};

const els = {
  meeting: document.querySelector("#presentationMeeting"),
  page: document.querySelector("#presentationPage"),
  document: document.querySelector("#agendaDocument"),
  dialog: document.querySelector("#itemDialog"),
  dialogContent: document.querySelector("#itemDialogContent")
};

const ROUTINE_TERMS = ["consent", "claim", "claims"];
const PROCEDURAL_TERMS = ["call to order", "roll call", "quorum", "prayer", "pledge", "comments", "audience participation", "new business", "adjourn"];

async function api(path) {
  const response = await fetch(path);
  const data = await response.json();
  if (!response.ok) throw new Error(data.error || "Request failed");
  return data;
}

async function load() {
  state.meetings = await api("/api/meetings");
  renderMeetingOptions();
  selectMeeting(state.meetings[0]?.id);
}

function renderMeetingOptions() {
  els.meeting.innerHTML = "";
  for (const meeting of state.meetings) {
    const option = document.createElement("option");
    option.value = meeting.id;
    option.textContent = `${meeting.meetingDate} - ${meeting.title}`;
    els.meeting.append(option);
  }
}

function selectMeeting(id) {
  state.meeting = state.meetings.find(meeting => meeting.id === id) || state.meetings[0];
  state.pages = buildAgendaPages(state.meeting);
  state.pageIndex = 0;
  renderPageOptions();
  renderAgendaDocument();
}

function renderPageOptions() {
  els.page.innerHTML = "";
  state.pages.forEach((page, index) => {
    const option = document.createElement("option");
    option.value = String(index);
    option.textContent = page.label;
    els.page.append(option);
  });
  els.page.hidden = state.pages.length <= 1;
}

function renderAgendaDocument() {
  if (!state.meeting) {
    els.document.innerHTML = "<p>No meeting selected.</p>";
    return;
  }

  const page = state.pages[state.pageIndex] || buildAgendaPages(state.meeting)[0];
  const agendas = page?.agendas || [];
  els.document.innerHTML = `
    <section class="agenda-notice">
      <p>All agenda items are subject to amendment, including additions and deletions rationally related to the posted topic. The governing body may approve, deny, defer, amend, continue, or otherwise act on any posted item.</p>
    </section>
    <section class="agenda-title-block">
      <p>PUBLIC NOTICE OF A REGULAR MEETING</p>
      <p>OF THE ${escapeHtml(authorityList(agendas))}</p>
      <p>${escapeHtml(formatDate(state.meeting.meetingDate))}</p>
      <p>${escapeHtml(state.meeting.location || "Location not specified")}</p>
      <h1>${escapeHtml(page?.isMulti ? "MULTI-AUTHORITY AGENDA" : "AGENDA")}</h1>
    </section>
    <section class="agenda-body">
      ${agendas.map(agenda => renderAgenda(agenda, page)).join("")}
    </section>
    <section class="agenda-footer">
      <p>Filed and posted by the City Clerk.</p>
    </section>
  `;

  els.document.querySelectorAll("[data-item-id]").forEach(link => {
    link.addEventListener("click", event => {
      event.preventDefault();
      const entry = findEntry(link.dataset.itemId);
      if (entry) showItemDetails(entry);
    });
  });
}

function buildAgendaPages(meeting) {
  const agendas = meeting?.agendas || [];
  if (!agendas.length) return [{ label: "Agenda", agendas: [], isMulti: false }];
  if (agendas.length > 1 && agendas.every(isRoutineOnlyAgenda)) {
    return [{
      label: "Multi-authority agenda",
      agendas,
      isMulti: true
    }];
  }
  return agendas.map(agenda => ({
    label: agenda.authority || "Authority agenda",
    agendas: [agenda],
    isMulti: false
  }));
}

function isRoutineOnlyAgenda(agenda) {
  const sections = agenda.sections || [];
  const itemSections = sections.filter(section => (section.items || []).length);
  if (!itemSections.length) return true;
  return itemSections.every(section => isRoutineSection(section));
}

function isRoutineSection(section) {
  const title = String(section.title || "").toLowerCase();
  return ROUTINE_TERMS.some(term => title.includes(term)) || PROCEDURAL_TERMS.some(term => title.includes(term));
}

function renderAgenda(agenda, page) {
  return `
    <article class="public-agenda">
      ${page?.isMulti ? `<h2>${escapeHtml(agenda.authority || "Authority")}</h2>` : ""}
      ${agenda.title ? `<p class="agenda-subtitle">${escapeHtml(agenda.title)}</p>` : ""}
      ${(agenda.sections || []).map(section => renderSection(agenda, section)).join("")}
    </article>
  `;
}

function renderSection(agenda, section) {
  const items = section.items || [];
  return `
    <section class="public-agenda-section">
      <h3>${escapeHtml(section.title || "Agenda Section")}</h3>
      ${sectionNote(section)}
      <ol>
        ${items.map(item => renderAgendaItem(agenda, section, item)).join("")}
      </ol>
    </section>
  `;
}

function sectionNote(section) {
  if (!String(section.title || "").toLowerCase().includes("consent")) return "";
  return `<p class="consent-note">This item is placed on the agenda so routine items may be approved by one motion. If an item does not meet the approval of all members, that item may be heard in regular order.</p>`;
}

function renderAgendaItem(agenda, section, item) {
  const hasDetails = item.description || item.comments || (item.attachments || []).length;
  const details = hasDetails ? `<a href="#" data-item-id="${escapeHtml(item.id)}">Details and support documents</a>` : "";
  return `
    <li>
      <span>${escapeHtml(item.title || "Agenda item")}</span>
      ${details}
    </li>
  `;
}

function showItemDetails({ agenda, section, item }) {
  els.dialogContent.innerHTML = `
    <span class="eyebrow">${escapeHtml(agenda.authority)} / ${escapeHtml(section.title)}</span>
    <h2>${escapeHtml(item.title || "Agenda item")}</h2>
    <dl class="detail-grid">
      <div>
        <dt>Action</dt>
        <dd>${escapeHtml(item.action || "Pending")}</dd>
      </div>
      <div>
        <dt>Motion by</dt>
        <dd>${escapeHtml(item.motionBy || "Not recorded")}</dd>
      </div>
      <div>
        <dt>Second by</dt>
        <dd>${escapeHtml(item.secondBy || "Not recorded")}</dd>
      </div>
      <div>
        <dt>Vote</dt>
        <dd>${escapeHtml(item.vote || "Not recorded")}</dd>
      </div>
    </dl>
    <section>
      <span class="eyebrow">Details</span>
      <p>${escapeHtml(item.description || "No detail text provided.")}</p>
    </section>
    ${item.comments ? `<section><span class="eyebrow">Clerk comments</span><p>${escapeHtml(item.comments)}</p></section>` : ""}
    <section>
      <span class="eyebrow">Support documents</span>
      ${renderDocuments(item.attachments || [])}
    </section>
  `;
  els.dialog.showModal();
}

function renderDocuments(attachments) {
  if (!attachments.length) return `<p class="attachment-empty">No support documents attached.</p>`;
  return `
    <div class="presentation-documents">
      ${attachments.map(attachment => `
        <article class="presentation-document">
          <a class="document-link" href="${escapeHtml(attachment.url)}" target="_blank" rel="noopener">${escapeHtml(attachment.originalName || "Document")}</a>
          ${isPdf(attachment) ? `<iframe src="${escapeHtml(attachment.url)}" title="${escapeHtml(attachment.originalName || "PDF document")}"></iframe>` : ""}
        </article>
      `).join("")}
    </div>
  `;
}

function findEntry(itemId) {
  for (const agenda of state.meeting.agendas || []) {
    for (const section of agenda.sections || []) {
      for (const item of section.items || []) {
        if (item.id === itemId) return { agenda, section, item };
      }
    }
  }
  return null;
}

function authorityList(agendas) {
  const names = agendas.map(agenda => agenda.authority).filter(Boolean);
  return names.length ? names.join(" / ") : "GOVERNING BODY";
}

function isPdf(attachment) {
  return attachment.contentType === "application/pdf" || String(attachment.originalName || attachment.url).toLowerCase().endsWith(".pdf");
}

function formatDate(value) {
  if (!value) return "Date not specified";
  const date = new Date(`${value}T00:00:00`);
  if (Number.isNaN(date.getTime())) return value;
  return date.toLocaleDateString(undefined, { weekday: "long", year: "numeric", month: "long", day: "numeric" }).toUpperCase();
}

function escapeHtml(value) {
  return String(value || "").replace(/[&<>"']/g, char => ({
    "&": "&amp;",
    "<": "&lt;",
    ">": "&gt;",
    "\"": "&quot;",
    "'": "&#039;"
  }[char]));
}

els.meeting.addEventListener("change", () => selectMeeting(els.meeting.value));
els.page.addEventListener("change", () => {
  state.pageIndex = Number(els.page.value);
  renderAgendaDocument();
});

load().catch(error => {
  els.document.innerHTML = `<p>${escapeHtml(error.message)}</p>`;
});
