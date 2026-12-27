"use strict";
const rifDimashqNumber = number => number.toLocaleString("ar-SY-u-nu-arab");
let rifDimashqNoticeTimer;

function archiveNotice(text) {
  const box = document.getElementById("notice");
  box.textContent = text;
  box.hidden = false;
  clearTimeout(rifDimashqNoticeTimer);
  rifDimashqNoticeTimer = setTimeout(() => { box.hidden = true; }, 4800);
}

function archiveRead(key, fallback) {
  try {
    return JSON.parse(localStorage.getItem("rif-dimashq-history:" + key)) ?? fallback;
  } catch {
    return fallback;
  }
}

function archiveWrite(key, value) {
  try {
    if (value === null) localStorage.removeItem("rif-dimashq-history:" + key);
    else localStorage.setItem("rif-dimashq-history:" + key, JSON.stringify(value));
    return true;
  } catch {
    return false;
  }
}

async function archiveCopy(value) {
  try {
    await navigator.clipboard.writeText(value);
    archiveNotice("تمّ النسخ.");
  } catch {
    const input = document.createElement("textarea");
    input.value = value;
    input.setAttribute("aria-label", "النصّ للنسخ");
    input.className = "copy-fallback";
    const notice = document.getElementById("notice");
    notice.replaceChildren("حدّد النصّ وانسخه.", input);
    notice.hidden = false;
    input.focus();
    input.select();
    clearTimeout(rifDimashqNoticeTimer);
    input.addEventListener("blur", () => { notice.hidden = true; }, {once:true});
  }
}

function readSaved() {
  const saved = archiveRead("saved", []);
  return Array.isArray(saved) ? saved.filter(item => item && /^[-a-z0-9]+\.html$/.test(item.path) && typeof item.title==="string") : [];
}

function updateSaveButtons() {
  const saved = readSaved();
  for (const button of document.querySelectorAll("[data-save]")) {
    const selected = saved.some(item => item.path === button.dataset.save);
    button.textContent = selected ? "أزل من محفوظاتي" : "احفظ في مختاراتي";
    button.setAttribute("aria-pressed", String(selected));
  }
}

const articlePath = location.pathname.split("/").at(-1);
const articleHeading = document.querySelector("main h1");
function rememberReading() {
  if (!articlePath.startsWith("article-") || !articleHeading) return;
  archiveWrite("last", {path:articlePath + location.hash, title:articleHeading.textContent});
}
if (articlePath.startsWith("article-")) {
  rememberReading();
  window.addEventListener("hashchange", rememberReading);
}

function renderSaved() {
  const root = document.getElementById("saved-items");
  if (!root) return;
  root.replaceChildren();
  const last = archiveRead("last", null);
  if (last && /^article-[-a-z0-9]+\.html(?:#[-a-z0-9]+)?$/.test(last.path)) {
    const p = document.createElement("p");
    const a = document.createElement("a");
    a.href = last.path;
    a.textContent = "تابع القراءة · " + last.title;
    const clear = document.createElement("button");
    clear.type = "button";
    clear.className = "text-button";
    clear.textContent = "امحُ موضع القراءة";
    clear.addEventListener("click",()=>{
      if (archiveWrite("last",null)) renderSaved();
      else archiveNotice("تعذّر محو موضع القراءة.");
    });
    p.append(a," ",clear);
    root.append(p);
  }
  const saved = readSaved();
  if (!saved.length) {
    const p = document.createElement("p");
    p.textContent = "تظهر هنا الموادّ التي تختار حفظها.";
    root.append(p);
    return;
  }
  const list = document.createElement("ul");
  for (const item of saved) {
    const row = document.createElement("li");
    const a = document.createElement("a");
    a.href = item.path;
    a.textContent = item.title;
    const button = document.createElement("button");
    button.type = "button";
    button.className = "text-button";
    button.textContent = "أزل";
    button.setAttribute("aria-label", "أزل " + item.title + " من محفوظاتي");
    button.addEventListener("click", () => {
      if (archiveWrite("saved", readSaved().filter(entry => entry.path !== item.path))) renderSaved();
    });
    row.append(a, " · ", button);
    list.append(row);
  }
  root.append(list);
}

document.addEventListener("click", event => {
  const button = event.target.closest("button");
  if (!button) return;
  if (button.hasAttribute("data-print")) window.print();
  if (button.dataset.copy) archiveCopy(button.dataset.copy);
  if (button.dataset.save) {
    const path = button.dataset.save;
    const saved = readSaved();
    const matched = saved.some(item => item.path===path);
    const next = matched ? saved.filter(item=>item.path!==path) : [...saved,{path,title:button.dataset.title}];
    if (archiveWrite("saved",next)) updateSaveButtons();
    else archiveNotice("تعذّر الحفظ على هذا الجهاز.");
  }
});
for (const link of document.querySelectorAll("[data-atlas-return]")) {
  try {
    const atlas = sessionStorage.getItem("rif-dimashq-history:atlas");
    if (atlas && /^explore\.html(?:\?[-a-z0-9=&%]+)?$/i.test(atlas)) link.href = atlas;
  } catch {
    // The normal atlas link serves browsers with storage disabled.
  }
}
if (location.hash) {
  const selected = document.getElementById(location.hash.slice(1));
  const witness = selected?.querySelector("details.witness");
  if (witness) witness.open = true;
}
updateSaveButtons();
renderSaved();

