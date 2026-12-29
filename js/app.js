"use strict";

/* ------------------------------------------------------------------ */
/*  Config                                                             */
/* ------------------------------------------------------------------ */
const PARTS = ["Chest", "Back", "Legs", "Shoulders", "Arms", "Core", "Cardio"];

// Ideas shown before you've logged an exercise yourself, per language.
// Body parts are stored by their English key and only translated on screen.
const STARTERS = {
  en: {
    Chest: ["Bench press", "Incline dumbbell press", "Chest fly", "Push-ups", "Dips", "Chest press machine", "Pec deck", "Cable crossover"],
    Back: ["Deadlift", "Pull-ups", "Barbell row", "Lat pulldown", "Seated cable row", "Assisted pull-up", "T-bar row", "Back extension", "TRX row"],
    Legs: ["Squat", "Leg press", "Romanian deadlift", "Lunges", "Leg curl", "Leg extension", "Calf raise", "Hack squat", "Smith machine squat", "Hip thrust", "Abductor machine", "Adductor machine", "Cable glute kickback"],
    Shoulders: ["Overhead press", "Lateral raise", "Rear delt fly", "Face pull", "Shoulder press machine", "Cable lateral raise", "Shrugs"],
    Arms: ["Biceps curl", "Hammer curl", "Triceps pushdown", "Skull crusher", "Preacher curl", "Cable curl", "Overhead triceps extension", "Dip machine"],
    Core: ["Plank", "Hanging leg raise", "Cable crunch", "Russian twist", "Ab crunch machine", "Cable woodchop", "Ab wheel"],
    Cardio: ["Running", "Treadmill", "Bike", "Rowing", "Cross trainer", "Stair climber", "Jump rope"],
  },
  fr: {
    Chest: ["Développé couché", "Développé incliné haltères", "Écarté", "Pompes", "Dips", "Presse pectoraux machine", "Pec deck", "Écarté poulie vis-à-vis"],
    Back: ["Soulevé de terre", "Tractions", "Rowing barre", "Tirage vertical", "Tirage horizontal", "Tractions assistées", "Rowing T-bar", "Extension lombaire", "Rowing TRX"],
    Legs: ["Squat", "Presse à cuisses", "Soulevé de terre jambes tendues", "Fentes", "Leg curl", "Leg extension", "Mollets", "Hack squat", "Squat à la Smith machine", "Hip thrust", "Machine abducteurs", "Machine adducteurs", "Kickback fessiers à la poulie"],
    Shoulders: ["Développé militaire", "Élévations latérales", "Oiseau", "Face pull", "Presse épaules machine", "Élévations latérales à la poulie", "Shrugs"],
    Arms: ["Curl biceps", "Curl marteau", "Extension triceps poulie", "Barre au front", "Curl pupitre", "Curl à la poulie", "Extension triceps au-dessus de la tête", "Dips à la machine"],
    Core: ["Gainage", "Relevé de jambes suspendu", "Crunch à la poulie", "Russian twist", "Machine à abdos", "Bûcheron à la poulie", "Roue abdominale"],
    Cardio: ["Course à pied", "Tapis de course", "Vélo", "Rameur", "Vélo elliptique", "Simulateur d'escalier", "Corde à sauter"],
  },
};

// Exercises measured in time, not reps: everything in Cardio, plus these.
const TIMED = new Set(["plank", "gainage"]);

// Two kinds of exercise. "reps": weight × reps × sets with rest between.
// "time": a duration, plus a distance and/or a machine level if you want them.
const DEFAULTS = { kg: 20, reps: 10, sets: 3, rest: 90, time: 600, km: 0, level: 0 };

// Weights are stored in kg and shown in your unit. Weight always moves in one step:
// 1 kg or 2.5 lb. The starting weight follows the body part: a curl starts light, a squat heavy.
// The rep range to work in: start at LOW, and once every set reaches TOP it's time
// for more weight (GO_UP, per body-part scale) and back to LOW.
const LOW = 8, TOP = 12;
const GO_UP = { kg: { small: 1, mid: 2.5, big: 5 }, lb: { small: 2.5, mid: 5, big: 10 } };

const LB = 0.45359237;
const WSCALE = {
  kg: { small: { step: 1, def: 8 }, mid: { step: 1, def: 20 }, big: { step: 1, def: 40 } },
  lb: { small: { step: 2.5, def: 15 }, mid: { step: 2.5, def: 45 }, big: { step: 2.5, def: 90 } },
};
const PART_SCALE = { Arms: "small", Shoulders: "small", Core: "small", Chest: "mid", Back: "mid", Legs: "big" };

// The wheel: `per` steps make one full turn, so every step is 360/per degrees.
const FIELDS = {
  kg: { per: 20, min: 0 },                           // step: see WSCALE
  reps: { step: 1, per: 20, min: 1, max: 100 },      // 20 reps per turn
  sets: { step: 1, per: 10, min: 1, max: 20 },       // 10 sets per turn
  rest: { step: 15, per: 20, min: 0, max: 900 },     // 5 min per turn
  time: { step: 15, per: 24, min: 15, max: 10800 },  // 6 min per turn
  km: { step: 0.5, per: 20, min: 0, max: 200 },      // 10 km per turn, 0 = not tracked
  level: { step: 1, per: 20, min: 0, max: 30 },      // 0 = not tracked
};
const ORDER = { reps: ["kg", "reps", "sets", "rest"], time: ["time", "km", "level"] };
const PRESETS = {
  reps: [5, 6, 8, 10, 12, 15],
  sets: [2, 3, 4, 5],
  rest: [45, 60, 90, 120, 180],
  time: [60, 300, 600, 1200, 1800, 2700],
  km: [0, 1, 2, 5, 10],
  level: [0, 4, 6, 8, 10, 12],
};

// Ready-made trainings, offered when you create one. Weights you've already used
// are filled in. Exercises sharing a `g` alternate set by set (see `grp` below).
// n: name, note: keep it to one glance. days: 0 = Sunday … 6 = Saturday; on an
// exercise, the only days of its training it's done. quick: nothing to log, just tick it.
const READY = [
  {
    name: { en: "Gym 40 min", fr: "Salle 40 min" }, days: [1, 4],
    items: [
      { n: { en: "Warm-up", fr: "Échauffement" }, p: ["Cardio"], time: 300,
        note: { en: "Easy cardio. Then 1-2 light sets: press and pulldown.", fr: "Cardio facile. Puis 1-2 séries légères : presse et tirage." } },
      { n: { en: "Chest press machine", fr: "Presse pectoraux machine" }, p: ["Chest"], sets: 3, rest: 120,
        note: { en: "Stop just in front of the chest. First 2 weeks: 3+ reps spare.", fr: "Stop juste devant la poitrine. 2 premières semaines : garde 3+ rép." } },
      { n: { en: "Seated cable row", fr: "Tirage horizontal" }, p: ["Back"], sets: 3, rest: 90,
        note: { en: "Handle to belly, squeeze 1 s.", fr: "Poignée au ventre, serre 1 s." } },
      { n: { en: "Lat pulldown", fr: "Tirage vertical" }, p: ["Back"], sets: 3, rest: 90,
        note: { en: "Bar in front, hold 1 s. First 2 weeks: 3+ reps spare.", fr: "Barre devant, tiens 1 s. 2 premières semaines : garde 3+ rép." } },
      { n: { en: "Leg press", fr: "Presse à cuisses" }, p: ["Legs"], sets: 3, rest: 120, days: [4],
        note: { en: "Lower 2-3 s. Don't lock the knees.", fr: "Descends 2-3 s. Ne verrouille pas les genoux." } },
      { n: { en: "Biceps curl", fr: "Curl biceps" }, p: ["Arms"], sets: 3, rest: 60,
        note: { en: "Elbows still, squeeze 1 s at the top.", fr: "Coudes fixes, serre 1 s en haut." } },
      { n: { en: "Triceps pushdown", fr: "Extension triceps poulie" }, p: ["Arms"], sets: 3, rest: 60,
        note: { en: "Elbows at your sides, squeeze 1 s at the bottom.", fr: "Coudes au corps, serre 1 s en bas." } },
      { n: { en: "Cable crunch", fr: "Crunch à la poulie" }, p: ["Core"], sets: 3, rest: 60,
        note: { en: "Breathe out, hold 1 s at the bottom.", fr: "Souffle, tiens 1 s en bas." } },
    ],
  },
  {
    name: { en: "Speed run", fr: "Fractionné" }, days: [2], quick: true, items: [],
    note: { en: "5 × 500 m at 4:00/km, 2 min easy jog between", fr: "5 × 500 m à 4:00/km, 2 min de footing entre" },
  },
  {
    name: { en: "Easy run", fr: "Footing" }, days: [3], quick: true, items: [],
    note: { en: "Slow enough to talk", fr: "Assez lent pour parler" },
  },
  {
    name: { en: "Long run", fr: "Sortie longue" }, days: [0], quick: true, items: [],
    note: { en: "Easy, about 12 km", fr: "Facile, environ 12 km" },
  },
  {
    name: { en: "Home 12 min", fr: "Maison 12 min" }, days: [3, 5],
    items: [
      { n: { en: "Push-ups", fr: "Pompes" }, p: ["Chest"], bw: true, reps: 8, sets: 3, rest: 15, g: "a",
        note: { en: "Hands shoulder-width, table edge if needed. 2 reps spare.", fr: "Mains largeur d'épaules, sur une table si besoin. Garde 2 rép." } },
      { n: { en: "Reverse crunch", fr: "Crunch inversé" }, p: ["Core"], bw: true, reps: 10, sets: 3, rest: 15, g: "a",
        note: { en: "Hold 1 s at the top, lower 3 s.", fr: "Tiens 1 s en haut, descends 3 s." } },
      { n: { en: "Dead bug", fr: "Dead bug" }, p: ["Core"], bw: true, reps: 8, sets: 3, rest: 15, g: "a",
        note: { en: "8 per side. Hold 2 s, lower back flat.", fr: "8 par côté. Tiens 2 s, bas du dos à plat." } },
      { n: { en: "Close push-ups", fr: "Pompes serrées" }, p: ["Arms", "Chest"], bw: true, reps: 8, sets: 3, rest: 60, g: "a",
        note: { en: "Only if the shoulder is happy. 2 reps spare.", fr: "Seulement si l'épaule va bien. Garde 2 rép." } },
    ],
  },
];

