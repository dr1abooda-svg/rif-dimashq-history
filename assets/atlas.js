"use strict";
const mapElement = document.getElementById("atlas-map");
const mapStatus = document.getElementById("atlas-status");
const placeRows = [...document.querySelectorAll("[data-place]")];
const events = [...document.querySelectorAll("[data-event-period]")];
const controls = Object.fromEntries(["district","period","from","to"].map(key=>[key,document.getElementById("atlas-"+key)]));
const markers = new Map();
const state = new URLSearchParams(location.search);
for (const [key,control] of Object.entries(controls)) control.value = state.get(key) ?? "";
let selected = state.get("place") ?? "";
let map;
let initial = true;

function saveState() {
  const params = new URLSearchParams();
  for (const [key,control] of Object.entries(controls)) if (control.value) params.set(key,control.value);
  if (selected) params.set("place",selected);
  if (map) {
    const center = map.getCenter();
    params.set("lat",center.lat.toFixed(5));
    params.set("lng",center.lng.toFixed(5));
    params.set("zoom",String(map.getZoom()));
  }
  const path = "explore.html" + (params.size ? "?" + params : "");
  history.replaceState(null,"",path+location.hash);
  try { sessionStorage.setItem("rif-dimashq-history:atlas",path); } catch {}
}

function applyFilters() {
  const district = controls.district.value;
  const period = controls.period.value;
  const from = controls.from.valueAsNumber;
  const to = controls.to.valueAsNumber;
  const validYearRange = !Number.isFinite(from) || !Number.isFinite(to) || from <= to;
  controls.to.setCustomValidity(validYearRange ? "" : "يجب أن تساوي سنة النهاية سنة البداية أو تليها.");
  const shown = new Set();
  for (const entry of events) {
    const start = entry.dataset.start ? Number(entry.dataset.start) : null;
    const end = entry.dataset.end ? Number(entry.dataset.end) : null;
    const place = placeRows.find(row=>row.dataset.place===entry.dataset.placeRef);
    entry.hidden = (district && district!==place?.dataset.district) || (period && period!==entry.dataset.eventPeriod)
      || (validYearRange && ((Number.isFinite(from) && end!==null && end<from)
        || (Number.isFinite(to) && start!==null && start>to)));
    if (!entry.hidden) shown.add(entry.dataset.placeRef);
  }
  const hasTimeFilter = period || Number.isFinite(from) || Number.isFinite(to);
  for (const row of placeRows) {
    row.hidden = (district && row.dataset.district!==district) || (hasTimeFilter && !shown.has(row.dataset.place));
    const marker = markers.get(row.dataset.place);
    if (!marker) continue;
    if (row.hidden) map.removeLayer(marker);
    else marker.addTo(map);
  }
  const count = placeRows.filter(row=>!row.hidden).length;
  mapStatus.textContent = rifDimashqNumber(count) + " مدخلًا بحسب المرشّحات. تبقى المواضع غير المعيّنة في القائمة النصّيّة.";
  if (!validYearRange) mapStatus.textContent = controls.to.validationMessage;
  if (!initial) saveState();
}

function openPoint(id, pan) {
  const marker = markers.get(id);
  if (!marker || !map.hasLayer(marker)) return;
  selected = id;
  if (pan) map.panTo(marker.getLatLng(),{animate:false});
  marker.openPopup();
  document.getElementById("atlas-focused-link")?.remove();
  const anchor = document.createElement("a");
  anchor.id = "atlas-focused-link";
  anchor.href = "place-"+id+".html";
  anchor.textContent = marker.options.placeTitle;
  mapStatus.after(anchor);
  if (!initial) saveState();
}

for (const control of Object.values(controls)) control.addEventListener("change",applyFilters);
applyFilters();

async function loadMap() {
  if (!window.L) return;
  try {
    const response = await fetch("assets/atlas-data.json");
    if (!response.ok) throw new Error("Atlas unavailable");
    const data = await response.json();
    map = L.map(mapElement,{scrollWheelZoom:false,zoomControl:false,minZoom:6,maxZoom:16});
    L.control.zoom({zoomInTitle:"كبّر الخريطة",zoomOutTitle:"صغّر الخريطة"}).addTo(map);
    L.control.scale({imperial:false}).addTo(map);
    const boundaries = L.geoJSON({type:"FeatureCollection",features:data.features},{
      style:{color:"#60786d",weight:1.2,fillColor:"#aec8ae",fillOpacity:0.44}
    }).addTo(map);
    if (boundaries.getBounds().isValid()) map.fitBounds(boundaries.getBounds(),{padding:[22,22]});
    else map.setView([33.55,36.4],8);
    const lat = Number(state.get("lat")), lng = Number(state.get("lng")), zoom = Number(state.get("zoom"));
    const hasView = state.has("lat") && state.has("lng") && [lat,lng,zoom].every(Number.isFinite)
      && Math.abs(lat)<=90 && Math.abs(lng)<=180 && zoom>=6 && zoom<=16;
    if (hasView) map.setView([lat,lng],zoom);
    for (const place of data.places) {
      if (!place.coordinates) continue;
      const popup = document.createElement("a");
      popup.href = "place-"+place.id+".html";
      popup.textContent = place.title;
      const marker = L.circleMarker(place.coordinates,{
        radius:place.district===place.atlasRecord?6:4,color:"#f7faf2",weight:1,fillColor:"#28554b",
        fillOpacity:0.84,placeTitle:place.title
      });
      marker.bindPopup(popup);
      const tooltip = document.createElement("span");
      tooltip.textContent = place.title;
      marker.bindTooltip(tooltip,{direction:"top"});
      marker.on("click",()=>openPoint(place.id,false));
      markers.set(place.id,marker);
    }
    for (const button of document.querySelectorAll("[data-focus-place]")) {
      button.hidden = false;
      button.addEventListener("click",()=>openPoint(button.dataset.focusPlace,true));
    }
    applyFilters();
    openPoint(selected,!hasView);
    initial = false;
    map.on("moveend",saveState);
    saveState();
  } catch {
    mapElement.hidden = true;
    mapStatus.textContent = "تعذّر تحميل الخريطة. دليل المواضع وخطّ الزمن متاحان.";
  }
}
loadMap();
