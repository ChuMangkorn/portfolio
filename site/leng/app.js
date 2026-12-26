import { openLanterns } from "./lantern.js";
import { letters } from "./messages.js";
import { words } from "./words.js";
import { sound } from "./sound.js";
import { write } from "./writing.js";

const dragon = import("./dragon.js").catch(() => ({})); // without it the note still leaves, only without a dragon
const find = (selector) => document.querySelector(selector);
const own = find("#own");
const calm = matchMedia("(prefers-reduced-motion: reduce)");

let language = navigator.language.startsWith("th") ? "th" : "en";
let letter = letters[0];
let step = "read"; // read, checking, checked, full, almost, missed, sending, end
let gaps = {}; // line -> "missing", "different" or "unsure"
let peek = null; // a shut line the visitor points at, or "all"
let notice = ""; // name of a message in words.js
let doubted = false; // Leng still doubts a line that is already in the note: the person may send it anyway
let live = null;
let big, small;

const LONGEST = 800; // what src/worker.js takes
let made; // gives the note's text in each language, null once the visitor has written in it
const startNote = () => letter.note[language];
const noteText = () => own.innerText.replace(/\u00a0/g, " ").replace(/\n+$/, "");
const setNote = (text) => (own.textContent = text);
const prepare = (texts) => { made = texts; setNote(texts(language)); };

// ---- the letter in the page: what a screen reader reads and what the paper is drawn from
function build() {
  document.body.classList.toggle("long", letter.lines.length > 8);
  find("ol").replaceChildren(
    ...letter.lines.map((line, i) => {
      const row = document.createElement("li");
      row.className = "row";
      row.dataset.line = i + 1;
      for (const [name, text, lang] of [["ja", line.ja, "ja"], ["gloss", line[language], language], ["why", "", language]]) {
        if (text === undefined) continue;
        const block = document.createElement("div");
        block.className = name;
        block.lang = lang;
        block.textContent = text;
        if (name === "gloss") block.dataset.ink = "#1c2322";
        if (name === "why") block.dataset.ink = "#8a0303";
        row.append(block);
      }
      return row;
    }),
  );
}

const marked = () => (step === "missed" ? letter.missed[language] : step === "checked" ? gaps : {});
const reading = () => step === "read" || step === "checking";

function paint() {
  const t = words[language];
  const asks = letter.lines.filter((line) => line.en).length;
  const count = Object.keys(gaps).length;
  const [heading, line] = { read: t.read(asks), checking: t.checking, checked: t.found(count), full: made ? t.full : t.clear, almost: t.almost, missed: t.missed, sending: t.full, end: t.arrived(!made, letter === letters[0]) }[step];
  document.documentElement.lang = language;
  document.title = t.title;
  find("#what").textContent = t.what;
  if (find("h1").textContent !== heading) find("h1").textContent = heading;
  find("#line").textContent = t[notice] ?? line;
  find("#from").textContent = letter.from[language];
  find("#to").textContent = step === "end" ? t.there : t.note;
  document.body.classList.toggle("arrived", step === "end");
  find("#foot").textContent = t.foot;
  find("#sound").textContent = t.sound;
  find("#leave").textContent = t.close;
  find("#sound").setAttribute("aria-pressed", sound.on);
  find("#story").textContent = t.story;
  const button = find("#main");
  button.textContent = { read: t.check, checking: t.check, checked: doubted ? t.anyway : t.put(count), full: t.send, almost: t.miss, missed: t.mend, sending: t.send, end: letter === letters[0] ? t.next : t.again }[step];
  button.disabled = step === "checking" || step === "sending";
  find("#rest").textContent = t.rest;
  find("#rest").hidden = !(step === "read" && noteText() !== startNote());
  document.querySelectorAll("#lang button").forEach((b) => b.setAttribute("aria-pressed", b.dataset.l === language));
  const closed = step === "sending" || step === "end";
  own.contentEditable = "false";
  own.setAttribute("aria-readonly", true);
  const marks = marked();
  document.querySelectorAll(".row").forEach((row) => {
    const n = +row.dataset.line, mark = marks[n], info = letter.lines[n - 1];
    row.classList.toggle("shut", !reading() && !mark && peek !== n && peek !== "all");
    const why = row.querySelector(".why");
    const text = !mark ? "" : step === "missed" ? mark : (mark !== "missing" && noteText() === startNote() && info.why?.[language]) || t[mark];
    if (why.textContent !== text) why.textContent = text;
  });
  find("#folds").hidden = !["checked", "full", "almost", "missed", "sending"].includes(step); // while sending it is unseen but keeps its place, so the lanterns do not move
  find("#folds").disabled = step === "sending";
  find("#folds").textContent = peek === "all" ? t.shut : t.open;
  if (letter.missed && ["missed", "full", "sending", "end"].includes(step)) { find("#after table").hidden = find("#story").hidden = false; }
  find("#after table").replaceChildren(
    ...t.table.map((cells, r) => {
      const row = document.createElement("tr");
      row.append(...cells.map((cell, c) => Object.assign(document.createElement(r && c ? "td" : "th"), { textContent: cell })));
      return row;
    }),
  );
  paper();
}