// Every word on screen. A function takes the values it shows.
const NB = " "; // French puts a non-breaking space before ? ! :
const STR = {
  en: {
    locale: "en-GB", gym: "Gym", history: "History", settings: "Settings", back: "Back", remove: "Remove",
    type: "Type a value", kind: "Reps or time", edit: "Edit",
    newTr: "New training", training: "Training", addEx: "Add exercise", start: "Start", del: "Delete",
    minimize: "Back to trainings", overview: "All exercises", setDone: "Done", skip: "Skip", restGo: "Go!",
    finish: "Finish", exName: "Exercise name", next: "Next", save: "Save", cancel: "Cancel",
    f_kg: "kg", f_reps: "reps", f_sets: "sets", f_rest: "rest", f_time: "time", f_km: "km", f_level: "level",
    bw: "bodyweight", bwShort: "BW", off: "–",
    sound: "Click sound", awake: "Keep screen on",
    dataHint: "Stored on this phone only.", export: "Export", import: "Import", wipe: "Erase all data",
    nameTplPh: "e.g. Push day", undo: "Undo",
    all: "All", addPart: "+ body part",
    Chest: "Chest", Back: "Back", Legs: "Legs", Shoulders: "Shoulders", Arms: "Arms", Core: "Core", Cardio: "Cardio",
    best: "New best!", plus: (d) => "+" + d + " vs last", same: "Same as last time", last: (v) => "Last: " + v,
    lastChip: (v) => "Last " + v,
    deleted: (n) => "Deleted “" + n + "”", removed: (n) => "Removed " + n, added: (n) => "Added " + n,
    discarded: "Nothing done, workout discarded", saved: "Workout saved",
    finishFirst: "Finish the running workout first", empty: "Add an exercise first",
    noWorkouts: "No workouts yet.", wDeleted: "Workout deleted",
    replace: (n) => "Replace what's on this phone with this backup (" + n + " workouts)?",
    imported: "Backup imported", badBackup: "That isn't a Gym Log backup",
    wipeQ: "Erase every workout and training on this phone?", erased: "Erased", saveFail: "Couldn't save on this phone",
    total: "total", nEx: (n) => (n > 1 ? "exercises" : "exercise"),
    setOf: (i, n) => "Set " + i + "/" + n, nOfM: (i, n) => i + " / " + n, nSets: (n) => n + (n > 1 ? " sets" : " set"),
    keepQ: (n) => "Update “" + n + "” with today's changes?", keepYes: "Update plan", keepNo: "Just today",
    train: "Train", planMode: "Plan", planTr: "Plan a training", upNext: "Up next",
    nameQ: "Name your training", nameIdeas: ["Push", "Pull", "Legs", "Upper body", "Lower body", "Full body"],
    partsQ: (n) => "What does “" + n + "” work?", exists: (n) => "“" + n + "” already exists",
    later: "Do it later", skipEx: "Skip exercise", stopNow: "End now",
    skipped: (n) => "Skipped " + n, movedLater: (n) => n + " later", endedEarly: "Ended early",
    discard: "Throw away this workout", discardQ: "Throw away this workout? Nothing is saved.", thrown: "Workout thrown away",
    addNote: "+ note", notePh: "Seat 4, elbows in…", readyMade: "Ready-made",
    myWeek: "My week", weekSet: "Week set up", restDay: "Rest day", done: "Done", daysAria: "Training days",
    altWith: (n) => "Alternate with " + n, today: "Today", thisWeek: (n) => n + " this week", inRow: (n) => n + " days in a row",
    goUp: (v) => "12s done. Go up to " + v, moreReps: (n) => "+" + n + (n > 1 ? " reps" : " rep"),
  },
  fr: {
    locale: "fr-FR", gym: "Muscu", history: "Historique", settings: "Réglages", back: "Retour", remove: "Retirer",
    type: "Saisir une valeur", kind: "Répétitions ou durée", edit: "Modifier",
    newTr: "Nouvel entraînement", training: "Entraînement", addEx: "Ajouter un exercice", start: "Commencer", del: "Supprimer",
    minimize: "Retour aux entraînements", overview: "Tous les exercices", setDone: "Fait", skip: "Passer", restGo: "Go" + NB + "!",
    finish: "Terminer", exName: "Nom de l'exercice", next: "Suivant", save: "Enregistrer", cancel: "Annuler",
    f_kg: "kg", f_reps: "rép.", f_sets: "séries", f_rest: "repos", f_time: "durée", f_km: "km", f_level: "niveau",
    bw: "poids du corps", bwShort: "PDC", off: "–",
    sound: "Son de clic", awake: "Garder l'écran allumé",
    dataHint: "Stocké sur ce téléphone uniquement.", export: "Exporter", import: "Importer", wipe: "Tout effacer",
    nameTplPh: "ex. Haut du corps", undo: "Annuler",
    all: "Tout", addPart: "+ zone",
    Chest: "Pectoraux", Back: "Dos", Legs: "Jambes", Shoulders: "Épaules", Arms: "Bras", Core: "Abdos", Cardio: "Cardio",
    best: "Record" + NB + "!", plus: (d) => "+" + d + " vs la dernière fois", same: "Comme la dernière fois",
    last: (v) => "Dernière fois" + NB + ": " + v, lastChip: (v) => "Dernier " + v,
    deleted: (n) => "« " + n + " » supprimé", removed: (n) => n + " retiré", added: (n) => n + " ajouté",
    discarded: "Rien de fait, séance annulée", saved: "Séance enregistrée",
    finishFirst: "Termine d'abord la séance en cours", empty: "Ajoute d'abord un exercice",
    noWorkouts: "Aucune séance pour l'instant.", wDeleted: "Séance supprimée",
    replace: (n) => "Remplacer les données de ce téléphone par cette sauvegarde (" + n + " séances)" + NB + "?",
    imported: "Sauvegarde importée", badBackup: "Ce n'est pas une sauvegarde Gym Log",
    wipeQ: "Effacer toutes les séances et entraînements de ce téléphone" + NB + "?", erased: "Effacé", saveFail: "Impossible d'enregistrer sur ce téléphone",
    total: "au total", nEx: (n) => (n > 1 ? "exercices" : "exercice"),
    setOf: (i, n) => "Série " + i + "/" + n, nOfM: (i, n) => i + " / " + n, nSets: (n) => n + (n > 1 ? " séries" : " série"),
    keepQ: (n) => "Mettre à jour « " + n + " » avec les changements du jour" + NB + "?", keepYes: "Mettre à jour", keepNo: "Juste aujourd'hui",
    train: "S'entraîner", planMode: "Planifier", planTr: "Planifier un entraînement", upNext: "À suivre",
    nameQ: "Nomme ton entraînement", nameIdeas: ["Poussée", "Tirage", "Jambes", "Haut du corps", "Bas du corps", "Full body"],
    partsQ: (n) => "Que travaille « " + n + " »" + NB + "?", exists: (n) => "« " + n + " » existe déjà",
    later: "Plus tard", skipEx: "Passer l'exercice", stopNow: "Terminer maintenant",
    skipped: (n) => n + " passé", movedLater: (n) => n + " plus tard", endedEarly: "Terminée plus tôt",
    discard: "Jeter cette séance", discardQ: "Jeter cette séance" + NB + "? Rien n'est enregistré.", thrown: "Séance jetée",
    addNote: "+ note", notePh: "Siège 4, coudes serrés…", readyMade: "Prêts à l'emploi",
    myWeek: "Ma semaine", weekSet: "Semaine prête", restDay: "Jour de repos", done: "Fait", daysAria: "Jours d'entraînement",
    altWith: (n) => "Alterner avec " + n, today: "Aujourd'hui", thisWeek: (n) => n + " cette semaine", inRow: (n) => n + " jours de suite",
    goUp: (v) => "12 partout. Passe à " + v, moreReps: (n) => "+" + n + " rép.",
  },
};

const STORE = "gymlog.v1";

/* ------------------------------------------------------------------ */
/*  State (this phone only)                                            */
/* ------------------------------------------------------------------ */
// trainings: the plans, each { id, name, auto, items: [item], days, quick, note }.
//   days: weekdays you do it (0 = Sunday), quick: a run or the like, ticked in one tap.
//   auto: the name follows the body parts until you rename it.
// item: { id, name, part, parts, kind, kg, reps, sets, rest, time, km, level, note, grp }
//   parts: every body part it works, main one first; part is that main one.
//   days: the only days of its training it's done ([] = every time).
//   grp: exercises with the same grp alternate: a set of each in turn, each followed
//   by its own rest (0 = straight to the next one).
// active: the workout being done, or null. A copy of a training whose items also
//   carry done: [{ kg, reps, at }] (reps) or [{ time, km, level, at }] (time), plus
//   run: { acc, from } for the stopwatch of a timed exercise, and skipped: true
//   when you passed on it today.
// workouts: finished ones, newest last.
// ticks: { "2026-12-30": 1 }: days ticked by hand on the grid (physio…), or the ids of
//   the quick trainings done that day.
let state = load();

function blank() {
  const nl = navigator.language || "";
  const lang = /^fr/i.test(nl) ? "fr" : "en";
  const unit = /^en-(US|LR|MM)/i.test(nl) ? "lb" : "kg";
  return { trainings: [], workouts: [], ticks: {}, active: null, settings: { sound: true, awake: true, lang, unit, home: "train" } };
}

// Every body part an exercise works, main one first (older data has just `part`).
function partsOf(it) {
  const ps = Array.isArray(it.parts) && it.parts.length ? it.parts : it.part ? [it.part] : [];
  return ps.filter((p, i) => PARTS.includes(p) && ps.indexOf(p) === i);
}

function okDays(ds) { return Array.isArray(ds) ? [0, 1, 2, 3, 4, 5, 6].filter((d) => ds.includes(d)) : []; }

function normItem(it) {
  const kind = it.kind === "time" ? "time" : "reps";
  const parts = partsOf(it);
  return {
    id: it.id || uid(), name: it.name, part: parts[0] || "", parts, kind,
    kg: it.kg ?? DEFAULTS.kg, reps: it.reps ?? DEFAULTS.reps, sets: kind === "time" ? 1 : it.sets ?? DEFAULTS.sets,
    rest: it.rest ?? DEFAULTS.rest, time: it.time ?? DEFAULTS.time, km: it.km ?? 0, level: it.level ?? 0,
    note: it.note || "", grp: it.grp || "", days: okDays(it.days),
  };
}

// Older versions kept "templates" and logged workouts without a plan.
function migrate(v) {
  const b = blank();
  const s = { ...b, ...v, settings: { ...b.settings, ...(v.settings || {}) } };
  if (Array.isArray(v.templates)) {
    s.trainings = (s.trainings || []).concat(v.templates.map((tp) => ({ id: tp.id || uid(), name: tp.name, auto: false, items: tp.items.map(normItem) })));
    delete s.templates;
  }
  s.ticks = s.ticks || {};
  s.trainings = (s.trainings || []).map((tr) => ({ ...tr, items: (tr.items || []).map(normItem), days: okDays(tr.days), quick: !!tr.quick, note: tr.note || "" }));
  s.workouts = (s.workouts || []).map((w) => ({ ...w, items: w.items.map((it) => ({ ...it, ...normItem(it), done: it.done || [] })) }));
  if (s.active) {
    const a = s.active;
    a.items = a.items.map((it) => ({ ...it, ...normItem(it), done: it.done || [], run: it.run || null }));
    if (a.idx == null) a.idx = Math.max(0, a.items.findIndex((it) => !complete(it)));
    if (!a.phase) a.phase = a.rest ? "rest" : "ex";
    if (!a.segs) a.segs = [];
    if (!a.items.length) s.active = null;
  }
  return s;
}

function load() {
  let raw = null;
  try {
    raw = localStorage.getItem(STORE);
    const v = JSON.parse(raw || "null");
    if (v && Array.isArray(v.workouts)) return migrate(v);
  } catch (e) {
    // never overwrite data we couldn't read: keep a copy to recover from
    try { if (raw) localStorage.setItem(STORE + ".unreadable-" + Date.now(), raw); } catch (e2) {}
  }
  return blank();
}

function save() {
  try { localStorage.setItem(STORE, JSON.stringify(state)); }
  catch (e) { toast(t("saveFail"), true); }
}

// For undo: a copy of everything before a destructive change.
const snapshot = () => JSON.stringify(state);
function restore(snap) { state = JSON.parse(snap); save(); route(); }

function uid() { return Date.now().toString(36) + Math.random().toString(36).slice(2, 6); }

/* ------------------------------------------------------------------ */
/*  Language                                                           */
/* ------------------------------------------------------------------ */
const lang = () => (state.settings.lang === "fr" ? "fr" : "en");
function t(k, ...args) {
  const v = STR[lang()][k] ?? STR.en[k] ?? k;
  return typeof v === "function" ? v(...args) : v;
}
const partName = (p) => (p ? t(p) : "");
// "Chest · Shoulders"
const partsName = (ps) => ps.map(partName).join(" · ");
// Small inline icon from the sprite in index.html.
const ic = (name, cls) => '<svg class="ic' + (cls ? " " + cls : "") + '" aria-hidden="true"><use href="#i-' + name + '"/></svg>';

/* ------------------------------------------------------------------ */
/*  Tiny DOM helpers                                                   */
/* ------------------------------------------------------------------ */
const $ = (sel) => document.querySelector(sel);
const $$ = (sel) => Array.from(document.querySelectorAll(sel));
const onScreen = (id) => $("#" + id).classList.contains("active");

function showScreen(id) {
  $$(".screen").forEach((s) => s.classList.remove("active"));
  $("#" + id).classList.add("active");
  $("#toast").hidden = true; // a message belongs to the screen it was shown on
}

function escapeHtml(s) {
  return String(s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
}

let toastTimer = null;
let toastAction = null;
// action: optional { label, fn }, e.g. Undo. Toasts with an action stay a bit longer.
function toast(msg, isErr, action) {
  const el = $("#toast");
  $("#toast-msg").textContent = msg;
  const btn = $("#toast-act");
  toastAction = action ? action.fn : null;
  btn.hidden = !action;
  if (action) btn.textContent = action.label;
  el.classList.toggle("err", !!isErr);
  el.classList.toggle("high", onScreen("screen-plan") || onScreen("screen-do"));
  el.hidden = false;
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => { el.hidden = true; toastAction = null; }, action ? 5000 : 2400);
}

/* ------------------------------------------------------------------ */
/*  Feel: haptics + sound                                              */
/* ------------------------------------------------------------------ */
// Android has navigator.vibrate. iOS Safari doesn't, but since iOS 18 toggling a
// <input type="checkbox" switch> plays the system haptic, so we click a hidden one.
let hapticLabel = null;
function haptic() {
  if (navigator.vibrate) { try { navigator.vibrate(8); } catch (e) {} return; }
  if (!hapticLabel) {
    hapticLabel = document.createElement("label");
    hapticLabel.setAttribute("aria-hidden", "true");
    hapticLabel.style.display = "none";
    const input = document.createElement("input");
    input.type = "checkbox";
    input.setAttribute("switch", "");
    hapticLabel.appendChild(input);
    document.body.appendChild(hapticLabel);
  }
  hapticLabel.click();
}

let ac = null;
function audio() {
  if (!ac) {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return null;
    // "ambient" mixes with your music instead of pausing it.
    try { if (navigator.audioSession) navigator.audioSession.type = "ambient"; } catch (e) {}
    ac = new AC();
  }
  if (ac.state === "suspended") ac.resume();
  return ac;
}

function tone(freq, dur, vol, type, delay) {
  if (!state.settings.sound) return;
  const a = audio();
  if (!a) return;
  const t0 = a.currentTime + (delay || 0);
  const o = a.createOscillator();
  const g = a.createGain();
  o.type = type || "sine";
  o.frequency.value = freq;
  g.gain.setValueAtTime(vol, t0);
  g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  o.connect(g).connect(a.destination);
  o.start(t0);
  o.stop(t0 + dur + 0.02);
}

// One detent of the wheel.
function click() {
  haptic();
  tone(2400, 0.025, 0.06, "triangle");
}

function beep() {
  [0, 0.22, 0.44].forEach((d, i) => tone(i === 2 ? 1320 : 880, 0.16, 0.22, "sine", d));
  if (navigator.vibrate) { try { navigator.vibrate([120, 80, 120]); } catch (e) {} }
}

// iOS only lets audio start inside a finished tap (touchend / click), not on
// touch-down or while dragging. So on each tap, until the audio is running, wake
// it and play one silent sample; after that the wheel can click while you turn it.
function unlockAudio() {
  if (!state.settings.sound) return;
  const a = audio();
  if (!a) return;
  try {
    const src = a.createBufferSource();
    src.buffer = a.createBuffer(1, 1, 22050);
    src.connect(a.destination);
    src.start(0);
  } catch (e) {}
  if (a.state === "running") {
    document.removeEventListener("touchend", unlockAudio, true);
    document.removeEventListener("click", unlockAudio, true);
  }
}
document.addEventListener("touchend", unlockAudio, true);
document.addEventListener("click", unlockAudio, true);

