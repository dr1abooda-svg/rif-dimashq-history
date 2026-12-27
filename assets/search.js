"use strict";
const form = document.getElementById("archive-search");
const query = document.getElementById("archive-query");
const status = document.getElementById("search-status");
const results = document.getElementById("search-results");
const more = document.getElementById("more-results");
const filterNames = ["type","period","axis","place","batch","district","subdistrict","grade"];
const filters = Object.fromEntries(filterNames.map(name => [name, document.getElementById("filter-"+name)]));
const entries = window.rifDimashqSearchIndex;
let visible = 30;

function normalize(value) {
  return (value ?? "").normalize("NFKC").toLowerCase()
    .replace(/[\u064B-\u065F\u0670ـ]/g, "")
    .replace(/[أإآٱ]/g,"ا").replace(/ى/g,"ي")
    .replace(/[٠-٩۰-۹]/g,c=>String(c.charCodeAt(0)%16))
    .replace(/[^\p{L}\p{N}]+/gu," ").trim();
}

for (const type of [...new Set(entries.map(item => item.type))].sort((a,b) => a.localeCompare(b,"ar"))) {
  filters.type.add(new Option(type,type));
}
const indexed = entries.map(item => ({
  item,
  name: normalize(item.title),
  aliases: item.aliases.map(normalize),
  text: normalize([item.summary,item.body].join(" "))
}));

function addResult(item) {
  const article = document.createElement("article");
  const label = document.createElement("p");
  label.className = "eyebrow";
  label.textContent = item.type;
  const heading = document.createElement("h2");
  const anchor = document.createElement("a");
  anchor.href = item.path;
  anchor.textContent = item.title;
  heading.append(anchor);
  const summary = document.createElement("p");
  summary.textContent = item.summary ?? "";
  article.append(label,heading,summary);
  results.append(article);
}

function filterMatches(item) {
  for (const name of filterNames) {
    const wanted = filters[name].value;
    if (!wanted) continue;
    if (name === "place") {
      if (item.places?.includes(wanted)) continue;
      return false;
    }
    if (["district","subdistrict","grade"].includes(name)) {
      const key = {district:"districts",subdistrict:"subdistricts",grade:"grades"}[name];
      if (!item[key]?.includes(wanted)) return false;
      continue;
    }
    if (String(item[name]) !== wanted) return false;
  }
  return true;
}

function getScore(record, term) {
  if (!term) return 1;
  const {name,aliases,text} = record;
  if (name === term) return 100;
  if (aliases.includes(term)) return 90;
  if (name.includes(term)) return 70;
  if (aliases.some(alias => alias.includes(term))) return 55;
  if (text.includes(term)) return 40;
  const all = [name,...aliases,text].join(" ");
  return term.split(" ").every(word => all.includes(word)) ? 20 : 0;
}

function setSearchUrl() {
  const params = new URLSearchParams();
  if (query.value.trim()) params.set("q",query.value.trim());
  for (const name of filterNames) if (filters[name].value) params.set(name,filters[name].value);
  const suffix = params.size ? "?" + params : "";
  if (suffix !== location.search) history.pushState(null,"","search.html"+suffix);
}

function renderSearch() {
  const term = normalize(query.value);
  const matches = indexed.filter(record => filterMatches(record.item)).map(record => ({
    item:record.item, score:getScore(record,term)
  })).filter(row => row.score > 0).sort((a,b) => b.score-a.score);
  results.replaceChildren();
  for (const {item} of matches.slice(0,visible)) addResult(item);
  status.textContent = matches.length
    ? "النتائج " + rifDimashqNumber(Math.min(matches.length,visible)) + " من " + rifDimashqNumber(matches.length)
    : "لم تظهر نتائج بهذه الكلمات. جرّب رسمًا آخر للاسم أو خفّف المرشّحات.";
  more.hidden = visible >= matches.length;
}

function restoreSearch() {
  const params = new URLSearchParams(location.search);
  query.value = params.get("q") ?? "";
  for (const name of filterNames) filters[name].value = params.get(name) ?? "";
  visible = 30;
  renderSearch();
}

function changed(event) {
  event?.preventDefault();
  visible = 30;
  setSearchUrl();
  renderSearch();
}
form.addEventListener("submit", changed);
for (const select of Object.values(filters)) select.addEventListener("change", changed);
more.addEventListener("click", () => {
  visible += 30;
  renderSearch();
});
window.addEventListener("popstate", restoreSearch);
restoreSearch();