// ---- the page's text goes on the paper
function paper() {
  if (!live) return;
  const sharp = Math.min(3, Math.max(2, devicePixelRatio || 1));
  const marks = marked();
  const rows = [...document.querySelectorAll(".row")].map((row) => ({ id: "r" + row.dataset.line, element: row, shut: row.classList.contains("shut"), mark: marks[row.dataset.line] ? "#c8140c" : null, blocks: [...row.children] }));
  if (step !== "end") { const a = write(find("#letter .paper"), rows, live.SHUT, sharp); big.lay(a.folds, a.picture); }
  const b = write(find("#note .paper"), [{ id: "note", element: own, blocks: [own], gap: false }], live.SHUT, sharp);
  small.lay(b.folds, b.picture);
  place();
}
let sea = 1e6; // where the water should stand; it gets there gently when the page grows or shrinks
function place() {
  if (!live) return;
  for (const [it, id] of [[big, "#letter"], [small, "#note"]]) {
    if (it.held || (it === big && step === "end")) continue;
    const box = find(id + " .paper").getBoundingClientRect();
    it.x = box.left + box.width / 2 + scrollX;
    it.top = box.top + scrollY;
    it.R = box.width / 2;
  }
  const main = find("main").getBoundingClientRect();
  sea = main.bottom + scrollY - (innerWidth <= 760 ? 96 : 168);
}

// ---- what happens
const go = (next) => { step = next; peek = null; notice = ""; doubted = false; paint(); find("h1").focus({ preventScroll: true }); };
const wait = (ms) => new Promise((done) => setTimeout(done, calm.matches ? Math.min(ms, 60) : ms));

async function ask(note) {
  const response = await fetch("/api/check", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ message: letter.id, note }), signal: AbortSignal.timeout(40_000) });
  const answer = await response.json();
  if (!response.ok) throw Object.assign(new Error(answer.error), { status: response.status });
  const found = {};
  for (const { line, status } of answer.points) if (status !== "told" && letter.lines[line - 1]?.en && found[line] !== "missing") found[line] = status;
  return found;
}

const tell = (name) => { notice = name; paint(); if (find("#line").getBoundingClientRect().top < 0) show(true); };
const refuse = (name) => { step = "read"; tell(name); };
let turn = 0; // goes up when the note changes, so that an answer about the old words is dropped
async function check() {
  const note = noteText(), recorded = note === startNote();
  if (note.trim().length < 2) return refuse("empty");
  if (note.trim().length > LONGEST) return refuse("long");
  const mine = ++turn;
  go("checking");
  if (big) { big.brightWant = 0.42; small.brightWant = 1.5; }
  let found, trouble;
  try { [found] = await Promise.all([recorded ? letter.known[language] : ask(note), wait(1100)]); } catch (error) { trouble = error; }
  if (mine !== turn) return;
  light();
  if (trouble) return refuse({ 429: "slow", 503: "tired" }[trouble.status] ?? "away");
  if (recorded) made ??= (l) => letter.note[l];
  gaps = found;
  big?.wave(0, 0.022);
  sound.play("fold");
  go(Object.keys(gaps).length ? "checked" : "full");
  if (step === "checked") show();
}
const light = () => { if (big) big.brightWant = small.brightWant = 1; };