/* ------------------------------------------------------------------ */
/*  Formatting                                                         */
/* ------------------------------------------------------------------ */
function num(v) {
  return String(Math.round(v * 100) / 100).replace(".", lang() === "fr" ? "," : ".");
}
const unit = () => (state.settings.unit === "lb" ? "lb" : "kg");
// stored kg -> the number shown in your unit, and back
const toU = (kg) => (unit() === "lb" ? Math.round((kg / LB) * 10) / 10 : kg);
const fromU = (v) => (unit() === "lb" ? v * LB : v);
const wscale = (part) => WSCALE[unit()][PART_SCALE[part] || "mid"];
// a stored weight, in your unit: "60" or "BW"
function fmtKg(kg) { return kg ? num(toU(kg)) : t("bwShort"); }
function fmtDur(s) {
  s = Math.max(0, Math.round(s));
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  const ss = String(s % 60).padStart(2, "0");
  return h ? h + ":" + String(m).padStart(2, "0") + ":" + ss : m + ":" + ss;
}
function fmtMins(ms) {
  const m = Math.round(ms / 60000);
  return m < 60 ? m + " min" : Math.floor(m / 60) + "h" + String(m % 60).padStart(2, "0");
}
// a wheel value, already in your unit
function fmtField(f, v) {
  if (f === "kg") return v ? num(v) : t("bwShort");
  if (f === "rest" || f === "time") return fmtDur(v);
  if (f === "km") return v ? num(v) : t("off");
  if (f === "level") return v ? String(v) : t("off");
  return String(v);
}
// The short line under an exercise name: "4×8 · 60 kg · ⏱1:30" or "⏱20:00 · 5 km · L8".
function specHtml(it) {
  if (it.kind === "time") {
    return ic("timer", "xs") + fmtDur(it.time) + (it.km ? " · " + num(it.km) + " km" : "") + (it.level ? " · L" + it.level : "");
  }
  return it.sets + "×" + it.reps + " · " + (it.kg ? fmtKg(it.kg) + " " + unit() : t("bwShort")) + " · " + ic("timer", "xs") + fmtDur(it.rest);
}
const key = (name) => String(name).trim().toLowerCase();
const isTimed = (name, parts) => [].concat(parts).includes("Cardio") || TIMED.has(key(name));
// (a function declaration, so loading old data can use it before this line runs)
// A skipped exercise counts as dealt with, so the workout moves past it.
function complete(it) { return !!it.skipped || it.done.length >= (it.kind === "time" ? 1 : it.sets); }

/* ------------------------------------------------------------------ */
/*  Library: everything you've done, so repeats are one tap            */
/* ------------------------------------------------------------------ */
// name -> item values last used, plus best kg / longest time, and when.
function library() {
  const lib = new Map();
  const put = (it, at) => {
    const k = key(it.name);
    const prev = lib.get(k);
    const done = it.done || [];
    const best = Math.max(prev ? prev.best : 0, ...done.map((d) => d.kg || 0));
    if (prev && prev.at > at) { prev.best = best; return; }
    lib.set(k, { ...normItem(it), best, at });
  };
  state.trainings.forEach((tr) => tr.items.forEach((it) => put(it, 0)));
  state.workouts.forEach((w) => w.items.forEach((it) => { if (it.done.length) put(it, w.start); }));
  return lib;
}

// The last time you did this exercise, in a finished workout.
function lastTime(it) {
  for (let i = state.workouts.length - 1; i >= 0; i--) {
    const x = state.workouts[i].items.find((o) => o.done.length && o.kind === it.kind && key(o.name) === key(it.name));
    if (x) return x;
  }
  return null;
}
const topKg = (it) => Math.max(0, ...it.done.map((d) => d.kg || 0));

// Every set reached TOP last time and you're still on that weight: the next weight up (in kg).
function goUpKg(it, last) {
  if (!last || it.kind !== "reps" || !it.kg || last.done.length < it.sets) return 0;
  const kg = Math.min(...last.done.map((d) => d.kg || 0));
  if (!kg || it.kg > topKg(last) + 0.01 || !last.done.every((d) => d.reps >= TOP)) return 0;
  return fromU(Math.round((toU(topKg(last)) + GO_UP[unit()][PART_SCALE[it.part] || "mid"]) * 100) / 100);
}

// What you beat last time by: more weight, or more reps at the same weight.
function beatBy(it) {
  const last = lastTime(it);
  if (!last || it.kind !== "reps" || !it.done.length) return "";
  const d = topKg(it) - topKg(last);
  if (d > 0.01) return "+" + num(Math.round(toU(d) * 10) / 10) + " " + unit();
  if (d < -0.01) return "";
  const sum = (x) => x.done.reduce((n, s) => n + s.reps, 0);
  const r = sum(it) - sum(last);
  return r > 0 ? t("moreReps", r) : "";
}

/* ------------------------------------------------------------------ */
/*  Routing: show whatever the state says                              */
/* ------------------------------------------------------------------ */
function route() {
  if (onScreen("screen-do") && state.active) renderDo();
  else if (onScreen("screen-plan") && plan()) renderPlan();
  else if (onScreen("screen-history")) renderHistory();
  else { showScreen("screen-home"); renderHome(); }
  keepAwake();
}

/* ------------------------------------------------------------------ */
/*  Home: trainings                                                    */
/* ------------------------------------------------------------------ */
// Home lists your trainings. Tap one to open it (see it, rename it, change it,
// start it); the round ▶ starts it straight away. While a workout runs it shows only that.

// The training you've gone longest without doing: what's up next in your rotation.
function upNext() {
  const lastDone = (tr) => Math.max(0, ...state.workouts.filter((w) => w.trainingId === tr.id).map((w) => w.start));
  let best = null;
  state.trainings.forEach((tr) => { if (!best || lastDone(tr) < lastDone(best)) best = tr; });
  return best;
}

// Weekday names, Monday first when listed. 1 January 2024 was a Monday.
const MON_FIRST = [1, 2, 3, 4, 5, 6, 0];
const dayName = (d, style) => new Date(2024, 0, d || 7).toLocaleDateString(t("locale"), { weekday: style });
const daysName = (ds) => MON_FIRST.filter((d) => ds.includes(d)).map((d) => dayName(d, "short")).join(" · ");

// Quick trainings (runs) done on a day, by id.
const quickOn = (k) => (Array.isArray(state.ticks[k]) ? state.ticks[k] : []);
function doneToday(tr) {
  const k = dayKey(new Date());
  return tr.quick ? quickOn(k).includes(tr.id) : state.workouts.some((w) => w.trainingId === tr.id && dayKey(new Date(w.start)) === k);
}
function tickQuick(tr) {
  const k = dayKey(new Date());
  const ids = quickOn(k);
  const now = ids.includes(tr.id) ? ids.filter((x) => x !== tr.id) : ids.concat(tr.id);
  if (now.length) state.ticks[k] = now; else delete state.ticks[k];
  haptic();
  save();
}

function renderHome() {
  const a = state.active;
  const has = state.trainings.length > 0;
  $("#resume").hidden = !a;
  $("#tr-list").hidden = !!a;
  $("#new-tr").hidden = !!a;
  renderGrid();
  if (a) {
    $("#resume-name").textContent = a.name;
    $("#resume-clock").textContent = fmtDur((Date.now() - a.start) / 1000);
    return;
  }
  const list = $("#tr-list");
  list.innerHTML = "";
  // with training days set: today's first, then by the next day they come up;
  // without any, the one you've gone longest without doing is up next
  const today = new Date().getDay();
  const week = state.trainings.some((tr) => tr.days.length);
  const wait = (tr) => Math.min(99, ...tr.days.map((d) => (d - today + 7) % 7 || (doneToday(tr) ? 7 : 0)));
  const next = week ? null : upNext();
  const trs = week ? state.trainings.slice().sort((x, y) => wait(x) - wait(y))
    : next ? [next, ...state.trainings.filter((x) => x !== next)] : state.trainings;
  if (week && !state.trainings.some((tr) => tr.days.includes(today))) {
    const r = document.createElement("div");
    r.className = "rest-day";
    r.textContent = t("restDay");
    list.appendChild(r);
  }
  trs.forEach((tr) => {
    const done = doneToday(tr);
    const isNext = week ? wait(tr) === 0 : tr === next && trs.length > 1;
    const badge = done ? t("done") : isNext ? t(week ? "today" : "upNext") : daysName(tr.days);
    const el = document.createElement("div");
    el.className = "tr" + (isNext ? " next" : "") + (done ? " did" : "");
    el.innerHTML =
      '<button type="button" class="tr-main">' + (badge ? '<span class="tr-badge">' + badge + "</span>" : "") +
      '<span class="tr-name">' + escapeHtml(tr.name) + "</span>" +
      '<span class="tr-sub">' + escapeHtml(tr.quick ? tr.note : tr.items.map((i) => i.name).join(" · ")) + "</span></button>" +
      (tr.quick ? '<button type="button" class="play quick' + (done ? " on" : "") + '" aria-pressed="' + done + '">' + ic("check") + "</button>"
        : tr.items.length ? '<button type="button" class="play">' + ic("play") + "</button>" : "");
    const main = el.querySelector(".tr-main");
    main.setAttribute("aria-label", t("edit") + " " + tr.name);
    main.onclick = () => openPlan(tr.id);
    const play = el.querySelector(".play");
    if (play) {
      play.setAttribute("aria-label", t(tr.quick ? "setDone" : "start") + " " + tr.name);
      play.onclick = tr.quick ? () => { tickQuick(tr); renderHome(); } : () => startTraining(tr.id);
    }
    list.appendChild(swipeToDelete(el, () => deleteTraining(tr)));
  });
  $("#new-tr").classList.toggle("first", !has);
}

// The grid: one square a day, a column a week. Green when you trained, paler when
// you only ticked the day by hand.
const WEEKS = 18;
const dayKey = (d) => d.getFullYear() + "-" + String(d.getMonth() + 1).padStart(2, "0") + "-" + String(d.getDate()).padStart(2, "0");
function renderGrid() {
  const trained = new Set(state.workouts.map((w) => dayKey(new Date(w.start))));
  const ticked = (k) => trained.has(k) || !!state.ticks[k];
  $("#grid-card").hidden = !!state.active || !(state.trainings.length || trained.size);
  if ($("#grid-card").hidden) return;
  const now = new Date();
  const day = (back) => new Date(now.getFullYear(), now.getMonth(), now.getDate() - back);
  const sinceMon = (now.getDay() + 6) % 7;
  const first = sinceMon + (WEEKS - 1) * 7;
  let cells = "", months = "", lastLbl = -9;
  for (let c = 0; c < WEEKS; c++) {
    const mon = day(first - c * 7);
    // a month's name sits over its first week, if there's room for it
    if ((c === 0 || mon.getMonth() !== day(first - (c - 1) * 7).getMonth()) && c - lastLbl > 2 && c < WEEKS - 1) {
      if (c > 0 || day(first - 14).getMonth() === mon.getMonth()) {
        months += '<span style="grid-column:' + (c + 1) + '">' + escapeHtml(mon.toLocaleDateString(t("locale"), { month: "short" })) + "</span>";
        lastLbl = c;
      }
    }
    for (let r = 0; r < 7; r++) {
      const back = first - c * 7 - r;
      const k = dayKey(day(back));
      cells += '<i class="' + (back < 0 ? "future" : trained.has(k) ? "on" : state.ticks[k] ? "tick" : "") + (back === 0 ? " today" : "") + '"></i>';
    }
  }
  $("#grid-months").innerHTML = months;
  $("#grid").innerHTML = cells;
  let week = 0;
  for (let i = 0; i <= sinceMon; i++) if (ticked(dayKey(day(i)))) week++;
  // today still open doesn't break the row
  let row = 0;
  for (let i = ticked(dayKey(now)) ? 0 : 1; ticked(dayKey(day(i))); i++) row++;
  const line = t("thisWeek", week) + (row > 1 ? " · " + t("inRow", row) : "");
  $("#grid-line").textContent = line;
  $("#grid").setAttribute("aria-label", line);
  const b = $("#tick-today");
  b.classList.toggle("on", ticked(dayKey(now)));
  b.setAttribute("aria-pressed", ticked(dayKey(now)));
  b.disabled = trained.has(dayKey(now)); // a workout ticks it for you
}
$("#tick-today").onclick = () => {
  const k = dayKey(new Date());
  if (state.ticks[k]) delete state.ticks[k]; else state.ticks[k] = 1;
  haptic();
  save();
  renderHome();
};

$("#resume").onclick = () => { showScreen("screen-do"); renderDo(); };

// A new training starts with its name: type one, or tap an idea.
// A name you already have opens that training instead of making a second one.
$("#new-tr").onclick = () => askNewName();

function askNewName() {
  const inp = $("#sheet-input");
  inp.value = "";
  const have = new Set(state.trainings.map((x) => key(x.name)));
  const chips = $("#sheet-chips");
  chips.innerHTML = "";
  t("nameIdeas").filter((n) => !have.has(key(n))).forEach((n) => {
    const b = document.createElement("button");
    b.type = "button";
    b.className = "chip";
    b.textContent = n;
    b.onclick = () => { inp.value = n; sheetFn(); };
    chips.appendChild(b);
  });
  renderReady(have);
  $("#sheet").hidden = false;
  sheetFn = () => {
    const name = inp.value.trim();
    if (!name) { inp.focus(); return; }
    closeSheet();
    haptic();
    const same = state.trainings.find((x) => key(x.name) === key(name));
    if (same) { openPlan(same.id); toast(t("exists", same.name)); return; }
    const tr = { id: uid(), name: name.charAt(0).toUpperCase() + name.slice(1), auto: false, items: [], days: [], quick: false, note: "" };
    state.trainings.push(tr);
    save();
    openPlan(tr.id);
  };
  setTimeout(() => inp.focus(), 50);
}

