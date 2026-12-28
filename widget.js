// Redewendung des Tages: Lock Screen and Home Screen widget, daily reminders.
// Run it once in Scriptable, then add the widget. It keeps its data on the phone.
const BASE = "@BASE@";
const HOURS = { m: 9, q: 21 };   // time of the reminders: new phrase, quiz
const AHEAD = 28;                // days of reminders set in advance (the iPhone keeps 64 at most)

const fm = FileManager.local();
const DATA = fm.joinPath(fm.documentsDirectory(), "redewendung-data.json");
const PLANNED = fm.joinPath(fm.documentsDirectory(), "redewendung-reminders.json");
const readJson = p => { try { return fm.fileExists(p) ? JSON.parse(fm.readString(p)) : null; } catch (e) { return null; } };
const iso = d => d.getFullYear() + "-" + String(d.getMonth() + 1).padStart(2, "0") + "-" + String(d.getDate()).padStart(2, "0");
const plus = (d, n) => new Date(d.getFullYear(), d.getMonth(), d.getDate() + n);
const dayNo = s => { const [y, m, d] = s.split("-").map(Number); return Math.round(Date.UTC(y, m - 1, d) / 864e5); };

async function getData() {
  const old = readJson(DATA);
  if (old && old.got === iso(new Date())) return old;
  try {
    const r = new Request(BASE + "widget.json");
    r.timeoutInterval = 8;
    const d = await r.loadJSON();
    if (!Array.isArray(d.items) || !d.items.length || !Array.isArray(d.plan)) throw new Error("no data");
    d.got = iso(new Date());
    fm.writeString(DATA, JSON.stringify(d));
    return d;
  } catch (e) { return old; }
}

// The phrase of a date: from the days already fixed, else from the plan. After its end the plan starts again.
function entry(data, date) {
  const n = dayNo(date) - dayNo(data.start);
  const i = data.days[date] ?? (n >= 0 && data.plan.length ? data.plan[n % data.plan.length] : null);
  const x = i == null ? null : data.items[i];
  return x ? { text: x[0], s: x[1], line: x[2], de: x[3], en: x[4], ex: x[5], exEn: x[6], sit: x[7] } : null;
}

const own = q => { const u = URLScheme.forRunningScript(); return q ? u + (u.includes("?") ? "&" : "?") + q : u; };

async function remind(data) {
  const now = new Date(), known = readJson(PLANNED) || {}, next = {};
  for (let i = 0; i < AHEAD; i++) for (const k of ["m", "q"]) {
    const day = plus(now, i), date = iso(day), x = entry(data, date);
    const at = new Date(day.getFullYear(), day.getMonth(), day.getDate(), HOURS[k], 0, 0);
    if (!x || at <= now) continue;
    const id = "rdt-" + k + "-" + date;
    const title = k === "m" ? x.text : "Quiz: Was sagst du?";
    const body = k === "m" ? x.de : x.sit;
    next[id] = HOURS[k] + "|" + title + "|" + body;
    if (known[id] === next[id]) continue;
    const n = new Notification();
    n.identifier = id; n.threadIdentifier = "redewendung"; n.title = title; n.body = body; n.sound = "default";
    n.openURL = own(k === "q" ? "quiz=1" : "");
    n.setTriggerDate(at);
    await n.schedule();
  }
  const last = "rdt-end", end = plus(now, AHEAD), n = new Notification();
  n.identifier = last; n.threadIdentifier = "redewendung"; n.title = "Erinnerungen verlängern";
  n.body = "Tippe hier, dann kommen die nächsten vier Wochen."; n.sound = "default"; n.openURL = own("");
  n.setTriggerDate(new Date(end.getFullYear(), end.getMonth(), end.getDate(), HOURS.m, 0, 0));
  await n.schedule();
  fm.writeString(PLANNED, JSON.stringify(next));
}

