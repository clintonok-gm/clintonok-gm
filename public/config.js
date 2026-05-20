const fields = {
  mayorChair: document.querySelector("#mayorChair"),
  councilMembers: Array.from(document.querySelectorAll(".council-member")),
  cityManager: document.querySelector("#cityManager"),
  clerk: document.querySelector("#clerk"),
  cityAttorney: document.querySelector("#cityAttorney"),
  attendeePreview: document.querySelector("#attendeePreview"),
  saveConfigBtn: document.querySelector("#saveConfigBtn")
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

async function loadConfig() {
  const config = await api("/api/config");
  fields.mayorChair.value = config.mayorChair || "";
  fields.cityManager.value = config.cityManager || "";
  fields.clerk.value = config.clerk || "";
  fields.cityAttorney.value = config.cityAttorney || "";
  fields.councilMembers.forEach(field => {
    field.value = config.councilMembers[Number(field.dataset.index)] || "";
  });
  renderPreview();
}

function collectConfig() {
  return {
    mayorChair: fields.mayorChair.value.trim(),
    councilMembers: fields.councilMembers.map(field => field.value.trim()),
    cityManager: fields.cityManager.value.trim(),
    clerk: fields.clerk.value.trim(),
    cityAttorney: fields.cityAttorney.value.trim()
  };
}

function renderPreview() {
  const config = collectConfig();
  fields.attendeePreview.value = [
    config.mayorChair,
    ...config.councilMembers,
    config.cityManager,
    config.clerk,
    config.cityAttorney
  ].filter(Boolean).join(", ");
}

async function saveConfig() {
  const config = await api("/api/config", {
    method: "PUT",
    body: JSON.stringify(collectConfig())
  });
  fields.attendeePreview.value = config.attendees.join(", ");
  toast("Config saved");
}

function toast(message) {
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

for (const field of [fields.mayorChair, fields.cityManager, fields.clerk, fields.cityAttorney, ...fields.councilMembers]) {
  field.addEventListener("input", renderPreview);
}

fields.saveConfigBtn.addEventListener("click", () => saveConfig().catch(error => toast(error.message)));

loadConfig().catch(error => toast(error.message));