// Ready-made trainings you don't have yet: one tap adds it, exercises and notes included.
function renderReady(have) {
  const list = $("#ready-made");
  list.innerHTML = "";
  READY.filter((r) => !["en", "fr"].some((l) => have.has(key(r.name[l])))).forEach((r) => {
    const b = document.createElement("button");
    b.type = "button";
    b.className = "sg";
    b.innerHTML = '<span class="rm-main"><span class="sg-name">' + escapeHtml(r.name[lang()]) + '</span><span class="rm-sub">' +
      escapeHtml(r.quick ? r.note[lang()] : r.items.map((i) => i.n[lang()]).join(" · ")) + "</span></span>" + ic("plus");
    b.onclick = () => { closeSheet(); haptic(); addReady(r); };
    list.appendChild(b);
  });
  // the whole week in one tap: adds what's missing, puts days on what you have
  if (READY.some((r) => { const tr = ofReady(r); return !tr || !tr.days.length; })) {
    const b = document.createElement("button");
    b.type = "button";
    b.className = "sg";
    b.innerHTML = '<span class="rm-main"><span class="sg-name">' + t("myWeek") + '</span><span class="rm-sub wrap">' +
      escapeHtml(MON_FIRST.map((d) => [d, READY.filter((r) => r.days.includes(d)).map((r) => r.name[lang()]).join(" + ")])
        .filter((x) => x[1]).map((x) => dayName(x[0], "short") + " " + x[1]).join(" · ")) + "</span></span>" + ic("plus");
    b.onclick = () => { closeSheet(); haptic(); setWeek(); };
    list.prepend(b);
  }
  $("#ready-made-q").hidden = !list.children.length;
}

// The training you have that came from this ready-made one, by name in either language.
const ofReady = (r) => state.trainings.find((tr) => ["en", "fr"].some((l) => key(tr.name) === key(r.name[l])));

function setWeek() {
  const snap = snapshot();
  READY.forEach((r) => {
    const tr = ofReady(r);
    if (!tr) { state.trainings.push(makeReady(r)); return; }
    if (tr.days.length) return;
    tr.days = r.days.slice();
    r.items.filter((x) => x.days).forEach((x) => {
      const it = tr.items.find((i) => key(i.name) === key(x.n.en) || key(i.name) === key(x.n.fr));
      if (it) it.days = x.days.slice();
    });
  });
  save();
  renderHome();
  toast(t("weekSet"), false, { label: t("undo"), fn: () => restore(snap) });
}

function addReady(r) {
  const tr = makeReady(r);
  state.trainings.push(tr);
  save();
  openPlan(tr.id);
}

function makeReady(r) {
  const lib = library();
  const groups = {};
  const items = r.items.map((x) => {
    // done it before, under its English or French name: start from your own weight
    const was = lib.get(key(x.n[lang()])) || lib.get(key(x.n.en)) || lib.get(key(x.n.fr));
    const mine = was && was.kind === "reps" ? was : null;
    const part = x.p[0];
    return normItem({
      name: was ? was.name : x.n[lang()], parts: x.p, kind: x.time ? "time" : "reps", time: x.time,
      kg: x.bw ? 0 : mine ? mine.kg : fromU(wscale(part).def),
      reps: x.reps || (mine ? Math.min(TOP, Math.max(LOW, mine.reps)) : LOW),
      sets: x.sets, rest: x.rest, note: (was && was.note) || x.note[lang()],
      grp: x.g ? (groups[x.g] = groups[x.g] || uid()) : "", days: x.days,
    });
  });
  return { id: uid(), name: r.name[lang()], auto: false, items, days: r.days.slice(), quick: !!r.quick, note: r.note ? r.note[lang()] : "" };
}

/* ------------------------------------------------------------------ */
/*  Drag to reorder: hold a row's grip and move it up or down          */
/* ------------------------------------------------------------------ */
const GRIP = '<span class="grip" aria-hidden="true">' + ic("grip") + "</span>";
// list: its children are the rows; onMove(from, to) gets called once, on release.
function sortable(list, onMove) {
  Array.from(list.children).forEach((row) => {
    const g = row.querySelector(".grip");
    if (!g) return;
    g.addEventListener("click", (e) => { e.stopPropagation(); e.preventDefault(); });
    g.addEventListener("pointerdown", (e) => {
      e.preventDefault();
      e.stopPropagation();
      const rows = Array.from(list.children);
      const from = rows.indexOf(row);
      const tops = rows.map((r) => r.getBoundingClientRect());
      const h = tops[from].height + (rows[1] ? Math.abs(tops[1].top - tops[0].bottom) : 0);
      const y0 = e.clientY;
      let to = from;
      g.setPointerCapture(e.pointerId);
      row.classList.add("dragging");
      list.classList.add("drag-on");
      haptic();
      const move = (ev) => {
        const dy = ev.clientY - y0;
        const mid = tops[from].top + tops[from].height / 2 + dy;
        let n = 0;
        rows.forEach((r, k) => { if (k !== from && mid > tops[k].top + tops[k].height / 2) n++; });
        if (n !== to) { to = n; haptic(); }
        row.style.transform = "translateY(" + dy + "px)";
        rows.forEach((r, k) => {
          if (k === from) return;
          const shift = k > from && k <= to ? -h : k < from && k >= to ? h : 0;
          r.style.transform = shift ? "translateY(" + shift + "px)" : "";
        });
      };
      const up = () => {
        g.removeEventListener("pointermove", move);
        g.removeEventListener("pointerup", up);
        g.removeEventListener("pointercancel", up);
        list.classList.remove("drag-on");
        rows.forEach((r) => { r.style.transform = ""; r.classList.remove("dragging"); });
        if (to !== from) onMove(from, to);
      };
      g.addEventListener("pointermove", move);
      g.addEventListener("pointerup", up);
      g.addEventListener("pointercancel", up);
    });
  });
}

/* ------------------------------------------------------------------ */
/*  Swipe left to delete: drag a card past a third of its width        */
/* ------------------------------------------------------------------ */
// Returns the card wrapped in a red backing that shows as it slides away.
function swipeToDelete(el, onDel) {
  const wrap = document.createElement("div");
  wrap.className = "swipe";
  wrap.innerHTML = '<span class="swipe-bin">' + ic("trash") + "</span>";
  wrap.appendChild(el);
  el.classList.add("swipe-card");
  let s = null;
  el.addEventListener("pointerdown", (e) => {
    if (e.button || e.target.closest(".grip")) return;
    s = { x: e.clientX, y: e.clientY, id: e.pointerId, on: false, dx: 0 };
  });
  el.addEventListener("pointermove", (e) => {
    if (!s || e.pointerId !== s.id) return;
    const dx = e.clientX - s.x, dy = e.clientY - s.y;
    if (!s.on) {
      if (Math.abs(dy) > 10 && Math.abs(dy) > Math.abs(dx)) { s = null; return; }
      if (dx > -12) return;
      s.on = true;
      el.setPointerCapture(e.pointerId);
      wrap.classList.add("swiping");
    }
    s.dx = Math.min(0, dx);
    el.style.transform = "translateX(" + s.dx + "px)";
    wrap.classList.toggle("armed", -s.dx > el.offsetWidth / 3);
  });
  const end = () => {
    if (!s) return;
    const st = s;
    s = null;
    if (!st.on) return;
    // the tap that ends a swipe isn't a tap on the card
    el.addEventListener("click", (e) => { e.stopPropagation(); e.preventDefault(); }, { capture: true, once: true });
    setTimeout(() => wrap.classList.remove("swiping"), 0);
    if (-st.dx > el.offsetWidth / 3) {
      haptic();
      el.style.transform = "translateX(-110%)";
      setTimeout(onDel, 160);
    } else {
      el.style.transform = "";
      wrap.classList.remove("armed");
    }
  };
  el.addEventListener("pointerup", end);
  el.addEventListener("pointercancel", end);
  return wrap;
}

/* ------------------------------------------------------------------ */
/*  Plan: one training's exercises                                     */
/* ------------------------------------------------------------------ */
let planId = null;
const plan = () => state.trainings.find((x) => x.id === planId);

function autoName(tr) {
  if (!tr.auto) return;
  const parts = [];
  tr.items.forEach((it) => partsOf(it).forEach((p) => { if (parts.indexOf(p) < 0) parts.push(p); }));
  if (parts.length) tr.name = parts.slice(0, 3).map(partName).join(" + ");
}

function openPlan(id) {
  planId = id;
  showScreen("screen-plan");
  renderPlan();
}

function renderPlan() {
  const tr = plan();
  if (document.activeElement !== $("#plan-title")) $("#plan-title").value = tr.name;
  renderDays(tr);
  $("#plan-note").hidden = !tr.quick;
  if (tr.quick) showNote("#plan-note", tr);
  $("#plan-add").hidden = tr.quick;
  $("#plan-start-use").setAttribute("href", tr.quick ? "#i-check" : "#i-play");
  $("#plan-start").setAttribute("aria-label", t(tr.quick ? "setDone" : "start"));
  const list = $("#plan-list");
  list.innerHTML = "";
  tr.items.forEach((it) => {
    const el = document.createElement("button");
    el.type = "button";
    const alt = mates(tr.items, it).length > 1;
    el.className = "row-card" + (alt ? " alt" : "");
    el.innerHTML =
      '<span class="rc-main"><span class="rc-name">' + escapeHtml(it.name) + '<span class="part-tag">' + escapeHtml(partsName(partsOf(it))) + "</span></span>" +
      '<span class="rc-spec">' + (alt ? ic("alt", "xs") + " " : "") + specHtml(it) +
      (it.days.length ? ' · <b class="rc-day">' + daysName(it.days) + "</b>" : "") + "</span>" +
      (it.note ? '<span class="rc-note">' + escapeHtml(it.note) + "</span>" : "") + "</span>" + GRIP;
    el.onclick = () => openWheel({ ctx: "plan", mode: "edit", item: it });
    list.appendChild(el);
  });
  sortable(list, (from, to) => {
    const [m] = tr.items.splice(from, 1);
    tr.items.splice(to, 0, m);
    save();
    renderPlan();
  });
  $("#plan-add").classList.toggle("first", !tr.items.length);
  $("#plan-start").disabled = !tr.quick && !tr.items.length;
}

// The days you do this training: tap to switch one on or off.
function renderDays(tr) {
  const wrap = $("#plan-days");
  wrap.innerHTML = "";
  MON_FIRST.forEach((d) => {
    const b = document.createElement("button");
    const on = tr.days.includes(d);
    b.type = "button";
    b.className = "day" + (on ? " on" : "");
    b.textContent = dayName(d, "narrow");
    b.setAttribute("aria-label", dayName(d, "long"));
    b.setAttribute("aria-pressed", on);
    b.onclick = () => {
      tr.days = okDays(on ? tr.days.filter((x) => x !== d) : tr.days.concat(d));
      // an exercise can't be kept to a day its training no longer has
      tr.items.forEach((it) => { it.days = it.days.filter((x) => tr.days.includes(x)); });
      haptic();
      save();
      renderPlan();
    };
    wrap.appendChild(b);
  });
}
$("#plan-note").onclick = () => { const tr = plan(); askNote(tr.name, tr.note, (v) => { tr.note = v; save(); renderPlan(); }); };

$("#plan-back").onclick = () => {
  $("#plan-title").blur();
  showScreen("screen-home");
  renderHome();
};
$("#plan-add").onclick = () => openPick("plan");
$("#plan-start").onclick = () => {
  const tr = plan();
  if (!tr.quick) { startTraining(planId); return; }
  if (!doneToday(tr)) tickQuick(tr);
  showScreen("screen-home");
  renderHome();
};
// the name is a plain field: type, and it's saved
$("#plan-title").addEventListener("input", (e) => {
  const tr = plan();
  const name = e.target.value.trim();
  if (!tr || !name) return;
  tr.name = name;
  tr.auto = false;
  save();
});
$("#plan-title").addEventListener("blur", (e) => { const tr = plan(); if (tr && !e.target.value.trim()) e.target.value = tr.name; });
$("#plan-title").addEventListener("keydown", (e) => { if (e.key === "Enter") { e.preventDefault(); e.target.blur(); } });
function deleteTraining(tr) {
  const snap = snapshot();
  state.trainings = state.trainings.filter((x) => x !== tr);
  save();
  showScreen("screen-home");
  renderHome();
  toast(t("deleted", tr.name), false, { label: t("undo"), fn: () => restore(snap) });
}
$("#plan-del").onclick = () => deleteTraining(plan());

// Name sheet (a new training).
let sheetFn = null;
function closeSheet() { $("#sheet").hidden = true; $("#sheet-input").blur(); sheetFn = null; }
$("#sheet-ok").onclick = () => sheetFn && sheetFn();
$("#sheet-cancel").onclick = closeSheet;
$("#sheet").onclick = (e) => { if (e.target.id === "sheet") closeSheet(); };
$("#sheet-input").addEventListener("keydown", (e) => { if (e.key === "Enter") { e.preventDefault(); sheetFn && sheetFn(); } });

/* ------------------------------------------------------------------ */
/*  Do: the workout, one exercise at a time                            */
/* ------------------------------------------------------------------ */
function startTraining(id) {
  const tr = state.trainings.find((x) => x.id === id);
  if (!tr) return;
  // on one of its days, an exercise kept to another day starts out skipped
  // (still in the list: tap it there to do it anyway)
  const today = new Date().getDay();
  const off = tr.days.includes(today) ? tr.items.filter((it) => it.days.length && !it.days.includes(today)) : [];
  startWorkout(tr.name, tr.items, tr.id, off.length < tr.items.length ? off : []);
}

// trainingId: the plan it follows, or null (a workout redone from history whose plan is gone)
// off: the items to start out skipped
function startWorkout(name, items, trainingId, off = []) {
  if (state.active) {
    if (!trainingId || state.active.trainingId !== trainingId) toast(t("finishFirst"), true);
    else { showScreen("screen-do"); renderDo(); }
    return;
  }
  if (!items.length) { toast(t("empty"), true); return; }
  // src: the plan item it came from, so the finish can tell extras and removals apart
  state.active = {
    id: uid(), trainingId, name, start: Date.now(), idx: items.findIndex((it) => !off.includes(it)), rest: null, phase: null, segs: [],
    items: items.map((it) => ({ ...normItem(it), id: uid(), src: trainingId ? it.id : undefined, done: [], run: null, skipped: off.includes(it) })),
  };
  setPhase("ready");
  save();
  haptic();
  showScreen("screen-do");
  renderDo();
  keepAwake();
}

// The exercises this one alternates with, itself included, in order.
function mates(items, it) { return it.grp ? items.filter((x) => x.grp === it.grp) : [it]; }

