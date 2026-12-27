const state = {
  idx: null,
  current: "",
  day: null,
  cache: {},
  tab: "day",
  query: "",
  onlyFlagged: false,
  radarGrade: "all",
  open: new Set(),
  loading: false,
};

const $ = (sel) => document.querySelector(sel);
const esc = (value) => String(value ?? "").replace(/[&<>"']/g, (ch) =>
  ({"&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;"}[ch]));
const num = (v) => Number(v || 0);
const signed = (n) => `${num(n) > 0 ? "+" : ""}${num(n)}`;
const fmtF = (n) => Number(n).toFixed(2).replace(/\.?0+$/, "");
const keyOf = (race, r) => `${race.race_id}:${r.slug || r.horse}`;

function shortDate(value) {
  if (!value) return "—";
  const d = new Date(value + "T12:00:00");
  if (isNaN(d)) return value;
  return d.toLocaleDateString("en-GB", {weekday: "short", day: "numeric", month: "short"});
}
function longDate(value) {
  const d = new Date(value + "T12:00:00");
  if (isNaN(d)) return value;
  return d.toLocaleDateString("en-GB", {weekday: "long", day: "numeric", month: "long", year: "numeric"});
}
function shortTs(iso) {
  if (!iso) return "";
  const d = new Date(iso);
  if (isNaN(d)) return iso;
  return d.toLocaleString("en-GB", {day: "numeric", month: "short", hour: "2-digit", minute: "2-digit"});
}

function factorChips(factors, max = 4) {
  const list = factors || [];
  if (!list.length) return `<span class="fchip2">No scoring triggers</span>`;
  return list.slice(0, max).map((f) =>
    `<span class="fchip2 kind-${esc(f.kind)} ${num(f.points) < 0 ? "negative" : ""}">${esc(f.label)} <b>${signed(f.points)}</b></span>`
  ).join("");
}

/* --------------------------------------------------------------- data */
async function getJson(path) {
  const r = await fetch(path, {cache: "no-store"});
  if (!r.ok) throw new Error(`missing ${path}`);
  return r.json();
}
async function loadDay(dstr) {
  if (state.cache[dstr]) return state.cache[dstr];
  const day = await getJson(`data/${dstr}.json`);
  state.cache[dstr] = day;
  return day;
}

/* -------------------------------------------------------------- chrome */
function renderDateNav() {
  const days = (state.idx && state.idx.days) || [];
  const i = days.findIndex((d) => d.date === state.current);
  const older = $("#olderBtn");
  const newer = $("#newerBtn");
  older.disabled = i < 0 || i >= days.length - 1;
  newer.disabled = i <= 0;
  older.onclick = () => {
    if (older.disabled) return;
    window.scrollTo({top: 0, behavior: "smooth"});
    selectDay(days[i + 1].date);
  };
  newer.onclick = () => {
    if (newer.disabled) return;
    window.scrollTo({top: 0, behavior: "smooth"});
    selectDay(days[i - 1].date);
  };
  const sel = $("#dateSelect");
  sel.innerHTML = days.map((d) =>
    `<option value="${esc(d.date)}">${esc(shortDate(d.date))} · ${esc((d.meetings || []).join(", "))} (${num(d.flagged)})</option>`
  ).join("");
  sel.value = state.current;
  sel.onchange = () => {
    window.scrollTo({top: 0, behavior: "smooth"});
    selectDay(sel.value);
  };
}

function renderHero() {
  const day = state.day;
  if (!day) return;
  const c = day.counts || {};
  const meetings = (day.meetings || []).join(" & ");
  $("#heroEyebrow").textContent = `ALL-WEATHER IMPROVER RADAR · ${longDate(day.date).toUpperCase()}`;
  const title = $("#heroTitle");
  if (num(c.flagged)) {
    title.textContent = `${c.flagged} probable improver${num(c.flagged) === 1 ? "" : "s"} flagged`;
  } else {
    title.textContent = "No improver flagged today";
  }
  $("#heroSub").innerHTML =
    `<b>${num(c.races)}</b> all-weather handicap${num(c.races) === 1 ? "" : "s"} at ${esc(meetings)} · ` +
    `<b>${num(c.runners)}</b> declared runners checked · ` +
    `<b>${num(c.races_flagged)}</b> of ${num(c.races)} race${num(c.races) === 1 ? "" : "s"} with a flag.`;

  const kpis = [
    ["Handicaps", num(c.races), "all-weather flat", ""],
    ["Runners", num(c.runners), "declared, NRs out", ""],
    ["Flagged", num(c.flagged), "18+ pts", "hot"],
    ["Live+", num(c.live_plus), "30+ pts", "amber"],
  ];
  $("#heroKpis").innerHTML = kpis.map(([label, val, sub, cls]) =>
    `<div class="kpi ${cls}"><span>${label}</span><b>${val}</b><small>${sub}</small></div>`
  ).join("");

  const top = (day.leaders || [])[0];
  const tc = $("#topCall");
  if (top) {
    tc.hidden = false;
    tc.innerHTML =
      `<span class="tc-label">Top of the day</span>` +
      `<span><span class="tc-horse">${esc(top.horse)}</span> ` +
      `<span class="tc-meta">· ${esc(top.time)} ${esc(top.meeting)} · ${esc(top.grade_label)} · ${num(top.score)} pts · ${esc(top.odds || "—")}</span></span>` +
      `<button class="linkbtn" data-jump="${esc(top.race_id)}|${esc(top.slug)}">Open in card →</button>`;
  } else {
    tc.hidden = true;
  }
  document.title = `${day.date} · AW Improvers`;
}

function renderSummary() {
  const day = state.day;
  const c = day.counts || {};
  const chips = [
    `<span class="chip"><b>${num(c.races)}</b> handicaps</span>`,
    `<span class="chip"><b>${num(c.runners)}</b> runners</span>`,
    `<span class="chip hot"><b>${num(c.flagged)}</b> flagged</span>`,
    `<span class="chip gold"><b>${num(c.live_plus)}</b> live+</span>`,
    `<span class="chip"><b>${num(c.races_flagged)}/${num(c.races)}</b> races with a flag</span>`,
  ];
  for (const [course, n] of Object.entries(c.by_course || {})) {
    chips.push(`<span class="chip"><b>${esc(course)}</b> ${num(n)}</span>`);
  }
  $("#summary").innerHTML = chips.join("");
  $("#radarCount").textContent = String(num(c.flagged));
  $("#dayLine").innerHTML =
    `<b>${esc(day.date_long || longDate(day.date))}</b>` +
    `<span class="pill">${esc((day.meetings || []).join(" · "))}</span>` +
    `<span>updated ${esc(shortTs(day.generated_at))}</span>`;
}

function renderRaceJump() {
  const day = state.day;
  const el = $("#raceJump");
  if (!day) { el.innerHTML = ""; return; }
  el.innerHTML = day.races.map((rc) =>
    `<button class="rjump ${rc.flagged_count ? "has-flag" : ""}" data-scroll="race-${rc.race_id}" title="${esc(rc.name)}">` +
    `<span class="rjdot"></span><b>${esc(rc.time)}</b><span>${rc.flagged_count ? `${rc.flagged_count} flagged` : "no flag"}</span></button>`
  ).join("");
}

/* -------------------------------------------------------------- quotes */
function quoteHtml(r) {
  const lr = r.last_run;
  if (!lr) {
    return `<div class="quote"><div class="qlabel"><span>Last run</span></div>` +
      `<blockquote>No completed previous run on the card — this runner is not scored.</blockquote></div>`;
  }
  const resCls = lr.position === 1 ? "res-won" : (lr.position >= 2 && lr.position <= 4 ? "res-pos" : "");
  const bits = [];
  if (lr.weight) bits.push(`Carried ${esc(lr.weight)}`);
  if (lr.bha != null) bits.push(`OR ${esc(lr.bha)}`);
  if (lr.jockey) bits.push(`${esc(lr.jockey)}${lr.jockey_claim ? ` (${lr.jockey_claim}lb claim)` : ""}`);
  if (lr.going) bits.push(`Going: ${esc(lr.going)}`);
  return `<div class="quote">
    <div class="qlabel">
      <span>Last run</span>
      <span class="${resCls}">${esc(lr.result || "—")}${lr.runners ? ` of ${lr.runners}` : ""}</span>
      <span>· ${esc(lr.course || "—")} · ${esc(lr.distance || "—")}${lr.class ? ` · Cl${esc(lr.class)}` : ""}</span>
      <span>· ${esc(shortDate(lr.date))}${lr.days_ago != null ? ` (${lr.days_ago}d ago)` : ""}</span>
      <span>· SP ${esc(lr.odds || "—")}</span>
    </div>
    <blockquote>“${esc(lr.comment || "No in-running comment was published for this run.")}”</blockquote>
    <div class="qmeta">${bits.map((b) => `<span>${b}</span>`).join("")}${lr.race_name ? `<span>${esc(lr.race_name)}</span>` : ""}</div>
  </div>`;
}

function tile(cls, label, value, small) {
  return `<div class="tile ${cls}"><span class="tl">${esc(label)}</span><b>${value}</b>${small ? `<small>${small}</small>` : ""}</div>`;
}

function tilesHtml(r) {
  const ch = r.changes || {};
  const tiles = [];

  /* trip */
  const t = ch.trip || {};
  if (!t.unavailable && t.direction) {
    if (t.direction === "drop") {
      tiles.push(tile("good", "Trip", `−${fmtF(t.drop_f)}f`,
        `${esc(t.last || "")} → ${esc(t.today || "")} · dropped in trip`));
    } else if (t.direction === "up") {
      tiles.push(tile("warn", "Trip", `+${fmtF(Math.abs(t.delta_f))}f`,
        `${esc(t.last || "")} → ${esc(t.today || "")} · stepped up (0 pts)`));
    } else {
      tiles.push(tile("", "Trip", "Same trip", `${esc(t.today || t.last || "")} · no change`));
    }
  } else {
    tiles.push(tile("na", "Trip", "n/a", esc(t.label || "Trip comparison unavailable")));
  }

  /* claim */
  const c = ch.claim || {};
  if (c.unavailable) {
    tiles.push(tile("na", "Jockey claim", "n/a", esc(c.label || "Allowance unavailable")));
  } else {
    const delta = num(c.delta);
    let cls = "";
    let sub = "";
    if (delta > 0) { cls = "good"; sub = `${signed(delta)}lb more than last time (${c.last}lb)`; }
    else if (delta < 0) { cls = "bad"; sub = `${signed(delta)}lb vs last time (${c.last}lb)`; }
    else if (num(c.today) > 0) { cls = "warn"; sub = `Keeps ${c.today}lb claim (last time too)`; }
    else { sub = "No allowance either run"; }
    const val = num(c.today) > 0 ? `${c.today}lb` : "No claim";
    tiles.push(tile(cls, "Jockey claim", val, sub));
  }

  /* weight */
  const w = ch.weight || {};
  if (w.unavailable) {
    tiles.push(tile("na", "Weight", "n/a", esc(w.label || "Weight unavailable")));
  } else {
    const wd = num(w.delta_lbs);
    let cls = "";
    if (wd <= -2) cls = "good"; else if (wd >= 3) cls = "bad";
    const sub = wd === 0 ? `Last run: ${esc(w.last)} · same` :
      `Last run: ${esc(w.last)} · ${Math.abs(wd)}lb ${wd < 0 ? "lighter" : "heavier"}`;
    tiles.push(tile(cls, "Weight", esc(w.today || "—"), sub));
  }

  /* class */
  const cl = ch.class || {};
  if (cl.unavailable) {
    tiles.push(tile("na", "Class", "n/a", esc(cl.label || "Class unavailable")));
  } else {
    const cd = num(cl.delta);
    const cls = cd < 0 ? "good" : cd > 0 ? "bad" : "";
    const sub = cd < 0 ? `Down from Cl${esc(cl.last)}` : cd > 0 ? `Up from Cl${esc(cl.last)}` : "Same class";
    tiles.push(tile(cls, "Class", `Cl${esc(cl.today)}`, sub));
  }

  /* mark */
  const m = ch.mark || {};
  if (m.unavailable) {
    tiles.push(tile("na", "Handicap mark", "n/a", esc(m.label || "Mark unavailable")));
  } else {
    const md = num(m.delta);
    const cls = md <= -1 ? "good" : md >= 3 ? "bad" : "";
    const sub = md === 0 ? "Unchanged from last run" : `${signed(md)}lb vs last run (was ${esc(m.last)})`;
    tiles.push(tile(cls, "Handicap mark", `OR ${esc(m.today)}`, sub));
  }
  return `<div class="tiles">${tiles.join("")}</div>`;
}

function metaHtml(r) {
  const h = r.history || {};
  const track = [];
  if (num(h.course_distance_wins)) track.push(`C&D ×${h.course_distance_wins}`);
  if (num(h.course_wins)) track.push(`Course ×${h.course_wins}`);
  if (num(h.distance_wins)) track.push(`Trip ×${h.distance_wins}`);
  const items = [
    ["Form", r.form || "—"],
    ["Days since run", r.days != null ? `${r.days}d` : "—"],
    ["Draw", r.draw || "—"],
    ["Age", r.age || "—"],
    ["Weight", r.weight || "—"],
    ["OR", r.official_rating != null ? r.official_rating : "—"],
    ["Headgear", (r.headgear && r.headgear.length) ? r.headgear.join(", ") : "None"],
    ["Trainer", r.trainer || "—"],
    ["Jockey", r.jockey ? `${r.jockey}${r.jockey_claim ? ` (${r.jockey_claim}lb)` : ""}` : "—"],
    ["Track/trip wins", track.length ? track.join(" · ") : "None"],
  ];
  if (num(r.timeform_stars)) items.push(["Timeform stars", "★".repeat(num(r.timeform_stars))]);
  return items.map(([k, v]) => `<span class="metaitem"><b>${esc(k)}</b> ${esc(v)}</span>`).join("");
}

function whyHtml(factors) {
  if (!factors || !factors.length) {
    return `<li class="witem"><span class="wdetail">No scoring triggers — a thin improver case.</span></li>`;
  }
  return factors.map((f) =>
    `<li class="witem"><span class="wpts ${num(f.points) > 0 ? "pos" : "neg"}">${signed(f.points)}</span>` +
    `<span><span class="wlabel">${esc(f.label)}</span>${f.detail ? ` <span class="wdetail">— ${esc(f.detail)}</span>` : ""}</span></li>`
  ).join("");
}

function runnerHtml(race, r) {
  const key = keyOf(race, r);
  const isOpen = state.open.has(key);
  const grade = r.grade || "thin";
  const claimHtml = num(r.jockey_claim) ? `<span class="claim">${r.jockey_claim}lb claim</span>` : "";
  const resultHtml = r.today_result ? `<span class="resultpill">${esc(r.today_result)}</span>` : "";
  const todayNote = r.commentary
    ? `<div class="todaynote"><b>Today’s card comment</b>${esc(r.commentary)}</div>` : "";
  return `<article class="runner grade-${esc(grade)} ${r.flagged ? "flagged" : ""} ${isOpen ? "open" : ""}" id="runner-${esc(race.race_id)}-${esc(r.slug)}" data-key="${esc(key)}">
    <button class="runner-main" type="button" aria-expanded="${isOpen ? "true" : "false"}" data-key="${esc(key)}">
      <div class="scorebox"><b>${num(r.score)}</b><span>pts</span></div>
      <div class="who">
        <div class="hrow">
          <span class="cloth">${r.cloth || "–"}</span>
          <h4 class="hname">${esc(r.horse)}</h4>
          <span class="grade ${esc(grade)}">${esc(r.grade_label || "Thin case")}</span>
          ${resultHtml}
        </div>
        <div class="rsub">
          <span>${esc(r.jockey || "—")}</span>${claimHtml}
          <span class="sep">·</span><span>${esc(r.trainer || "—")}</span>
          <span class="sep">·</span><span class="odds">${esc(r.odds || "—")}</span>
          <span class="sep">·</span><span>${r.days != null ? `${esc(r.days)}d` : "—"}</span>
        </div>
        <div class="rchips">${factorChips(r.factors, 4)}</div>
      </div>
      <div class="chev" aria-hidden="true">⌄</div>
    </button>
    <div class="runner-detail"${isOpen ? "" : " hidden"}>
      <div class="detail-inner">
        ${quoteHtml(r)}
        ${tilesHtml(r)}
        <div class="why">
          <h5>Why this score</h5>
          <ul class="wlist">${whyHtml(r.factors)}</ul>
        </div>
        ${todayNote}
        <div class="metagrid">${metaHtml(r)}</div>
      </div>
    </div>
  </article>`;
}

/* --------------------------------------------------------------- races */
function matchQuery(race, r, tokens) {
  if (!tokens.length) return true;
  const hay = [r.horse, r.jockey, r.trainer, r.odds, race.name, race.meeting]
    .join(" ").toLowerCase();
  return tokens.every((t) => hay.includes(t));
}

function raceHtml(race) {
  const tokens = state.query.trim().toLowerCase().split(/\s+/).filter(Boolean);
  let rows = [];
  for (const r of race.runners) {
    const ok = matchQuery(race, r, tokens) && (!state.onlyFlagged || r.flagged);
    if (ok) rows.push(r);
  }
  const visibleCount = rows.length;
  let body = rows.map((r) => runnerHtml(race, r)).join("");
  if (!visibleCount) {
    if (state.onlyFlagged && !race.flagged_count) {
      body = `<div class="noflag"><b>No improver flagged in this race.</b> Best case: ${esc(race.top_horse)} · ${num(race.top_score)} pts (${esc(race.top_grade_label)}). ` +
        `<button class="linkbtn" data-showall="${esc(race.race_id)}">Show all ${num(race.runners_total)} runners</button></div>`;
    } else {
      body = `<div class="noflag">No runners match your filters in this race.</div>`;
    }
  } else if (!race.flagged_count && !state.onlyFlagged && !tokens.length) {
    body += `<div class="noflag"><b>No runner cleared the 18-point bar.</b> Best case shown: ${esc(race.top_horse)} · ${num(race.top_score)} pts (${esc(race.top_grade_label)}). The race is listed with all runners, not forced into a selection.</div>`;
  }

  const flagBadge = race.flagged_count
    ? `<span class="flagbadge">↑ ${race.flagged_count} flagged</span>`
    : `<span class="flagbadge none">No improver flagged</span>`;
  const bestLine = race.flagged_count
    ? `<span class="bestline">Best: <b>${esc(race.top_horse)}</b> · ${num(race.top_score)} pts</span>`
    : `<span class="bestline">Best: <b>${esc(race.top_horse)}</b> · ${num(race.top_score)} pts (${esc(race.top_grade_label)})</span>`;

  const verdict = race.verdict
    ? `<p class="verdict"><span class="verdict-label">Verdict</span>${esc(race.verdict)}</p>`
    : "";
  const nr = (race.non_runners || []).length
    ? `<div class="nrline"><b>Non-runners:</b> ${esc(race.non_runners.join(", "))} — excluded before scoring.</div>`
    : "";
  const metaBits = [
    esc(race.meeting),
    esc(race.distance),
    race.class ? `Class ${esc(race.class)}` : "",
    race.age ? esc(race.age) : "",
    race.going ? esc(race.going) : "",
    `${num(race.runners_total)} declared`,
  ].filter(Boolean);

  return `<section class="race" id="race-${esc(race.race_id)}">
    <div class="race-head">
      <div class="race-time">${esc(race.time)}</div>
      <div class="race-info">
        <h3 class="race-name">${esc(race.name)}</h3>
        <div class="race-meta">${metaBits.join(`<span class="dot">·</span>`)}</div>
      </div>
      <div class="race-side">${flagBadge}${bestLine}</div>
    </div>
    ${verdict}
    ${nr}
    <div class="runners">${body}</div>
  </section>`;
}

function renderRaces() {
  const day = state.day;
  const el = $("#races");
  if (!day) { el.innerHTML = `<div class="empty">No day loaded.</div>`; return; }
  if (!day.races || !day.races.length) {
    el.innerHTML = `<div class="empty">No all-weather handicaps found for this day.</div>`;
    return;
  }
  el.innerHTML = day.races.map(raceHtml).join("");
}

/* --------------------------------------------------------------- radar */
function renderRadar() {
  const day = state.day;
  const el = $("#radarList");
  if (!day) { el.innerHTML = ""; return; }
  $("#radarTitle").textContent = `Probable improvers — ${shortDate(day.date)}`;
  let list = day.leaders || [];
  const allCount = list.length;
  if (state.radarGrade === "live") list = list.filter((r) => r.grade === "strong" || r.grade === "live");
  else if (state.radarGrade === "radar") list = list.filter((r) => r.grade === "radar");
  $("#radarSub").textContent =
    `${list.length === allCount ? `All ${allCount}` : `${list.length} of ${allCount}`} flagged runner${allCount === 1 ? "" : "s"} ` +
    `· minimum 18 points · sorted by score`;
  document.querySelectorAll("#radarFilters .fchip").forEach((b) => {
    const on = b.dataset.grade === state.radarGrade;
    b.classList.toggle("on", on);
    b.setAttribute("aria-pressed", on ? "true" : "false");
  });
  if (!list.length) {
    el.innerHTML = `<div class="empty">${allCount ? "No runners in this grade band." : "No runner cleared the 18-point improver bar on this day."}</div>`;
    return;
  }
  el.innerHTML = list.map((r, i) => {
    const lr = r.last_run || {};
    const quote = lr.comment
      ? `<p class="radar-quote">“${esc(lr.comment)}”</p>` : "";
    const claim = num(r.jockey_claim) ? ` (${r.jockey_claim}lb)` : "";
    const result = r.today_result ? `<span class="resultpill">${esc(r.today_result)}</span>` : "";
    return `<article class="radar-card grade-${esc(r.grade)}">
      <div class="radar-rank">${i + 1}</div>
      <div class="radar-main">
        <div class="radar-title">
          <h3>${esc(r.horse)}</h3>
          <span class="grade ${esc(r.grade)}">${esc(r.grade_label)}</span>
          ${result}
        </div>
        <div class="radar-race">${esc(r.time)} ${esc(r.meeting)} · ${esc(r.race_name)} · ${esc(r.distance)}${r.class ? ` · Cl${esc(r.class)}` : ""}</div>
        ${quote}
        <div class="radar-factors">${factorChips(r.factors, 5)}</div>
      </div>
      <div class="radar-side">
        <div class="radar-score">${num(r.score)}<small>pts</small></div>
        <div class="radar-odds">${esc(r.odds || "—")}</div>
        <div class="radar-meta">${esc(r.jockey || "—")}${esc(claim)} · ${esc(r.trainer || "—")}</div>
        <button class="linkbtn" type="button" data-jump="${esc(r.race_id)}|${esc(r.slug)}">Open in card →</button>
      </div>
    </article>`;
  }).join("");
}

/* --------------------------------------------------------------- state */
function renderAll() {
  if (!state.day) return;
  renderDateNav();
  renderHero();
  renderSummary();
  renderRaceJump();
  renderRaces();
  renderRadar();
  $("#stamp").textContent =
    `${state.day.date_long || state.day.date} · data built ${shortTs(state.day.generated_at)} · source: Sporting Life racecards via ult_store`;
}

async function selectDay(dstr, opts = {}) {
  if (!dstr) return;
  state.loading = true;
  try {
    const day = await loadDay(dstr);
    state.current = dstr;
    state.day = day;
    state.query = "";
    state.onlyFlagged = false;
    state.radarGrade = "all";
    state.open.clear();
    const search = $("#search");
    if (search) search.value = "";
    $("#onlyFlagged").setAttribute("aria-pressed", "false");
    if (!opts.keepTab) setTab("day", true);
    renderAll();
    const url = new URL(window.location.href);
    if (day.date === (state.idx && state.idx.latest)) url.searchParams.delete("date");
    else url.searchParams.set("date", dstr);
    window.history.replaceState(null, "", url);
  } catch (err) {
    $("#races").innerHTML = `<div class="empty">Could not load ${esc(dstr)}.<br><small>${esc(err.message || err)}</small></div>`;
  } finally {
    state.loading = false;
  }
}

function setTab(name, silent = false) {
  state.tab = name;
  document.querySelectorAll(".tab").forEach((b) => {
    const on = b.dataset.tab === name;
    b.classList.toggle("on", on);
    b.setAttribute("aria-selected", on ? "true" : "false");
  });
  document.querySelectorAll(".tabpane").forEach((p) => {
    p.hidden = p.id !== `tab-${name}`;
  });
  if (name === "radar") renderRadar();
  if (!silent) window.scrollTo({top: 0, behavior: "smooth"});
}

function openRunnerKey(key, scroll = true) {
  state.open.add(key);
  const el = document.querySelector(`.runner[data-key="${CSS.escape(key)}"]`);
  if (el) {
    el.classList.add("open");
    const btn = el.querySelector(".runner-main");
    const detail = el.querySelector(".runner-detail");
    if (btn) btn.setAttribute("aria-expanded", "true");
    if (detail) detail.hidden = false;
    if (scroll) {
      setTimeout(() => {
        el.scrollIntoView({behavior: "smooth", block: "center"});
        el.classList.remove("flash");
        void el.offsetWidth;
        el.classList.add("flash");
      }, 60);
    }
  }
  return el;
}

async function jumpToRunner(dateStr, raceId, slug) {
  const target = slug || "";
  if (dateStr && dateStr !== state.current) {
    if (!(state.idx.days || []).some((d) => d.date === dateStr)) return;
    await selectDay(dateStr, {keepTab: true});
  }
  if (!state.day) return;
  if (state.query || state.onlyFlagged) {
    state.query = "";
    state.onlyFlagged = false;
    $("#search").value = "";
    $("#onlyFlagged").setAttribute("aria-pressed", "false");
  }
  const key = `${raceId}:${target}`;
  if (!document.querySelector(`.runner[data-key="${CSS.escape(key)}"]`)) renderRaces();
  setTab("day", true);
  openRunnerKey(key, true);
}

/* ---------------------------------------------------------------- init */
function wireEvents() {
  document.querySelectorAll(".tab").forEach((b) =>
    b.addEventListener("click", () => setTab(b.dataset.tab)));

  $("#search").addEventListener("input", (e) => {
    state.query = e.target.value;
    renderRaces();
  });

  $("#onlyFlagged").addEventListener("click", () => {
    state.onlyFlagged = !state.onlyFlagged;
    $("#onlyFlagged").setAttribute("aria-pressed", state.onlyFlagged ? "true" : "false");
    renderRaces();
  });

  $("#races").addEventListener("click", (e) => {
    const showAll = e.target.closest("[data-showall]");
    if (showAll) {
      state.onlyFlagged = false;
      $("#onlyFlagged").setAttribute("aria-pressed", "false");
      renderRaces();
      return;
    }
    const btn = e.target.closest(".runner-main");
    if (!btn) return;
    const key = btn.dataset.key;
    const runner = btn.closest(".runner");
    if (!runner) return;
    const detail = runner.querySelector(".runner-detail");
    const open = !runner.classList.contains("open");
    runner.classList.toggle("open", open);
    btn.setAttribute("aria-expanded", open ? "true" : "false");
    if (detail) detail.hidden = !open;
    if (open) state.open.add(key); else state.open.delete(key);
  });

  $("#raceJump").addEventListener("click", (e) => {
    const b = e.target.closest("[data-scroll]");
    if (!b) return;
    const el = document.getElementById(b.dataset.scroll);
    if (el) el.scrollIntoView({behavior: "smooth", block: "start"});
  });

  const jumpHandler = (e) => {
    const b = e.target.closest("[data-jump]");
    if (!b) return;
    const [raceId, slug] = b.dataset.jump.split("|");
    jumpToRunner(null, raceId, slug);
  };
  $("#radarList").addEventListener("click", jumpHandler);
  $("#topCall").addEventListener("click", jumpHandler);

  $("#radarFilters").addEventListener("click", (e) => {
    const b = e.target.closest(".fchip");
    if (!b) return;
    state.radarGrade = b.dataset.grade || "all";
    renderRadar();
  });

  $("#exampleBtn").addEventListener("click", () => {
    jumpToRunner("2026-12-26", "955236", "clarissa-eclipse");
  });

  $("#reloadBtn").addEventListener("click", () => window.location.reload());

  window.addEventListener("offline", () => { $("#offlineBanner").hidden = false; });
  window.addEventListener("online", () => { $("#offlineBanner").hidden = true; });
}

async function init() {
  wireEvents();
  if (!navigator.onLine) $("#offlineBanner").hidden = false;
  try {
    state.idx = await getJson("data/index.json");
  } catch (err) {
    $("#heroTitle").textContent = "Data unavailable";
    $("#heroSub").textContent = "Could not load data/index.json. Run aw_improvers.py to build a day first.";
    $("#races").innerHTML = `<div class="empty">No data found. Build a day with <code>python3 ~/racing-scripts/aw_improvers.py</code>.</div>`;
    return;
  }
  const wanted = new URLSearchParams(window.location.search).get("date");
  const available = (state.idx.days || []).map((d) => d.date);
  const start = (wanted && available.includes(wanted)) ? wanted : state.idx.latest;
  if (!start) {
    $("#heroTitle").textContent = "No days built yet";
    $("#races").innerHTML = `<div class="empty">Run <code>aw_improvers.py</code> to build a day.</div>`;
    return;
  }
  await selectDay(start, {keepTab: true});
  wireInstall();
}

/* hidden install prompt */
function wireInstall() {
  let deferred = null;
  const btn = $("#installBtn");
  window.addEventListener("beforeinstallprompt", (e) => {
    e.preventDefault();
    deferred = e;
    btn.hidden = false;
  });
  btn.addEventListener("click", async () => {
    if (!deferred) { $("#installBanner").hidden = false; return; }
    deferred.prompt();
    await deferred.userChoice;
    deferred = null;
    btn.hidden = true;
  });
  window.addEventListener("appinstalled", () => { btn.hidden = true; });
}

if ("serviceWorker" in navigator) {
  window.addEventListener("load", () => {
    navigator.serviceWorker.register("sw.js").catch(() => {});
  });
}
init();
