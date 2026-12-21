"use strict";
const byId = (id) => document.getElementById(id);
let data;
function years() {
  const groups = new Map();
  const decades = byId("decade").getAttribute("aria-pressed") === "true";
  for (const [year, value] of Object.entries(data.years)) {
    const label = decades ? year.slice(0, 3) + "0er" : year;
    groups.set(label, (groups.get(label) ?? 0) + value);
  }
  const chart = byId("years");
  chart.replaceChildren();
  const maximum = Math.max(...groups.values());
  for (const [label, count] of groups) {
    const item = document.createElement("div");
    const number = document.createElement("b");
    number.textContent = count;
    const bar = document.createElement("span");
    bar.style.height = (120 * count) / maximum + "px";
    item.append(number, bar, label);
    chart.append(item);
  }
  if (!groups.size) chart.textContent = "Noch keine Erscheinungsjahre erfasst.";
  chart.scrollLeft = chart.scrollWidth;
}
function draw(stats) {
  const { total, watchlist, updatedAt, withDirector, withCast, withGenre } =
    stats;
  const entries = Object.entries(stats.years);
  const known = entries.reduce((sum, [, count]) => sum + count, 0);
  const validCount = (n) => Number.isSafeInteger(n) && n >= 0 && n <= total;
  if (
    !Number.isFinite(Date.parse(updatedAt)) ||
    ![total, watchlist, known, withDirector, withCast, withGenre].every(
      validCount,
    ) ||
    !entries.every(
      ([year, count]) => /^\d{4}$/.test(year) && validCount(count) && count > 0,
    )
  )
    throw new Error("Unvollständige Statistik");
  data = stats;
  byId("updated").dateTime = updatedAt;
  byId("updated").textContent =
    "Stand " +
    new Date(updatedAt).toLocaleString("de-DE", {
      dateStyle: "short",
      timeStyle: "medium",
    });
  byId("total").textContent = total;
  byId("noun").textContent = total === 1 ? "Film" : "Filme";
  byId("watchlist").textContent = watchlist;
  byId("ratio").value = watchlist / (total || 1);
  byId("range").textContent =
    known + " mit Jahr · " + (total - known) + " ohne Angabe";
  years();
  const fields = byId("fields");
  fields.replaceChildren();
  for (const [label, count] of [
    ["Jahr", known],
    ["Regie", withDirector],
    ["Darsteller", withCast],
    ["Genre", withGenre],
  ]) {
    const item = document.createElement("div");
    const title = document.createElement("dt");
    title.textContent = label;
    const number = document.createElement("dd");
    number.textContent = count + " / " + total;
    const progress = document.createElement("progress");
    progress.setAttribute("aria-label", label);
    progress.max = total || 1;
    progress.value = count;
    item.append(title, number, progress);
    fields.append(item);
  }
}
async function refresh() {
  const button = byId("refresh");
  if (button.disabled) return;
  button.disabled = true;
  try {
    const response = await fetch("./data/statistics.json", {
      cache: "no-store",
    });
    if (!response.ok) throw new Error();
    const stats = await response.json();
    if (!data || stats.updatedAt !== data.updatedAt) draw(stats);
    byId("status").textContent = "";
  } catch {
    byId("status").textContent = data
      ? "Letzter gültiger Stand. Die Aktualisierung ist fehlgeschlagen."
      : "Noch keine gültige Statistik. Prüfe den letzten Lauf der Automation „Filmdashboard aktualisieren“.";
  } finally {
    button.disabled = false;
  }
}
for (const id of ["decade", "year"]) {
  byId(id).onclick = () => {
    byId("decade").setAttribute("aria-pressed", String(id === "decade"));
    byId("year").setAttribute("aria-pressed", String(id === "year"));
    if (data) years();
  };
}
byId("refresh").onclick = refresh;
refresh();
setInterval(() => {
  if (!document.hidden) refresh();
}, 30000);