// After a set of `it`: the exercise it alternates with that's furthest behind,
// looking on from here and round again. null when it stands alone or all are done.
function nextMate(it) {
  const ms = mates(state.active.items, it);
  if (ms.length < 2) return null;
  const i = ms.indexOf(it);
  const open = ms.slice(i + 1).concat(ms.slice(0, i + 1)).filter((x) => !complete(x));
  if (!open.length) return null;
  const least = Math.min(...open.map((x) => x.done.length));
  return open.find((x) => x.done.length === least);
}

const cur = () => state.active.items[state.active.idx];
const elapsed = (it) => (it.run ? it.run.acc + (it.run.from ? Date.now() - it.run.from : 0) : 0) / 1000;
// The next exercise with sets left, looking forward from the current one.
function nextOpen(from) {
  const items = state.active.items;
  for (let k = 1; k <= items.length; k++) {
    const j = (from + k) % items.length;
    if (!complete(items[j])) return j;
  }
  return -1;
}

// The session is a row of segments: "ready" (between exercises), "ex", "rest".
function setPhase(k) {
  const a = state.active;
  const now = Date.now();
  const last = a.segs[a.segs.length - 1];
  if (last && last.t1 == null) last.t1 = now;
  a.phase = k;
  if (k !== "end") a.segs.push({ k, id: a.items[a.idx].id, t0: now });
}

// Go to an exercise: straight back into it if it's under way, else its start screen.
function goTo(i) {
  const a = state.active;
  a.idx = i;
  a.rest = null;
  setPhase(a.items[i].done.length ? "ex" : "ready");
}

// The timeline: each block as wide as the time it took.
function lineHtml(w) {
  const segs = w.segs || [];
  if (!segs.length) return "";
  const now = Date.now();
  return segs.map((g) => {
    const d = Math.max(1, (g.t1 || w.end || now) - g.t0);
    return '<i class="tl ' + g.k + (g.t1 == null && !w.end ? " now" : "") + '" style="flex-grow:' + d + '"></i>';
  }).join("");
}

// Time on each exercise (by id): from starting it to its last set, rests between
// its sets included. (Older workouts point at exercises by index.)
function exTimes(w) {
  const from = new Map();
  (w.segs || []).forEach((g) => {
    const id = g.id || (w.items[g.i] && w.items[g.i].id);
    if (g.k === "ex" && !from.has(id)) from.set(id, g.t0);
  });
  const t = new Map();
  w.items.forEach((it) => {
    const t1 = Math.max(0, ...it.done.map((d) => d.at || 0));
    if (from.has(it.id) && t1 > from.get(it.id)) t.set(it.id, t1 - from.get(it.id));
  });
  return t;
}

const BIG_C = 2 * Math.PI * 96;
function renderDo() {
  const a = state.active;
  if (!a) { showScreen("screen-home"); renderHome(); return; }
  const allDone = a.items.every(complete);
  if (allDone && a.phase !== "end" && !a.rest) setPhase("end");
  if (a.phase === "end" && !allDone) goTo(Math.max(0, nextOpen(a.items.length - 1)));

  $("#do-clock").textContent = fmtDur((Date.now() - a.start) / 1000);

  const ph = a.rest ? "rest" : a.phase;
  $("#do-rest").hidden = ph !== "rest";
  $("#do-end").hidden = ph !== "end";
  $("#do-ready").hidden = ph !== "ready";
  $("#do-ex").hidden = ph !== "ex";
  // later: only before you start it, and only if there's something to do instead
  $("#do-ctl").hidden = ph === "end";
  $("#ctl-later").hidden = ph !== "ready" || nextOpen(a.idx) < 0;
  $("#ctl-skip").hidden = ph === "rest";
  renderTweak(ph);
  if (ph === "rest") return renderRest();
  if (ph === "end") return renderEnd();

  const it = cur();
  if (ph === "ready") {
    $("#ready-count").textContent = t("nOfM", a.idx + 1, a.items.length);
    $("#ready-name").textContent = it.name;
    $("#ready-part").textContent = partsName(partsOf(it));
    $("#ready-spec").innerHTML = it.kind === "time"
      ? "<b>" + fmtDur(it.time) + "</b>" + [it.km ? num(it.km) + " km" : "", it.level ? "L" + it.level : ""].filter(Boolean).map((x) => "<small>" + x + "</small>").join("")
      : "<b>" + it.reps + " × " + (it.kg ? fmtKg(it.kg) + "<em>" + unit() + "</em>" : t("bwShort")) + "</b><small>" + t("nSets", it.sets) + "</small>";
    showNote("#ready-note", it);
    const last = it.done.length ? null : lastTime(it);
    $("#ready-last").innerHTML = last ? t("last", doneLine(last)) : "";
    const up = it.done.length ? 0 : goUpKg(it, last);
    $("#ready-up").hidden = !up;
    if (up) $("#ready-up").textContent = t("goUp", fmtKg(up) + " " + unit());
    return;
  }

  $("#do-name").textContent = it.name;
  $("#do-part").textContent = partsName(partsOf(it));
  showNote("#do-note", it);
  const big = $("#do-big");
  const main = $("#do-main");
  const doneBtn = $("#do-done");
  if (it.kind === "time") {
    const el = elapsed(it);
    const frac = Math.min(1, el / it.time);
    const over = el >= it.time;
    big.className = "do-big timed" + (over ? " over" : "");
    big.innerHTML =
      '<svg class="big-ring" viewBox="0 0 200 200"><circle cx="100" cy="100" r="96" class="br-track"/>' +
      '<circle cx="100" cy="100" r="96" class="br-arc" style="stroke-dasharray:' + BIG_C + ";stroke-dashoffset:" + BIG_C * (1 - frac) + '"/></svg>' +
      '<span class="br-in"><b>' + fmtDur(el) + "</b><small>/ " + fmtDur(it.time) + "</small></span>";
    $("#do-sub").innerHTML = [it.km ? num(it.km) + " km" : "", it.level ? "L" + it.level : ""].filter(Boolean).join(" · ");
    const running = it.run && it.run.from;
    main.innerHTML = ic(running ? "pause" : "play", "lg");
    main.setAttribute("aria-label", running ? "pause" : t("start"));
    doneBtn.hidden = el < 1;
  } else {
    big.className = "do-big";
    // reps first: "10 × 20 kg"
    big.innerHTML = "<b>" + it.reps + '</b><span class="x">×</span><b>' + fmtKg(it.kg) + "</b>" +
      (it.kg ? "<small>" + unit() + "</small>" : "");
    let dots = "";
    for (let i = 0; i < Math.max(it.sets, it.done.length); i++) {
      dots += '<button class="dot' + (i < it.done.length ? " on" : "") + '" data-i="' + i + '" type="button">' + (i < it.done.length ? ic("check") : "") + "</button>";
    }
    $("#do-sub").innerHTML = '<div class="dots">' + dots + "</div>";
    main.innerHTML = ic("check", "xl");
    main.setAttribute("aria-label", t("setDone"));
    doneBtn.hidden = true;
  }
}

// Movement note: shown under the name, tap to change it.
function showNote(sel, it) {
  const el = $(sel);
  el.textContent = it.note || t("addNote");
  el.classList.toggle("none", !it.note);
}
let noteFn = null;
function askNote(name, text, fn) {
  noteFn = fn;
  $("#note-q").textContent = name;
  $("#note-input").value = text;
  $("#sheet-note").hidden = false;
  setTimeout(() => $("#note-input").focus(), 50);
}
function closeNote() { $("#sheet-note").hidden = true; $("#note-input").blur(); noteFn = null; }
$("#note-ok").onclick = () => { const fn = noteFn; const v = $("#note-input").value.trim().replace(/\s+/g, " "); closeNote(); if (fn) fn(v); };
$("#note-cancel").onclick = closeNote;
$("#sheet-note").onclick = (e) => { if (e.target.id === "sheet-note") closeNote(); };
$("#note-input").addEventListener("keydown", (e) => { if (e.key === "Enter") { e.preventDefault(); $("#note-ok").click(); } });
// A note is kept at once, in the plan too, even if today's workout is thrown away.
function saveNote(it, v) {
  it.note = v;
  const tr = state.active && state.trainings.find((x) => x.id === state.active.trainingId);
  const pi = tr && it.src && tr.items.find((x) => x.id === it.src);
  if (pi) pi.note = v;
  save();
}
["#ready-note", "#do-note"].forEach((sel) => {
  $(sel).onclick = () => { const it = cur(); askNote(it.name, it.note, (v) => { saveNote(it, v); renderDo(); }); };
});
$("#ready-up").onclick = () => {
  const it = cur();
  const up = goUpKg(it, lastTime(it));
  if (!up) return;
  it.kg = up;
  it.reps = LOW;
  haptic();
  save();
  renderDo();
};

// Tweak on the spot: one tap changes the weight or reps of the set coming up,
// without leaving the screen or touching the clock. Each set keeps the weight it
// was done at, so 20 / 21 / 21 kg is three sets of one exercise.
function tweakSteps() {
  return [wscale(cur().part).step];
}
function renderTweak(ph) {
  ["ready", "ex", "rest"].forEach((k) => { $("#tw-" + k).innerHTML = ""; });
  const a = state.active;
  const it = a.items[a.idx];
  if (!it || it.kind === "time" || !["ready", "ex", "rest"].includes(ph)) return;
  const steps = tweakSteps();
  const btn = (f, d, label) => '<button type="button" class="tw" data-f="' + f + '" data-d="' + d + '">' + label + "</button>";
  const kgVal = it.kg ? fmtKg(it.kg) + " " + unit() : t("bwShort");
  // on the rest screen the values are spelled out: that's the set you're about to do
  const showVal = ph === "rest";
  $("#tw-" + ph).innerHTML =
    '<div class="tw-row">' + steps.slice().reverse().map((d) => btn("kg", -d, "−" + num(d))).join("") +
    '<span class="tw-val">' + (showVal ? kgVal : unit()) + "</span>" +
    steps.map((d) => btn("kg", d, "+" + num(d))).join("") + "</div>" +
    '<div class="tw-row">' + btn("reps", -1, "−1") + '<span class="tw-val">' + (showVal ? it.reps + " " : "") + t("f_reps") + "</span>" + btn("reps", 1, "+1") + "</div>";
}
document.addEventListener("click", (e) => {
  const b = e.target.closest(".tw");
  if (!b || !state.active) return;
  const it = cur();
  const d = +b.dataset.d;
  if (b.dataset.f === "kg") {
    // land on the step grid, so 44.1 lb goes to 45, not 46.6
    const q = toU(it.kg) / Math.abs(d);
    const to = (d > 0 ? Math.floor(q + 1e-6) + 1 : Math.ceil(q - 1e-6) - 1) * Math.abs(d);
    it.kg = fromU(Math.max(0, Math.round(to * 100) / 100));
  }
  else it.reps = Math.min(100, Math.max(1, it.reps + d));
  haptic();
  save();
  renderDo();
});

function pulse(sel) {
  const m = $(sel);
  m.classList.remove("pulse");
  void m.offsetWidth;
  m.classList.add("pulse");
}

function renderRest() {
  const a = state.active;
  const r = a.rest;
  const left = (r.end - Date.now()) / 1000;
  if (left <= 0) {
    // rest is over: the next set, or the next exercise's start button
    endRest();
    beep();
    pulse(a.phase === "ready" ? "#ready-go" : "#do-main");
    return;
  }
  $("#rest-time").textContent = fmtDur(Math.ceil(left));
  const n = r.next || {};
  $("#rest-next").textContent = n.name ? n.name : n.set ? t("setOf", n.set, n.of) : "";
  const C = 2 * Math.PI * 90;
  const arc = $("#rest-arc");
  arc.style.strokeDasharray = C;
  arc.style.strokeDashoffset = C * (1 - left / r.total);
}

function endRest() {
  const a = state.active;
  const after = (a.rest && a.rest.after) || "ex";
  a.rest = null;
  setPhase(after);
  save();
  renderDo();
}

function renderEnd() {
  const a = state.active;
  $("#do-stats").innerHTML = statsHtml(workoutStats(a));
  $("#do-split").innerHTML = splitHtml(a, true);
}

// Two numbers: how long, and how many exercises you did.
function statsHtml(st) {
  return '<div class="stat"><b>' + fmtMins(st.ms) + "</b><small>" + t("total") + "</small></div>" +
    '<div class="stat"><b>' + st.exercises + "</b><small>" + t("nEx", st.exercises) + "</small></div>";
}

// Each exercise you did: what you did, and how long it took.
// beat: also show what you beat last time by.
function splitHtml(w, beat) {
  const times = exTimes(w);
  return w.items.map((it) => !it.done.length ? "" :
    '<div class="sp-row"><span class="sp-main"><span class="sp-name">' + escapeHtml(it.name) + (it.extra ? ' <i class="plus-tag">+</i>' : "") +
    '</span><span class="sp-did">' + doneLine(it) + (beat && beatBy(it) ? ' <b class="sp-beat">' + beatBy(it) + "</b>" : "") + '</span></span><span class="sp-time">' +
    (times.get(it.id) ? fmtDur(times.get(it.id) / 1000) : "") + "</span></div>").join("");
}

// Tick a set (reps) or finish a timed exercise, then rest and/or move on.
function doneSet() {
  const a = state.active;
  const it = cur();
  if (it.kind === "time") {
    const secs = Math.round(elapsed(it));
    it.run = null;
    it.done = [{ time: secs, km: it.km, level: it.level, at: Date.now() }];
  } else {
    it.done.push({ kg: it.kg, reps: it.reps, at: Date.now() });
  }
  it.skipped = false;
  haptic();
  const finished = complete(it);
  const mate = nextMate(it); // alternating: a set of the next one before another of this
  const nxt = mate ? a.items.indexOf(mate) : finished ? nextOpen(a.idx) : a.idx;
  if (nxt < 0) {
    a.rest = null;
    setPhase("end");
  } else {
    const restSecs = it.kind === "time" ? 0 : it.rest;
    const moved = a.items[nxt] !== it;
    const after = moved && !(mate && mate.done.length) ? "ready" : "ex";
    a.idx = nxt;
    if (restSecs) {
      a.rest = { end: Date.now() + restSecs * 1000, total: restSecs, after,
        next: moved ? { name: a.items[nxt].name } : { set: it.done.length + 1, of: it.sets } };
      setPhase("rest");
    } else setPhase(after);
  }
  save();
  renderDo();
}