// On a small screen the lanterns hang one under the other: bring the first marked line into sight, or go back to the note.
function show(back) {
  const row = back ? null : document.querySelector(`.row[data-line="${Object.keys(marked())[0]}"]`), box = row?.getBoundingClientRect();
  if (row && box.top > 60 && box.bottom < innerHeight * 0.72) return;
  if (!row && scrollY < 40) return;
  // where the button does not stay in view by itself, it must not leave it
  const stays = getComputedStyle(find("#go")).position === "fixed" || getComputedStyle(find("#say")).position === "sticky";
  const top = !row ? 0 : stays ? box.top + scrollY - innerHeight * 0.3 : scrollY + Math.max(0, Math.min(box.bottom - innerHeight + 40, find("#main").getBoundingClientRect().top - 12));
  scrollTo({ top, behavior: calm.matches ? "auto" : "smooth" });
}

function fill(text, l, found) {
  const lines = text.split("\n");
  for (const n of Object.keys(found)) {
    const { put, instead } = letter.lines[n - 1];
    const at = instead ? lines.findIndex((line) => instead.test(line)) : -1;
    if (lines.includes(put[l])) continue;
    if (at >= 0) lines[at] = put[l];
    else lines.push(put[l]);
  }
  return lines.join("\n");
}
function putIn() {
  if (made) { // the prepared note: what Leng says to the filled-in one is recorded too
    prepare((l) => letter.after?.[l] ?? fill(letter.note[l], l, letter.known[l]));
    gaps = {};
    sound.play("rustle");
    if (!letter.missed) sound.play("chime", 0.35);
    go(letter.missed ? "almost" : "full");
    return show(true);
  }
  const filled = fill(noteText(), language, gaps);
  if (filled === noteText()) { doubted = true; return tell("stuck"); }
  setNote(filled);
  sound.play("rustle");
  show(true);
  return check(); // a visitor's note may say the opposite further up: Leng reads it again
}
function mend() {
  prepare((l) => letter.mended[l]);
  sound.play("rustle");
  sound.play("chime", 0.35);
  go("full");
  show(true);
}

// The big lantern lets go of its nail and carries the note away.
async function send() {
  go("sending");
  scrollTo({ top: 0, behavior: "auto" });
  document.body.classList.add("sending");
  const { dragonPath } = await dragon;
  if (live && dragonPath && !calm.matches) {
    const flight = dragonPath(big, small, { width: innerWidth, height: innerHeight, scroll: scrollY });
    const wide = innerWidth; // a room of another size has no way for this flight
    big.held = small.held = true;
    big.fly(flight.path);
    sound.play("dragon");
    // by the picture's own clock: a slow machine shows the same flight, only later
    await Promise.race([new Promise((done) => (carry = (dt) => (flight.carry(dt) || innerWidth !== wide) && done())), live.lost]);
    carry = null;
  } else {
    if (big) big.brightWant = small.brightWant = 0; // without the flight the light simply goes out
    await new Promise((done) => setTimeout(done, 900));
    light();
  }
  document.body.classList.remove("sending");
  hang();
  if (big) big.folds = [];
  go("end");
  sound.play("chime", 0.5);
}
// Both lanterns come down on their cords, back in their own shape.
function hang() {
  if (big) for (const it of [big, small]) { it.held = false; it.flight = null; it.scale = 1; it.folds = []; it.lift = -innerHeight * 0.9; it.liftV = 0; it.swing = 0.05; it.swingV = 0; }
}
let carry = null;

function turnTo(next) {
  letter = next;
  gaps = {};
  step = "read";
  peek = null;
  notice = "";
  doubted = false;
  hang();
  build();
  prepare((l) => letter.note[l]);
  scrollTo({ top: 0, behavior: "auto" });
  paint();
  find("h1").focus({ preventScroll: true });
}

