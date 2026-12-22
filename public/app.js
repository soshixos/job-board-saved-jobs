const list = document.getElementById("jobs");
const search = document.getElementById("search");
const savedList = document.getElementById("saved");
const savedEmpty = document.getElementById("saved-empty");
const errorBox = document.getElementById("error");

function showError(message) {
  errorBox.textContent = message;
  errorBox.hidden = false;
}

function clearError() {
  errorBox.hidden = true;
}

async function loadJson(url, options) {
  const res = await fetch(url, options);
  const body = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(body.error ?? `Request failed (${res.status})`);
  return body;
}

function jobLine(job) {
  return `${job.title} at ${job.company}, ${job.location}. Rs ${job.stipend.toLocaleString("en-IN")} a month.`;
}

async function showSaved() {
  const saved = await loadJson("/api/saved");
  savedList.innerHTML = "";
  savedEmpty.hidden = saved.length > 0;
  for (const job of saved) {
    const li = document.createElement("li");
    li.textContent = `${jobLine(job)} `;
    const remove = document.createElement("button");
    remove.textContent = "Remove";
    remove.addEventListener("click", async () => {
      try {
        await loadJson(`/api/saved/${encodeURIComponent(job.id)}`, { method: "DELETE" });
        await refresh();
      } catch (err) {
        showError(err.message);
      }
    });
    li.append(remove);
    savedList.append(li);
  }
  return new Set(saved.map((j) => j.id));
}

async function show(query = "") {
  try {
    const jobs = await loadJson(`/api/jobs?q=${encodeURIComponent(query)}`);
    const savedIds = await showSaved();
    list.innerHTML = "";
    for (const job of jobs) {
      const li = document.createElement("li");
      li.textContent = `${jobLine(job)} `;
      const save = document.createElement("button");
      const isSaved = savedIds.has(job.id);
      save.textContent = isSaved ? "Saved ✓" : "Save";
      save.disabled = isSaved;
      save.addEventListener("click", async () => {
        try {
          await loadJson("/api/saved", {
            method: "POST",
            headers: { "content-type": "application/json" },
            body: JSON.stringify({ jobId: job.id }),
          });
          await refresh();
        } catch (err) {
          showError(err.message);
        }
      });
      li.append(save);
      list.append(li);
    }
    clearError();
  } catch (err) {
    showError(err.message);
  }
}

async function refresh() {
  await show(search.value);
}

search.addEventListener("input", () => show(search.value));
show();