$("#ready-go").onclick = () => {
  const it = cur();
  it.skipped = false;
  setPhase("ex");
  // a timed exercise starts its stopwatch on the same tap
  if (it.kind === "time" && !(it.run && it.run.from)) it.run = { acc: it.run ? it.run.acc : 0, from: Date.now() };
  haptic();
  save();
  renderDo();
};
$("#ready-spec").onclick = () => openWheel({ ctx: "do", mode: "edit", item: cur() });

$("#do-main").onclick = () => {
  const it = cur();
  if (it.kind === "time") {
    // play / pause the stopwatch
    if (!it.run) it.run = { acc: 0, from: null };
    if (it.run.from) { it.run.acc += Date.now() - it.run.from; it.run.from = null; }
    else it.run.from = Date.now();
    haptic();
    save();
    renderDo();
  } else doneSet();
};
$("#do-done").onclick = doneSet;
$("#do-big").onclick = () => openWheel({ ctx: "do", mode: "edit", item: cur() });

// tap a ticked dot to untick it
$("#do-sub").addEventListener("click", (e) => {
  const dot = e.target.closest(".dot");
  if (!dot) return;
  const it = cur();
  const i = +dot.dataset.i;
  if (i < it.done.length) it.done.length = i;
  else for (let k = it.done.length; k <= i; k++) it.done.push({ kg: it.kg, reps: it.reps, at: Date.now() });
  haptic();
  save();
  renderDo();
});

function adjustRest(d) {
  const r = state.active.rest;
  r.end = Math.max(Date.now() + 1000, r.end + d * 1000);
  r.total = Math.max(r.total + d, 1);
  save(); haptic(); renderRest();
}
$("#rest-plus").onclick = () => adjustRest(15);
$("#rest-minus").onclick = () => adjustRest(-15);
$("#rest-skip").onclick = () => { haptic(); endRest(); };

$("#do-min").onclick = () => { showScreen("screen-home"); renderHome(); };

// A timed exercise you stop part-way still counts for the time you did.
function keepRun(it) {
  if (it.kind === "time" && !it.done.length && elapsed(it) >= 1) it.done = [{ time: Math.round(elapsed(it)), km: it.km, level: it.level, at: Date.now() }];
  it.run = null;
}

// Skip: pass on this exercise today (sets already done stay done).
$("#ctl-skip").onclick = () => {
  const a = state.active;
  const snap = snapshot();
  const it = cur();
  keepRun(it);
  it.skipped = true;
  const nxt = nextOpen(a.idx);
  if (nxt < 0) { a.rest = null; setPhase("end"); } else goTo(nxt);
  save();
  haptic();
  renderDo();
  toast(t("skipped", it.name), false, { label: t("undo"), fn: () => { restore(snap); showScreen("screen-do"); renderDo(); } });
};

// Later: the machine is taken, do the next one first and come back to this.
$("#ctl-later").onclick = () => {
  const a = state.active;
  const it = cur();
  const nxt = a.items[nextOpen(a.idx)];
  a.items.splice(a.idx, 1);
  a.items.splice(a.items.indexOf(nxt) + 1, 0, it);
  goTo(a.items.indexOf(nxt));
  save();
  haptic();
  renderDo();
  toast(t("movedLater", it.name));
};

// End now: whatever is left is skipped, and you land on the summary to finish.
$("#ctl-stop").onclick = () => {
  const a = state.active;
  const snap = snapshot();
  a.items.forEach((it) => { if (!complete(it)) { keepRun(it); it.skipped = true; } });
  a.rest = null;
  setPhase("end");
  save();
  haptic();
  renderDo();
  toast(t("endedEarly"), false, { label: t("undo"), fn: () => { restore(snap); showScreen("screen-do"); renderDo(); } });
};

// swipe left / right to move between exercises
(function swipe() {
  ["#do-ex", "#do-ready"].forEach((sel) => {
    const el = $(sel);
    let s = null;
    el.addEventListener("touchstart", (e) => { const p = e.touches[0]; s = { x: p.clientX, y: p.clientY }; }, { passive: true });
    el.addEventListener("touchend", (e) => {
      if (!s || !state.active) return;
      const p = e.changedTouches[0];
      const dx = p.clientX - s.x, dy = p.clientY - s.y;
      s = null;
      if (Math.abs(dx) < 60 || Math.abs(dx) < Math.abs(dy) * 1.5) return;
      const a = state.active;
      const j = a.idx + (dx < 0 ? 1 : -1);
      if (j < 0 || j >= a.items.length) return;
      goTo(j);
      save();
      haptic();
      renderDo();
      const shown = a.phase === "ready" ? $("#do-ready") : $("#do-ex");
      shown.classList.remove("slide-l", "slide-r");
      void shown.offsetWidth;
      shown.classList.add(dx < 0 ? "slide-l" : "slide-r");
    });
  });
})();

// Overview sheet: every exercise, jump to one, add one, finish.
function openOver() {
  const a = state.active;
  const list = $("#over-list");
  list.innerHTML = "";
  a.items.forEach((it, i) => {
    const b = document.createElement("button");
    b.type = "button";
    b.className = "over-row" + (i === a.idx ? " cur" : "") + (it.skipped ? " skipped" : complete(it) ? " done" : "");
    const prog = it.skipped ? ic("skip") : it.kind === "time" ? (complete(it) ? ic("check") : "") : it.done.length + "/" + it.sets;
    b.innerHTML = '<span class="or-name">' + escapeHtml(it.name) + (it.extra ? ' <i class="plus-tag">+</i>' : "") + '</span><span class="or-prog">' + prog + "</span>" + GRIP;
    b.onclick = () => { doNow(i); save(); haptic(); closeOver(); renderDo(); };
    list.appendChild(b);
  });
  // reorder today's workout; you stay on the exercise you're on
  sortable(list, (from, to) => {
    const c = cur();
    const [m] = a.items.splice(from, 1);
    a.items.splice(to, 0, m);
    a.idx = a.items.indexOf(c);
    save();
    openOver();
    renderDo();
  });
  $("#sheet-over").hidden = false;
}
function closeOver() { $("#sheet-over").hidden = true; }

// Tap an exercise in the list to do it now. One further down that you haven't
// started moves up to here, so the order you really did them in is what's kept.
function doNow(i) {
  const a = state.active;
  const it = a.items[i];
  const c = cur();
  it.skipped = false;
  if (it === c) return;
  if (i > a.idx && !it.done.length) {
    a.items.splice(i, 1);
    a.items.splice(a.items.indexOf(c) + (c.done.length ? 1 : 0), 0, it);
  }
  goTo(a.items.indexOf(it));
}
$("#do-list").onclick = openOver;
$("#sheet-over").onclick = (e) => { if (e.target.id === "sheet-over") closeOver(); };
$("#over-add").onclick = () => { closeOver(); openPick("do"); };
$("#over-finish").onclick = () => { closeOver(); finishWorkout(); };
// a test run, or a workout started by mistake: gone, nothing kept, the plan untouched
$("#over-discard").onclick = () => {
  if (!confirm(t("discardQ"))) return;
  const snap = snapshot();
  closeOver();
  state.active = null;
  save();
  showScreen("screen-home");
  renderHome();
  keepAwake();
  toast(t("thrown"), false, { label: t("undo"), fn: () => { restore(snap); showScreen("screen-do"); renderDo(); } });
};
$("#do-finish").onclick = finishWorkout;

function workoutStats(w) {
  let sets = 0;
  w.items.forEach((it) => { sets += it.done.length; });
  return { sets, exercises: w.items.filter((it) => it.done.length).length, ms: (w.end || Date.now()) - w.start };
}

function finishWorkout() {
  const a = state.active;
  const snap = snapshot();
  // a stopwatch still running counts up to now
  a.items.forEach(keepRun);
  const st = workoutStats(a);
  state.active = null;
  if (!st.sets) {
    save();
    showScreen("screen-home");
    renderHome();
    keepAwake();
    toast(t("discarded"), false, { label: t("undo"), fn: () => { restore(snap); showScreen("screen-do"); renderDo(); } });
    return;
  }
  a.end = Date.now();
  const last = a.segs[a.segs.length - 1];
  if (last && last.t1 == null) last.t1 = a.end;
  delete a.rest;
  delete a.idx;
  delete a.phase;
  a.items.forEach((it) => delete it.skipped);
  state.workouts.push(a);
  save();
  showScreen("screen-home");
  renderHome();
  keepAwake();

  const tr = state.trainings.find((x) => x.id === a.trainingId);
  if (!tr) { toast(t("saved")); return; }
  // what changed against the plan today: exercises added, exercises dropped
  const kept = new Set(a.items.map((it) => it.src).filter(Boolean));
  const added = a.items.filter((it) => !it.src);
  const dropped = tr.items.filter((it) => !kept.has(it.id));
  if (!added.length && !dropped.length) { learn(tr, a, false); save(); toast(t("saved")); return; }
  $("#keep-q").textContent = t("keepQ", tr.name);
  $("#keep-list").innerHTML =
    added.map((it) => '<div class="kl add">+ ' + escapeHtml(it.name) + "</div>").join("") +
    dropped.map((it) => '<div class="kl drop">− ' + escapeHtml(it.name) + "</div>").join("");
  $("#sheet-keep").hidden = false;
  const done = (keep) => { $("#sheet-keep").hidden = true; learn(tr, a, keep); save(); renderHome(); toast(t("saved")); };
  $("#keep-yes").onclick = () => done(true);
  $("#keep-no").onclick = () => done(false);
  $("#sheet-keep").onclick = (e) => { if (e.target.id === "sheet-keep") done(false); };
}

// The plan learns: next time starts from the weights and reps you used today.
// keep: also take today's added / dropped exercises and their order into the plan.
function learn(tr, w, keep) {
  const plain = (it, id) => normItem({ ...it, id });
  if (keep) { tr.items = w.items.map((it) => plain(it, it.src)); return; }
  const used = new Map(w.items.filter((it) => it.src).map((it) => [it.src, it]));
  tr.items = tr.items.map((pi) => (used.has(pi.id) ? plain(used.get(pi.id), pi.id) : pi));
}

setInterval(() => {
  const a = state.active;
  if (!a) return;
  if (onScreen("screen-do")) {
    $("#do-clock").textContent = fmtDur((Date.now() - a.start) / 1000);
    if (a.rest) renderRest();
    else {
      const it = cur();
      if (a.phase === "ex" && it && it.kind === "time" && it.run && it.run.from) {
        const was = it._over;
        renderDo();
        // one beep when the target time is reached
        if (!was && elapsed(it) >= it.time) { it._over = true; beep(); }
      }
    }
  } else if (onScreen("screen-home")) {
    $("#resume-clock").textContent = fmtDur((Date.now() - a.start) / 1000);
  }
}, 250);

/* ------------------------------------------------------------------ */
/*  Keep the screen on during a workout                                */
/* ------------------------------------------------------------------ */
let wakeLock = null;
async function keepAwake() {
  const want = !!state.active && state.settings.awake && !document.hidden;
  if (want && !wakeLock && "wakeLock" in navigator) {
    try {
      wakeLock = await navigator.wakeLock.request("screen");
      wakeLock.addEventListener("release", () => { wakeLock = null; });
    } catch (e) { wakeLock = null; }
  } else if (!want && wakeLock) {
    try { await wakeLock.release(); } catch (e) {}
    wakeLock = null;
  }
}
document.addEventListener("visibilitychange", () => {
  keepAwake();
  if (!document.hidden && state.active && onScreen("screen-do")) renderDo();
});

/* ------------------------------------------------------------------ */
/*  Pick an exercise                                                   */
/* ------------------------------------------------------------------ */
let pickPart = "";
let pickCtx = "plan"; // "plan": into the training; "do": into the running workout

function openPick(ctx) {
  pickCtx = ctx;
  $("#ex-name").value = "";
  showScreen("screen-pick");
  renderParts();
  renderSuggest();
}

function renderParts() {
  const wrap = $("#parts");
  wrap.innerHTML = "";
  ["", ...PARTS].forEach((p) => {
    const b = document.createElement("button");
    b.type = "button";
    b.className = "chip" + (p === pickPart ? " selected" : "");
    b.textContent = p ? t(p) : t("all");
    b.onclick = () => { pickPart = p; haptic(); renderParts(); renderSuggest(); };
    wrap.appendChild(b);
  });
}

function partOf(name) {
  const k = key(name);
  return PARTS.find((p) => ["en", "fr"].some((l) => STARTERS[l][p].some((s) => key(s) === k))) || "";
}

function pickItems() {
  return pickCtx === "do" ? state.active.items : plan() ? plan().items : [];
}

function renderSuggest() {
  const q = key($("#ex-name").value);
  $("#name-next").hidden = !q;
  const lib = library();
  const taken = new Set(pickItems().map((i) => key(i.name)));
  const match = (name, parts) => (q ? key(name).includes(q) : !pickPart || [].concat(parts).includes(pickPart));

  const recent = Array.from(lib.values())
    .filter((e) => match(e.name, e.parts) && !taken.has(key(e.name)))
    .sort((a, b) => b.at - a.at);
  const known = new Set(Array.from(lib.keys()));
  const ideas = [];
  (pickPart && !q ? [pickPart] : PARTS).forEach((p) =>
    STARTERS[lang()][p].forEach((n) => {
      if (!known.has(key(n)) && !taken.has(key(n)) && match(n, p)) ideas.push({ name: n, part: p });
    })
  );

  const list = $("#suggest");
  list.innerHTML = "";
  const row = (name, right, cls, fn) => {
    const b = document.createElement("button");
    b.type = "button";
    b.className = "sg " + cls;
    b.innerHTML = '<span class="sg-name">' + escapeHtml(name) + '</span><span class="sg-last">' + right + "</span>";
    b.onclick = fn;
    list.appendChild(b);
  };
  recent.slice(0, 12).forEach((e) => row(e.name, specHtml(e), "recent", () => openWheel({ ctx: pickCtx, mode: "known", vals: e, last: e })));
  ideas.forEach((e) => row(e.name, escapeHtml(t(e.part)), "", () => openWheel({ ctx: pickCtx, mode: "new", name: e.name, parts: [e.part] })));
}