find("#main").addEventListener("click", () => {
  if (performance.now() - pressed < 450) return; // a double click must not run past the answer
  pressed = performance.now();
  ({ read: check, checked: () => (doubted ? send() : putIn()), full: send, almost: () => (sound.play("fold"), go("missed"), show()), missed: mend, end: () => turnTo(letters[letter === letters[0] ? 1 : 0]) })[step]?.();
});
let pressed = -Infinity;

own.addEventListener("input", () => {
  made = null;
  doubted = false;
  turn++;
  light();
  if (step !== "read") { step = "read"; gaps = {}; } // a changed note has to be read again
  notice = "";
  paint();
});
find("#rest").addEventListener("click", () => { prepare((l) => letter.note[l]); notice = ""; paint(); own.focus(); });
find("#sound").addEventListener("click", async () => { await sound.turn(!sound.on); paint(); sound.play("chime"); });
find("#lang").addEventListener("click", (event) => {
  const to = event.target.dataset.l;
  if (!to || to === language || step === "checking" || step === "sending") return;
  language = to;
  if (made) setNote(made(to));
  if (made && step === "checked") gaps = letter.known[to];
  build();
  paint();
});
// A shut fold opens while someone points at it, so that nothing is out of reach.
find("#folds").addEventListener("click", () => { peek = peek === "all" ? null : "all"; paint(); });
const point = (n) => { if (peek !== n && peek !== "all") { peek = n; paint(); } };
find("ol").addEventListener("pointerover", (event) => { const row = event.target.closest(".row"); if (event.pointerType === "mouse" && row && !reading()) point(+row.dataset.line); });
find("#letter").addEventListener("pointerleave", (event) => event.pointerType === "mouse" && point(null));
find("ol").addEventListener("click", (event) => { const row = event.target.closest(".row"); if (row && !reading()) point(peek === +row.dataset.line ? null : +row.dataset.line); });

// Opened over the portfolio page: it brings its own way out, and tells the page when there is something to see.
const outer = parent === window ? null : parent;
const leave = () => {
  outer?.postMessage("leave-leng", "*"); // in braces: Safari sends it from the wrong window when the arrow returns it
};
find("#leave").hidden = !outer;
document.body.classList.toggle("inside", Boolean(outer));
find("#leave").addEventListener("click", leave);
addEventListener("keydown", (event) => {
  if (event.key !== "Escape" || event.isComposing) return;
  if (document.activeElement === own) own.blur(); // first out of the note, then out of the page
  else leave();
});

build();
prepare((l) => letter.note[l]);
paint();
await Promise.all([document.fonts.load('400 19px Brush', "願"), document.fonts.load('500 17px Plain', "กA")]).catch(() => {});
try {
  live = openLanterns(find("#live"));
  big = live.add({ tint: [0.93, 1.0, 1.01], power: 5.6, seed: 1.3 });
  small = live.add({ tint: [1.0, 0.91, 0.76], power: 5.6, seed: 6.1 });
  document.body.classList.add("live");
  live.onFrame = (dt, t) => { const { scene } = live; scene.scroll = scrollY; scene.water = calm.matches || Math.abs(sea - scene.water) > 2000 ? sea : scene.water + (sea - scene.water) * (1 - Math.exp(-dt * 5)); carry?.(dt, t); };
  live.lost.then(() => { live = big = small = null; document.body.classList.remove("live"); document.querySelectorAll(".row").forEach((row) => (row.style.height = "")); });
  paint();
  live.start();
  addEventListener("resize", () => paper());
} catch (error) {
  console.info("Plain paper instead of lanterns:", error.message);
  document.body.classList.remove("live");
}
outer?.postMessage("leng-ready", "*");
window.__o = { get s() { return { step, language, letter: letter.id, gaps, own: !made, note: noteText(), live: Boolean(live) }; }, get live() { return live; }, get lanterns() { return [big, small]; } };
