const list = document.getElementById("jobs");
const savedList = document.getElementById("saved-jobs");
const search = document.getElementById("search");
const statusEl = document.getElementById("status");

let savedJobs = [];

function formatJob(job) {
  return `${job.title} at ${job.company}, ${job.location}. Rs ${job.stipend.toLocaleString("en-IN")} a month.`;
}

function setStatus(message = "") {
  statusEl.textContent = message;
}

function renderSavedJobs() {
  savedList.innerHTML = "";
  if (savedJobs.length === 0) {
    const empty = document.createElement("li");
    empty.textContent = "No saved jobs yet.";
    savedList.append(empty);
    return;
  }

  for (const job of savedJobs) {
    const li = document.createElement("li");
    const label = document.createElement("span");
    label.textContent = formatJob(job);

    const removeBtn = document.createElement("button");
    removeBtn.type = "button";
    removeBtn.textContent = "Remove";
    removeBtn.addEventListener("click", () => removeJob(job.id));

    li.append(label, removeBtn);
    savedList.append(li);
  }
}

async function refreshSaved() {
  const res = await fetch("/api/saved");
  const data = await res.json();
  savedJobs = Array.isArray(data.saved) ? data.saved : [];
  renderSavedJobs();
}

async function saveJob(jobId) {
  setStatus("");
  const res = await fetch("/api/saved", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ jobId })
  });
  const data = await res.json();
  if (!res.ok) {
    setStatus(data.error || "Failed to save job");
    return;
  }
  savedJobs = Array.isArray(data.saved) ? data.saved : [];
  renderSavedJobs();
  await show(search.value);
}

async function removeJob(jobId) {
  setStatus("");
  const res = await fetch(`/api/saved/${encodeURIComponent(jobId)}`, {
    method: "DELETE"
  });
  const data = await res.json();
  if (!res.ok) {
    setStatus(data.error || "Failed to remove job");
    return;
  }
  savedJobs = Array.isArray(data.saved) ? data.saved : [];
  renderSavedJobs();
  await show(search.value);
}

async function show(query = "") {
  const res = await fetch(`/api/jobs?q=${encodeURIComponent(query)}`);
  const jobs = await res.json();
  const savedIds = new Set(savedJobs.map((j) => j.id));

  list.innerHTML = "";
  for (const job of jobs) {
    const li = document.createElement("li");
    const label = document.createElement("span");
    label.textContent = formatJob(job);

    const saveBtn = document.createElement("button");
    saveBtn.type = "button";
    const alreadySaved = savedIds.has(job.id);
    saveBtn.textContent = alreadySaved ? "Saved" : "Save";
    saveBtn.disabled = alreadySaved;
    saveBtn.addEventListener("click", () => saveJob(job.id));

    li.append(label, saveBtn);
    list.append(li);
  }
}

search.addEventListener("input", () => show(search.value));

await refreshSaved();
await show();