function pickTyped() {
  const name = $("#ex-name").value.trim();
  if (!name) return;
  const e = library().get(key(name));
  if (e) { openWheel({ ctx: pickCtx, mode: "known", vals: e, last: e }); return; }
  const nice = name.charAt(0).toUpperCase() + name.slice(1);
  const known = partOf(name);
  if (known) { openWheel({ ctx: pickCtx, mode: "new", name: nice, parts: [known] }); return; }
  // an exercise of your own (e.g. a cable move): say what it works first
  askParts(nice, pickPart ? [pickPart] : [], (ps) => openWheel({ ctx: pickCtx, mode: "new", name: nice, parts: ps }));
}

// Body-part sheet: tap every part the exercise works; the first one you tap is the main one.
let partsFn = null;
let partsSel = [];
function askParts(name, initial, fn) {
  partsSel = initial.slice();
  partsFn = fn;
  $("#parts-q").textContent = t("partsQ", name);
  renderPartsPick();
  $("#sheet-parts").hidden = false;
}
function renderPartsPick() {
  const wrap = $("#parts-pick");
  wrap.innerHTML = "";
  PARTS.forEach((p) => {
    const b = document.createElement("button");
    b.type = "button";
    const i = partsSel.indexOf(p);
    b.className = "chip" + (i >= 0 ? " selected" : "") + (i === 0 && partsSel.length > 1 ? " main" : "");
    b.textContent = t(p);
    b.onclick = () => { if (i >= 0) partsSel.splice(i, 1); else partsSel.push(p); haptic(); renderPartsPick(); };
    wrap.appendChild(b);
  });
}
function closeParts() { $("#sheet-parts").hidden = true; partsFn = null; }
$("#parts-ok").onclick = () => { const fn = partsFn; const ps = partsSel.slice(); closeParts(); if (fn) fn(ps); };
$("#parts-cancel").onclick = closeParts;
$("#sheet-parts").onclick = (e) => { if (e.target.id === "sheet-parts") closeParts(); };

$("#ex-name").addEventListener("input", renderSuggest);
$("#ex-name").addEventListener("keydown", (e) => { if (e.key === "Enter") { e.preventDefault(); pickTyped(); } });
$("#name-next").onclick = pickTyped;
$("#pick-back").onclick = backFromPick;
function backFromPick() {
  if (pickCtx === "do") { showScreen("screen-do"); renderDo(); return; }
  openPlan(planId);
}

/* ------------------------------------------------------------------ */
/*  The wheel                                                          */
/* ------------------------------------------------------------------ */
// ctx: "plan" or "do" — where the exercise lives and where we go back to.
// mode: "new" walks through every field; "known" is prefilled from last time, one
// tap adds it; "edit" changes an exercise already in the plan or the workout.
let W = null;

function openWheel(o) {
  const src = o.item || o.vals || null;
  const name = src ? src.name : o.name;
  const parts = src ? partsOf(src) : (o.parts || []).filter(Boolean);
  const part = parts[0] || "";
  const kind = src ? src.kind : isTimed(name, parts) ? "time" : "reps";
  const vals = { ...DEFAULTS, ...(src ? normItem(src) : {}) };
  if (!o.item) { vals.grp = ""; vals.days = []; } // these belong to the training it came from
  if (!src && TIMED.has(key(name))) vals.time = 60; // a plank isn't ten minutes
  // the wheel works in your unit; a new exercise starts at a weight that suits its body part
  vals.kg = src ? toU(vals.kg) : wscale(part).def;
  let last = o.last || library().get(key(name)) || null;
  if (last) last = { ...last, kg: toU(last.kg), best: toU(last.best || 0) };
  W = {
    ctx: o.ctx, mode: o.mode, item: o.item || null, name, part, parts, kind, vals,
    kg0: src ? { u: vals.kg, kg: src.kg } : null, last,
    field: ORDER[kind][0],
    seen: new Set(o.mode === "new" ? [ORDER[kind][0]] : [...ORDER.reps, ...ORDER.time]),
  };
  $("#wheel-name").textContent = W.name;
  $("#wheel-del").hidden = W.mode !== "edit";
  $("#wheel-kind").hidden = W.mode === "edit" && W.ctx === "do" && W.item.done.length > 0;
  closeInput(false);
  showScreen("screen-wheel");
  buildFields();
  buildTicks();
  renderWheel();
}

// FIELDS, with the weight step that suits this exercise's body part
function fieldCfg(f) {
  if (f !== "kg") return FIELDS[f];
  return { ...FIELDS.kg, step: wscale(W.part).step, max: unit() === "lb" ? 1100 : 500 };
}

function buildFields() {
  const wrap = $("#fields");
  wrap.innerHTML = "";
  wrap.style.gridTemplateColumns = "repeat(" + ORDER[W.kind].length + ", 1fr)";
  ORDER[W.kind].forEach((f) => {
    const b = document.createElement("button");
    b.type = "button";
    b.className = "fcell";
    b.dataset.f = f;
    b.innerHTML = '<span class="fl">' + (f === "kg" ? unit() : t("f_" + f)) + "</span><b></b>";
    b.onclick = () => { setField(f); haptic(); };
    wrap.appendChild(b);
  });
  $("#wheel-kind-use").setAttribute("href", W.kind === "time" ? "#i-timer" : "#i-weight");
}

const lastStep = () => ORDER[W.kind].indexOf(W.field) === ORDER[W.kind].length - 1;

function renderWheel() {
  const f = W.field;
  const cfg = fieldCfg(f);
  const v = W.vals[f];

  $("#wheel-part").textContent = W.parts.length ? partsName(W.parts) : t("addPart");
  $$(".fcell").forEach((c) => {
    const k = c.dataset.f;
    c.classList.toggle("active", k === f);
    c.classList.toggle("todo", !W.seen.has(k));
    c.querySelector("b").textContent = fmtField(k, W.vals[k]);
  });

  // ring: one full turn = `per` steps, extra turns show as a tinted lap behind
  const rev = cfg.step * cfg.per;
  let laps = Math.floor(v / rev);
  let frac = v / rev - laps;
  if (frac < 1e-9 && laps > 0) { laps -= 1; frac = 1; }
  const C = 2 * Math.PI * 128;
  const arc = $("#w-arc");
  arc.style.strokeDasharray = C;
  arc.style.strokeDashoffset = C * (1 - frac);
  $("#w-lap").style.opacity = laps > 0 ? 1 : 0;
  placeOnRing($("#w-thumb"), frac);

  const lastV = W.last && W.last.kind === W.kind ? W.last[f] : null;
  const lastDot = $("#w-last");
  lastDot.style.display = lastV ? "" : "none";
  if (lastV) placeOnRing(lastDot, (lastV / rev) % 1 || 1);

  $("#w-value").textContent = fmtField(f, v);
  $("#w-unit").textContent = f === "kg" ? (v ? unit() : t("bw")) : t("f_" + f);

  // the note under the number: how this compares to last time
  let note = "";
  let beat = false;
  if (lastV != null && ["kg", "reps", "time", "km", "level"].includes(f)) {
    if (f === "kg" && W.last.best && v > W.last.best) { note = t("best"); beat = true; }
    else if (v > lastV) { note = t("plus", f === "time" ? fmtDur(v - lastV) : num(v - lastV)); beat = true; }
    else if (v === lastV) note = t("same");
    else note = t("last", fmtField(f, lastV));
  }
  $("#w-note").textContent = note;
  $("#wheel").classList.toggle("beat", beat);

  renderPresets();
  const goNext = W.mode === "new" && !lastStep();
  $("#wheel-go-use").setAttribute("href", goNext ? "#i-next" : "#i-check");
  $("#wheel-go").setAttribute("aria-label", goNext ? t("next") : t("save"));
  renderExtras();
}

// Under the values: the note, and (in a plan) alternating with the exercise below.
function renderExtras() {
  const nb = $("#wheel-note");
  nb.textContent = W.vals.note || t("addNote");
  nb.classList.toggle("none", !W.vals.note);
  const inPlan = W.ctx === "plan" && W.mode === "edit";
  renderItemDays(inPlan ? plan().days : []);
  const items = inPlan ? plan().items : [];
  const next = items[items.indexOf(W.item) + 1];
  const alt = $("#wheel-alt");
  alt.hidden = !next;
  if (!next) return;
  const on = !!W.item.grp && next.grp === W.item.grp;
  alt.classList.toggle("on", on);
  alt.setAttribute("aria-pressed", on);
  alt.setAttribute("aria-label", t("altWith", next.name));
  $("#wheel-alt-lbl").textContent = t("altWith", next.name);
}
// A training done on several days: which of them include this exercise.
function renderItemDays(days) {
  const wrap = $("#wheel-days");
  wrap.innerHTML = "";
  wrap.hidden = days.length < 2;
  if (wrap.hidden) return;
  const it = W.item;
  const on = it.days.length ? it.days : days;
  MON_FIRST.filter((d) => days.includes(d)).forEach((d) => {
    const b = document.createElement("button");
    b.type = "button";
    b.className = "day word" + (on.includes(d) ? " on" : "");
    b.textContent = dayName(d, "short");
    b.setAttribute("aria-pressed", on.includes(d));
    b.onclick = () => {
      const now = okDays(on.includes(d) ? on.filter((x) => x !== d) : on.concat(d));
      if (!now.length) return; // never: that's what the bin is for
      it.days = now.length === days.length ? [] : now;
      W.vals.days = it.days;
      haptic();
      save();
      renderExtras();
    };
    wrap.appendChild(b);
  });
}
$("#wheel-note").onclick = () => {
  closeInput(true);
  askNote(W.name, W.vals.note || "", (v) => {
    W.vals.note = v;
    if (W.item) saveNote(W.item, v);
    renderExtras();
  });
};
$("#wheel-alt").onclick = () => {
  const items = plan().items;
  const it = W.item;
  const next = items[items.indexOf(it) + 1];
  if (it.grp && next.grp === it.grp) {
    // split here: those up to this one, and those after it
    const ms = mates(items, it);
    const i = ms.indexOf(it);
    [ms.slice(0, i + 1), ms.slice(i + 1)].forEach((g) => { const id = g.length > 1 ? uid() : ""; g.forEach((x) => { x.grp = id; }); });
  } else {
    const id = it.grp || uid();
    mates(items, next).forEach((x) => { x.grp = id; });
    it.grp = id;
  }
  W.vals.grp = it.grp;
  haptic();
  save();
  renderExtras();
};

function placeOnRing(el, frac) {
  const a = frac * 2 * Math.PI - Math.PI / 2;
  el.setAttribute("cx", 150 + 128 * Math.cos(a));
  el.setAttribute("cy", 150 + 128 * Math.sin(a));
}

// One small tick per step, like detents on a click wheel.
function buildTicks() {
  const per = fieldCfg(W.field).per;
  let html = "";
  for (let i = 0; i < per; i++) {
    const a = (i / per) * 2 * Math.PI - Math.PI / 2;
    const c = Math.cos(a), s = Math.sin(a);
    html += '<line class="w-tick" x1="' + (150 + 100 * c) + '" y1="' + (150 + 100 * s) + '" x2="' + (150 + 106 * c) + '" y2="' + (150 + 106 * s) + '"/>';
  }
  $("#w-ticks").innerHTML = html;
}

function renderPresets() {
  const f = W.field;
  const v = W.vals[f];
  const wrap = $("#presets");
  wrap.innerHTML = "";
  const chip = (label, val, cls, advance) => {
    const b = document.createElement("button");
    b.type = "button";
    b.className = "chip " + (cls || "") + (val === v && !cls ? " selected" : "");
    b.textContent = label;
    b.onclick = () => {
      setVal(val, true);
      if (advance && W.mode === "new" && !lastStep()) setTimeout(nextField, 140);
    };
    wrap.appendChild(b);
  };
  if (f === "kg") {
    const st = fieldCfg("kg").step;
    chip("−" + num(st * 2), Math.max(0, v - st * 2), "nudge");
    chip("−" + num(st), Math.max(0, v - st), "nudge");
    if (W.last && W.last.kind === "reps" && W.last.kg !== v) chip(t("lastChip", fmtField("kg", W.last.kg)), W.last.kg, "");
    else chip(t("bwShort"), 0, "");
    chip("+" + num(st), v + st, "nudge");
    chip("+" + num(st * 2), v + st * 2, "nudge");
  } else {
    PRESETS[f].forEach((p) => chip(fmtField(f, p), p, "", true));
  }
}

function setVal(v, fromTap) {
  const cfg = fieldCfg(W.field);
  v = Math.min(cfg.max, Math.max(cfg.min, Math.round(v * 100) / 100));
  if (v === W.vals[W.field]) return false;
  W.vals[W.field] = v;
  if (fromTap) haptic();
  renderWheel();
  return true;
}

function setField(f) {
  if (W.field === f) return;
  closeInput(true);
  W.field = f;
  W.seen.add(f);
  buildTicks();
  renderWheel();
}

function nextField() {
  const o = ORDER[W.kind];
  const i = o.indexOf(W.field);
  if (i < o.length - 1) { setField(o[i + 1]); haptic(); }
}

$("#wheel-part").onclick = () => {
  // tap the tag to choose the body parts
  closeInput(true);
  askParts(W.name, W.parts, (ps) => {
    const was = wscale(W.part).def;
    W.parts = ps;
    W.part = ps[0] || "";
    // an untouched starting weight follows the new body part
    if (W.mode === "new" && W.vals.kg === was) W.vals.kg = wscale(W.part).def;
    renderWheel();
  });
};