function build(x, family) {
  const w = new ListWidget();
  const now = new Date();
  w.refreshAfterDate = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1, 0, 1);
  const put = (s, font, lines, o = {}) => { const t = w.addText(s); t.font = font; t.lineLimit = lines; t.minimumScaleFactor = o.scale || 0.8; if (o.color) t.textColor = o.color; if (o.soft) t.textOpacity = o.soft; return t; };
  if (family === "accessoryInline") { put(x ? x.line : "Redewendung", Font.body(), 1); return w; }
  if (family === "accessoryCircular") {
    w.addAccessoryWidgetBackground = true;
    const a = put("„“", Font.boldSystemFont(22), 1), b = put(now.toLocaleDateString("de-DE", { weekday: "short" }), Font.semiboldSystemFont(12), 1);
    a.centerAlignText(); b.centerAlignText(); return w;
  }
  if (family === "accessoryRectangular") {
    if (!x) { put("Redewendung", Font.semiboldSystemFont(15), 1); put("Skript einmal öffnen", Font.systemFont(13), 1); return w; }
    const long = x.text.length > 20;
    put(x.text, Font.boldSystemFont(16), long ? 2 : 1, { scale: 0.75 });
    put(x.s, Font.systemFont(14), long ? 1 : 2, { soft: 0.8 });
    return w;
  }
  const g = new LinearGradient();
  g.colors = [new Color("#33445a"), new Color("#14171d")]; g.locations = [0, 1]; w.backgroundGradient = g;
  const white = Color.white(), big = family !== "small" && family;
  if (!x) { put("Redewendung", Font.boldSystemFont(18), 1, { color: white }); put("Skript einmal öffnen", Font.systemFont(14), 2, { color: white }); return w; }
  put(x.text, Font.heavySystemFont(big ? 24 : 20), big ? 2 : 4, { color: white, scale: 0.6 });
  w.addSpacer(6);
  put(x.s, Font.systemFont(14), 2, { color: white, soft: 0.85 });
  if (big) { w.addSpacer(8); put(x.ex, Font.mediumSystemFont(14), 3, { color: white }); if (family !== "medium") { w.addSpacer(6); put(x.de, Font.systemFont(14), 4, { color: white, soft: 0.85 }); } }
  return w;
}

const esc = s => String(s).replace(/[&<>"]/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]);
const card = (x, quiz) => `<!DOCTYPE html><html lang="de"><meta name="viewport" content="width=device-width,initial-scale=1"><style>
:root{color-scheme:light dark}body{margin:0;min-height:100vh;box-sizing:border-box;padding:32px 24px;font:19px/1.45 -apple-system,sans-serif;background:light-dark(#e6ebf0,#0d0f13);color:light-dark(#111,#f4f4f2)}
h1{font-size:44px;line-height:1;letter-spacing:-.03em;margin:0 0 20px;overflow-wrap:break-word}p{margin:0 0 6px}.en{color:light-dark(#434348,#c9c9ce);font-size:17px;margin-bottom:22px}summary{font-weight:700;padding:14px 0}
</style>${quiz ? `<p class="en">Was sagst du in dieser Situation?</p><p style="font-size:24px;font-weight:600">${esc(x.sit)}</p><details><summary>Lösung zeigen</summary>` : ""}
<h1>${esc(x.text)}</h1><p>${esc(x.de)}</p><p class="en">${esc(x.en)}</p><p><b>${esc(x.ex)}</b></p><p class="en">${esc(x.exEn)}</p>${quiz ? "</details>" : ""}
<p class="en">Mehr Beispiele und das ganze Quiz findest du in der App auf dem Home-Bildschirm.</p></html>`;

const data = await getData();
const today = data && entry(data, iso(new Date()));
if (config.runsInWidget) {
  Script.setWidget(build(today, config.widgetFamily));
  if (data) try { await remind(data); } catch (e) {}   // tops up the reminders while the widget refreshes
} else if (!data) {
  const a = new Alert(); a.title = "Keine Verbindung"; a.message = "Beim ersten Start braucht das Skript Internet. Versuch es gleich noch einmal."; a.addAction("OK"); await a.present();
} else {
  let ok = true;
  try { await remind(data); } catch (e) { ok = false; }
  if (!ok) { const a = new Alert(); a.title = "Keine Erinnerungen"; a.message = "Erlaube Scriptable Mitteilungen in den iPhone-Einstellungen und starte das Skript noch einmal."; a.addAction("OK"); await a.present(); }
  if (today) { const v = new WebView(); await v.loadHTML(card(today, !!args.queryParameters.quiz)); await v.present(); }
}
Script.complete();