$("#wheel-kind").onclick = () => {
  // reps ↔ time
  W.kind = W.kind === "time" ? "reps" : "time";
  W.field = ORDER[W.kind][0];
  W.seen.add(W.field);
  haptic();
  buildFields();
  buildTicks();
  renderWheel();
};

$("#wheel-go").onclick = () => {
  closeInput(true);
  if (W.mode === "new" && !lastStep()) return nextField();
  commitWheel();
};

function leaveWheel() {
  closeInput(false);
  if (W.ctx === "do") { showScreen("screen-do"); renderDo(); }
  else if (W.mode === "edit") openPlan(planId);
  else openPick(W.ctx);
}
$("#wheel-back").onclick = leaveWheel;

$("#wheel-del").onclick = () => {
  const snap = snapshot();
  if (W.ctx === "do") {
    const a = state.active;
    const i = a.items.indexOf(W.item);
    a.items.splice(i, 1);
    if (!a.items.length) state.active = null;
    else a.idx = Math.min(a.idx, a.items.length - 1);
  } else {
    plan().items = plan().items.filter((it) => it !== W.item);
  }
  save();
  const name = W.name;
  if (W.ctx === "do" && state.active) { showScreen("screen-do"); renderDo(); }
  else if (W.ctx === "do") { showScreen("screen-home"); renderHome(); }
  else openPlan(planId);
  toast(t("removed", name), false, { label: t("undo"), fn: () => restore(snap) });
};

function commitWheel() {
  const v = { ...W.vals, name: W.name, part: W.part, parts: W.parts, kind: W.kind };
  // back to kg; an unchanged weight keeps its exact stored value
  v.kg = W.kg0 && W.kg0.u === v.kg ? W.kg0.kg : fromU(v.kg);
  if (W.kind === "time") v.sets = 1;
  if (W.mode === "edit") {
    Object.assign(W.item, normItem({ ...v, id: W.item.id }));
    if (W.ctx === "do") W.item._over = false;
  } else if (W.ctx === "do") {
    // an extra for today: the finish asks whether it joins the plan
    const a = state.active;
    const wasDone = a.items.every(complete);
    a.items.push({ ...normItem(v), extra: true, done: [], run: null });
    if (wasDone || a.phase === "ready") goTo(a.items.length - 1);
  } else {
    const tr = plan();
    tr.items.push(normItem(v));
    autoName(tr);
  }
  if (W.part) pickPart = W.part;
  save();
  if (W.ctx === "do") { showScreen("screen-do"); renderDo(); }
  else openPlan(planId);
  if (W.mode !== "edit") toast(t("added", W.name));
}

/* turning: the angle your finger moves around the centre becomes steps */
(function wheelGestures() {
  const el = $("#wheel");
  let drag = null;

  const angleAt = (e) => {
    const r = el.querySelector("svg").getBoundingClientRect();
    const cx = r.left + r.width / 2, cy = r.top + r.height / 2;
    return (Math.atan2(e.clientY - cy, e.clientX - cx) * 180) / Math.PI;
  };

  el.addEventListener("pointerdown", (e) => {
    // the middle is for typing; everything around it turns
    if (!W || !$("#w-input").hidden || e.target.closest("#w-center")) return;
    drag = { id: e.pointerId, last: angleAt(e), acc: 0 };
    el.setPointerCapture(e.pointerId);
    el.classList.add("turning");
    e.preventDefault();
  });

  el.addEventListener("pointermove", (e) => {
    if (!drag || e.pointerId !== drag.id) return;
    const a = angleAt(e);
    let d = a - drag.last;
    if (d > 180) d -= 360;
    if (d < -180) d += 360;
    drag.last = a;
    drag.acc += d;
    const cfg = fieldCfg(W.field);
    const deg = 360 / cfg.per;
    while (Math.abs(drag.acc) >= deg) {
      const dir = Math.sign(drag.acc);
      drag.acc -= dir * deg;
      // land on the step grid, so 44.1 lb turns to 45, not 46.6
      const q = W.vals[W.field] / cfg.step;
      const to = (dir > 0 ? Math.floor(q + 1e-6) + 1 : Math.ceil(q - 1e-6) - 1) * cfg.step;
      if (setVal(to, false)) click();
    }
  });

  const end = (e) => {
    if (!drag || e.pointerId !== drag.id) return;
    drag = null;
    el.classList.remove("turning");
  };
  el.addEventListener("pointerup", end);
  el.addEventListener("pointercancel", end);
})();

/* tap the number to type it */
$("#w-center").onclick = () => {
  const inp = $("#w-input");
  const f = W.field;
  const v = W.vals[f];
  inp.value = (f === "kg" || f === "km" || f === "level") && !v ? "" : fmtField(f, v);
  inp.placeholder = f === "rest" || f === "time" ? "m:ss" : f === "kg" ? unit() : t("f_" + f);
  inp.inputMode = f === "kg" || f === "km" ? "decimal" : f === "rest" || f === "time" ? "text" : "numeric";
  inp.hidden = false;
  inp.focus();
  inp.select();
};

function parseTyped(f, s) {
  s = String(s).trim().replace(",", ".");
  if (!s) return f === "kg" || f === "km" || f === "level" ? 0 : null;
  if (f === "rest" || f === "time") {
    if (s.includes(":")) {
      const p = s.split(":").map((x) => parseInt(x, 10) || 0);
      return p.length === 3 ? p[0] * 3600 + p[1] * 60 + p[2] : p[0] * 60 + p[1];
    }
    const n = parseFloat(s);
    if (isNaN(n)) return null;
    // a small number means minutes ("2" = 2 min), a big one seconds
    return f === "time" ? (n <= 300 ? Math.round(n * 60) : Math.round(n)) : n < 10 ? Math.round(n * 60) : Math.round(n);
  }
  const n = parseFloat(s);
  return isNaN(n) ? null : f === "kg" || f === "km" ? n : Math.round(n);
}

function closeInput(apply) {
  const inp = $("#w-input");
  if (inp.hidden) return;
  inp.hidden = true;
  if (apply && W) {
    const v = parseTyped(W.field, inp.value);
    if (v != null) setVal(v, true);
  }
  inp.blur();
}

$("#w-input").addEventListener("keydown", (e) => {
  if (e.key === "Enter") {
    e.preventDefault();
    closeInput(true);
    if (W.mode === "new") nextField();
  }
});
$("#w-input").addEventListener("blur", () => closeInput(true));

/* ------------------------------------------------------------------ */
/*  History                                                            */
/* ------------------------------------------------------------------ */
function doneLine(it) {
  if (it.kind === "time") {
    const d = it.done[0];
    return ic("timer", "xs") + fmtDur(d.time) + (d.km ? " · " + num(d.km) + " km" : "") + (d.level ? " · L" + d.level : "");
  }
  const d = it.done;
  const kgs = d.map((x) => x.kg || 0);
  const reps = d.map((x) => x.reps);
  const same = reps.every((r) => r === reps[0]);
  const oneKg = kgs.every((k) => k === kgs[0]);
  if (oneKg) return (same ? d.length + "×" + reps[0] : reps.join("/")) + (kgs[0] ? " · " + fmtKg(kgs[0]) + " " + unit() : "");
  // the weight changed between sets: every set as reps × weight
  return d.map((x) => x.reps + "×" + fmtKg(x.kg)).join(" · ") + " " + unit();
}

function renderHistory() {
  const wrap = $("#hist-list");
  wrap.innerHTML = "";
  if (!state.workouts.length) {
    wrap.innerHTML = '<div class="empty">' + t("noWorkouts") + "</div>";
    return;
  }
  let month = "";
  state.workouts.slice().reverse().forEach((w) => {
    const d = new Date(w.start);
    const m = d.toLocaleDateString(t("locale"), { month: "long", year: "numeric" });
    if (m !== month) {
      month = m;
      const h = document.createElement("div");
      h.className = "month";
      h.textContent = m;
      wrap.appendChild(h);
    }
    const st = workoutStats(w);
    const el = document.createElement("div");
    el.className = "hw";
    el.innerHTML =
      '<div class="hw-top"><span class="hw-date">' +
      escapeHtml(d.toLocaleDateString(t("locale"), { weekday: "short", day: "numeric", month: "short" })) +
      (w.name ? ' <span class="hw-name">' + escapeHtml(w.name) + "</span>" : "") +
      '</span><span class="hw-meta">' + statsHtml(st) + "</span></div>" +
      (w.segs && w.segs.length ? '<div class="timeline small">' + lineHtml(w) + "</div>" : "") +
      '<div class="split">' + splitHtml(w) + "</div>" +
      '<div class="hw-acts"><button class="mini-btn rep" type="button" aria-label="' + t("start") + '">' + ic("again") + "</button>" +
      '<button class="mini-btn del" type="button" aria-label="' + t("del") + '">' + ic("trash") + "</button></div>";
    el.querySelector(".rep").onclick = () => {
      if (state.active) { toast(t("finishFirst"), true); return; }
      // do it again: its training if it still exists, else just this once (no new training)
      const tr = state.trainings.find((x) => x.id === w.trainingId);
      if (tr) startTraining(tr.id);
      else startWorkout(w.name || t("training"), w.items.map((it) => normItem({ ...it, id: undefined })), null);
    };
    const del = () => {
      const snap = snapshot();
      state.workouts = state.workouts.filter((x) => x !== w);
      save(); renderHistory();
      toast(t("wDeleted"), false, { label: t("undo"), fn: () => restore(snap) });
    };
    el.querySelector(".del").onclick = del;
    wrap.appendChild(swipeToDelete(el, del));
  });
}

/* ------------------------------------------------------------------ */
/*  Settings                                                           */
/* ------------------------------------------------------------------ */
function renderSettings() {
  $$("#opt-lang button").forEach((b) => b.classList.toggle("on", b.dataset.v === lang()));
  $$("#opt-unit button").forEach((b) => b.classList.toggle("on", b.dataset.v === unit()));
  $("#opt-sound").classList.toggle("on", state.settings.sound);
  $("#opt-awake").classList.toggle("on", state.settings.awake);
}
$$("#opt-lang button").forEach((b) => (b.onclick = () => { state.settings.lang = b.dataset.v; save(); haptic(); applyLang(); renderSettings(); }));
$$("#opt-unit button").forEach((b) => (b.onclick = () => { state.settings.unit = b.dataset.v; save(); haptic(); renderSettings(); }));
$("#opt-sound").onclick = () => { state.settings.sound = !state.settings.sound; save(); renderSettings(); if (state.settings.sound) click(); };
$("#opt-awake").onclick = () => { state.settings.awake = !state.settings.awake; save(); renderSettings(); keepAwake(); };

$("#export").onclick = () => {
  const blob = new Blob([JSON.stringify(state, null, 2)], { type: "application/json" });
  const a = document.createElement("a");
  a.href = URL.createObjectURL(blob);
  a.download = "gym-log-" + new Date().toISOString().slice(0, 10) + ".json";
  document.body.appendChild(a);
  a.click();
  setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 1000);
};
$("#import").onclick = () => $("#import-file").click();
$("#import-file").onchange = async (e) => {
  const file = e.target.files[0];
  e.target.value = "";
  if (!file) return;
  try {
    const v = JSON.parse(await file.text());
    if (!v || !Array.isArray(v.workouts)) throw new Error("bad");
    if (!confirm(t("replace", v.workouts.length))) return;
    const snap = snapshot();
    state = migrate(v);
    save();
    applyLang();
    toast(t("imported"), false, { label: t("undo"), fn: () => restore(snap) });
  } catch (err) {
    toast(t("badBackup"), true);
  }
};
$("#wipe").onclick = () => {
  if (!confirm(t("wipeQ"))) return;
  const snap = snapshot();
  const keep = state.settings;
  state = blank();
  state.settings = keep;
  save();
  renderSettings();
  toast(t("erased"), false, { label: t("undo"), fn: () => restore(snap) });
};

/* ------------------------------------------------------------------ */
/*  Navigation                                                         */
/* ------------------------------------------------------------------ */
$("#go-history").onclick = () => { renderHistory(); showScreen("screen-history"); };
$("#hist-back").onclick = () => { showScreen("screen-home"); renderHome(); };
$("#go-settings").onclick = () => { renderSettings(); showScreen("screen-settings"); };
$("#set-back").onclick = () => { showScreen("screen-home"); renderHome(); };
$("#toast-act").onclick = () => {
  const fn = toastAction;
  $("#toast").hidden = true;
  toastAction = null;
  if (fn) fn();
};

/* ------------------------------------------------------------------ */
/*  Language (Settings)                                                */
/* ------------------------------------------------------------------ */
function applyLang() {
  document.documentElement.lang = lang();
  $$("[data-i18n]").forEach((el) => (el.textContent = t(el.dataset.i18n)));
  $$("[data-i18n-ph]").forEach((el) => (el.placeholder = t(el.dataset.i18nPh)));
  $$("[data-i18n-aria]").forEach((el) => el.setAttribute("aria-label", t(el.dataset.i18nAria)));
  // whatever is on screen re-renders in the new language
  renderHome();
  if (onScreen("screen-pick")) { renderParts(); renderSuggest(); }
  if (onScreen("screen-wheel") && W) { buildFields(); renderWheel(); }
  if (onScreen("screen-plan") && plan()) renderPlan();
  if (onScreen("screen-do") && state.active) renderDo();
  if (onScreen("screen-history")) renderHistory();
}

/* ------------------------------------------------------------------ */
/*  Boot                                                               */
/* ------------------------------------------------------------------ */
save(); // stores the migrated shape
applyLang();
// a workout left running opens straight on it
if (state.active) { showScreen("screen-do"); renderDo(); }
keepAwake();
// ask the browser not to clear our data when space runs low
if (navigator.storage && navigator.storage.persist) navigator.storage.persist().catch(() => {});
if ("serviceWorker" in navigator) {
  window.addEventListener("load", () => navigator.serviceWorker.register("sw.js").catch(() => {}));
}
