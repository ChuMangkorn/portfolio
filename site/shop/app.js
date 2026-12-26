import { MOST_ORDERS } from "./rule.js";
import { framing, openShopView, WIDEST } from "./shopview.js";
import { hear, setSound, soundIsOn } from "./sound.js";
import { forgetServer, openTable, terminalTest } from "./table.js";
import { words } from "./words.js";

const find = (selector) => document.querySelector(selector);
const baht = (amount) => "฿" + amount;
const newOrderNumber = () => crypto.randomUUID().slice(0, 8);
const EMPTY = { orders: [], bill: 0, log: [] };
const TABLES = ["s0", "s1", "s2", "s3", "s4", "s5", "e1", "e2"]; // s = so many bowls on the table, e = the same with an egg

let language = navigator.language.startsWith("th") ? "th" : "en";
let round = 1; // 1 slow internet, 2 the connection drops
let mine = 0; // 0 the usual system, 1 the one with order numbers
let seen = 0; // how much of round 1 the visitor has met, decides which switches show
let visit = 0; // goes up on every restart, so answers from an earlier table are ignored
let screen, caption, message, presses, inFlight, cooking, served, wantsEgg, orderNumber, table, isReal, shown;
let live = null; // the moving picture, once it is ready
let lastPress = 0;
let timers = [];

function later(ms, action) {
  timers.push(setTimeout(action, ms));
}

// Long enough to read what is happening before the answer replaces it.
const pause = (ms) => new Promise((done) => later(ms, done));

function go(nextScreen, nextCaption = caption) {
  screen = nextScreen;
  caption = nextCaption;
  message = "";
  paint();
}

function start(nextRound = round, nextMine = mine) {
  visit++;
  timers.forEach(clearTimeout);
  timers = [];
  round = nextRound;
  mine = nextMine;
  presses = inFlight = cooking = served = 0;
  wantsEgg = false;
  orderNumber = newOrderNumber();
  table = null; // opened by the first order, so a visitor who only looks costs the server nothing
  shown = EMPTY;
  go(round === 1 ? "open" : "open2");
}

// Runs one call to the shop. After a restart the old call simply never comes back.
async function atTable(call) {
  const now = visit;
  const never = new Promise(() => {});
  try {
    const opened = await (table ??= openTable());
    if (now === visit && isReal !== opened.real) {
      isReal = opened.real;
      paintShop();
    }
    const answer = await call(opened);
    return now === visit ? answer : never;
  } catch (error) {
    if (now === visit) throw error;
    return never;
  }
}

// Answers may arrive in any order: a table with fewer lines in its log is an older one.
function show(next, answer) {
  if (next.log.length < shown.log.length) return;
  shown = next;
  if (message === "quiet") {
    message = ""; // it is no longer quiet
    paint();
  }
  paintShop(answer);
}

async function send(order) {
  const key = mine ? orderNumber : null; // the only difference the shop sees between the two systems
  const answer = await atTable((shop) => shop.order({ key, egg: false, ...order }));
  if (!answer.table) throw new Error(answer.did);
  show(answer.table, answer);
  return answer;
}

const lookInKitchen = async () => show(await atTable((shop) => shop.view()));

function trouble(error) {
  if (error.status !== 404) forgetServer(); // 404: the table was cleaned after half an hour, a new one will do
  start();
  message = "newTable";
  paint();
}

// Counted from the orders, not from the answers: an answer can get lost on the way, the order is still in the kitchen.
function serveNewBowls() {
  for (; cooking < shown.orders.length; cooking++) {
    later(700, () => {
      served++;
      hear("bowl", 0.96 + Math.random() * 0.08);
      paintShop();
    });
  }
}

// Round 2: the kitchen keeps cooking until the guest has an answer, then everything comes at once.
function serveAll() {
  go("done2");
  shown.orders.forEach((_, i) =>
    later(400 + i * 450, () => {
      served = Math.max(served, i + 1);
      hear("bowl", 0.96 + Math.random() * 0.08);
      paintShop();
    }),
  );
}

function settle() {
  if (inFlight) return;
  const rest = 900 - (performance.now() - lastPress);
  if (rest > 0) return later(rest + 20, settle);
  if (screen !== "sending") return;
  if (presses > 1) seen = Math.max(seen, 1 + mine);
  go("done");
}

async function sendAgain(egg) {
  wantsEgg = egg;
  go("wait", "re");
  await pause(900);
  const answer = await send({ egg });
  await pause(answer.did === "ask" ? 350 : 950);
  if (answer.did === "ask") go("ask");
  else serveAll();
}

const actions = {
  async press() {
    if (presses >= MOST_ORDERS) return;
    const press = ++presses;
    inFlight++;
    go("sending");
    later(1500, () => {
      if (press !== presses || shown.log.length) return;
      message = "quiet";
      paint();
    });
    await send({ network: "slow" });
    serveNewBowls();
    inFlight--;
    later(1000, settle);
  },
  retry: () => start(),
  same1: () => start(round, 1),
  next: () => start(2, 0),
  restart() {
    seen = 0;
    start(1, 0);
  },
  async another() {
    orderNumber = newOrderNumber();
    go("wait", "more1");
    await pause(900);
    await send();
    serveNewBowls();
    later(1500, () => go("second"));
  },
  async order2() {
    go("wait", "q2");
    later(900, () => lookInKitchen().catch(() => {}));
    await send({ network: "lost" }).catch(() => {});
    for (let look = 0; look < 4 && !shown.orders.length; look++) {
      if (look) await pause(700); // a really slow connection: the slip may still be on its way
      await lookInKitchen();
    }
    if (!shown.orders.length) throw new Error("the order never reached the kitchen");
    go("lost");
  },
  resend: () => sendAgain(false),
  resendEgg: () => sendAgain(true),
  async toSame() {
    go("wait", "tell");
    await pause(600);
    const answer = await atTable((shop) => shop.change(shown.orders.at(-1).no, true));
    show(answer.table, answer);
    later(650, serveAll);
  },
  async toNew() {
    orderNumber = newOrderNumber();
    go("wait", "tell");
    await pause(600);
    await send({ egg: true });
    later(650, serveAll);
  },
};

// What the phone says on each screen: [heading and line, buttons, small line]
function phone() {
  const t = words[language];
  const first = mine ? t.q1m : t.q1;
  const second = mine ? t.q2m : t.q2;
  switch (screen) {
    case "open":
      return [first, [["press", t.order, "big"]]];
    case "sending":
      return [first, [["press", t.order, "big"]], presses >= MOST_ORDERS ? t.max : presses > 1 ? t.sent(presses) : ""];
    case "done":
      if (presses < 2) return [t.once, [["retry", t.retry]]];
      if (!mine) return [t.bad(presses, shown.bill), [["same1", t.same1]]];
      return [
        t.good(presses),
        [
          ["next", t.next],
          ["another", t.another, "two"],
        ],
        t.work,
      ];
    case "second":
      return [t.second, [["next", t.next]], t.work];
    case "open2":
      return [second, [["order2", t.order, "big"]]];
    case "wait":
      return caption === "q2" ? [second, [], t.going] : [t[caption], []];
    case "lost":
      return [
        t.lost,
        [
          ["resendEgg", t.resendEgg],
          ["resend", t.resend, "two"],
        ],
      ];
    case "ask":
      return [
        t.ask,
        [
          ["toSame", t.toSame],
          ["toNew", t.toNew, "two"],
        ],
      ];
    case "done2":
      if (!mine) return [t.bad2(shown.bill), [["same1", t.same1]]];
      return [shown.orders.length > 1 ? t.two : wantsEgg ? t.one : t.same, [["restart", t.restart, "two"]], t.work];
  }
}

function paint() {
  const t = words[language];
  const [[heading, line], buttons, small = ""] = phone();
  document.documentElement.lang = language;
  document.title = t.title;
  if (find("h1").textContent !== heading) find("h1").textContent = heading;
  find("#tx").textContent = line;
  paintButtons(buttons);
  find("#st").textContent = message ? t[message] : small;
  document.body.classList.toggle("look", screen === "lost");
  find("#round").hidden = seen < 2;
  find("#shop").hidden = seen < 1;
  paintSwitch("#round", t.r, round - 1);
  paintSwitch("#shop", t.g, mine);
  document.querySelectorAll("#lang button").forEach((button) => button.setAttribute("aria-pressed", button.dataset.l === language));
  find("#sound span").textContent = t.sound;
  find("#leave").setAttribute("aria-label", t.leave);
  find("#sound").setAttribute("aria-pressed", soundIsOn);
  find("summary").textContent = t.log;
  paintShop();
}

function paintSwitch(id, labels, on) {
  document.querySelectorAll(id + " button").forEach((button, i) => {
    button.textContent = labels[i];
    button.setAttribute("aria-pressed", on === i);
  });
}

function paintButtons(buttons) {
  const box = find("#go");
  const signature = JSON.stringify(buttons);
  if (box.dataset.signature === signature) return;
  const hadFocus = box.contains(document.activeElement) || document.activeElement === find("h1");
  box.dataset.signature = signature;
  box.innerHTML = buttons.map(([action, label, look = ""]) => `<button data-a="${action}" class="${look}">${label}</button>`).join("");
  if (hadFocus) find("h1").focus({ preventScroll: true }); // to the words, never to the next button: an impatient Enter must not skip the result
}

function paintShop(answer) {
  const t = words[language];
  const { orders, bill, log } = shown;
  const box = find("#slips");
  while (box.children.length > orders.length) box.lastChild.remove();
  orders.forEach((order, i) => {
    let slip = box.children[i];
    if (!slip) {
      slip = document.createElement("div");
      slip.className = "slip";
      hear("slip");
      box.append(slip);
    }
    const html = `<u>#${order.no} ${t.kitchen}</u>${t.slip}${order.egg ? "<br>" + t.egg : ""}<br>${baht(order.price)}${order.again ? `<em>${t.again(order.again)}</em>` : ""}`;
    if (slip.dataset.html !== html) slip.innerHTML = slip.dataset.html = html;
    if (answer && answer.no === order.no && answer.did !== "new") {
      slip.classList.remove("hit");
      void slip.offsetWidth; // starts the shake again
      slip.classList.add("hit");
    }
  });
  fanSlips();
  document.body.classList.toggle("has", orders.length > 0);
  find("#bill span").textContent = orders.length ? t.bill : "";
  find("#bill strong").textContent = orders.length ? baht(bill) : "";
  find("#more").textContent = served > 5 ? t.more(served - 5) : "";
  const bowls = Math.min(5, served);
  showTable(orders.some((order) => order.egg) && (bowls === 1 || bowls === 2) ? "e" + bowls : "s" + bowls);
  find("#log ol").innerHTML = log
    .map((line) => `<li>${line.n}. ${line.key ? t.key + line.key : t.nokey}${line.egg ? t.withEgg : ""} → ${t.did[line.did](line.no)}</li>`)
    .join("");
  find("#note").textContent = t.standIn;
  find("#note").style.visibility = ""; // says nothing until the first order has shown which it is
  find("#copy").hidden = !isReal;
  find("#copy").textContent = t.copy;
}

// ---- the picture: stills first, so nobody waits for it, then the moving one on top when it is ready
function showTable(name) {
  if (live) return live.show(name);
  const wanted = still(name);
  document.querySelectorAll("#pic img").forEach((image) => image.classList.toggle("on", image === wanted || image.dataset.name === "s0"));
}

function still(name) {
  const there = find(`#pic img[data-name=${name}]`);
  if (there) return there;
  const image = new Image();
  image.alt = "";
  image.dataset.name = name;
  image.src = `pictures/${name}.webp`;
  find("#live").before(image);
  return image;
}

// The stills show a wider view than the window does. They are laid so that the moving picture fits exactly over them.
function placeStills() {
  const { clientWidth: w, clientHeight: h } = find("#pic");
  const { tan, shift } = framing(w, h);
  const width = (w * WIDEST.tan[0]) / tan[0];
  find("#pic").style.setProperty("--width", width + "px");
  find("#pic").style.setProperty("--left", w / 2 - width / 2 - ((shift[0] / tan[0]) * w) / 2 + "px");
}

async function goLive() {
  const canvas = find("#live");
  try {
    if (navigator.connection?.saveData) return;
    const view = await openShopView(canvas, "shop/");
    live = view;
    paintShop();
    canvas.classList.add("on");
    view.thunder = () => setTimeout(() => hear("thunder", 0.92 + 0.16 * Math.random()), 900 + 900 * Math.random());
    view.stopped.then(() => {
      live = null;
      canvas.classList.remove("on");
      paintShop();
    });
    await view.prepare(TABLES.slice(1));
  } catch (error) {
    console.info("Keeping the still pictures:", error.message);
  }
}

// Slips keep their width and overlap when the rail is full.
function fanSlips() {
  const slips = [...find("#slips").children];
  const width = innerWidth > 820 ? 158 : 104;
  const step = slips.length > 1 ? Math.min(width + 12, (find("#slips").clientWidth - width) / (slips.length - 1)) : 0;
  slips.forEach((slip, i) => {
    slip.style.width = width + "px";
    slip.style.left = i * step + "px";
  });
}

async function copyTerminalTest() {
  const command = terminalTest(location.origin);
  try {
    await navigator.clipboard.writeText(command);
    find("#copy").textContent = words[language].copied;
  } catch {
    prompt(words[language].copy, command);
  }
}

// Someone may still be hammering Order when the screen changes: every press counts on Order,
// but no other button takes a press until the hand has rested.
document.addEventListener("click", (event) => {
  const button = event.target.closest("button");
  const { a: action, r: toRound, g: toMine, l: toLanguage } = button?.dataset ?? {};
  const now = performance.now();
  const hammering = now - lastPress < 650;
  // The second Order button wakes up by itself, or someone who keeps pressing it would think it is broken.
  if ((action && !(hammering && action === "order2")) || (hammering && !button)) lastPress = now;
  if (action && (action === "press" || !hammering)) Promise.resolve(actions[action]()).catch(trouble);
  else if (toRound) start(+toRound);
  else if (toMine) start(round, +toMine);
  else if (toLanguage) {
    language = toLanguage;
    paint();
  } else if (button?.id === "copy") copyTerminalTest();
  else if (button?.id === "leave") leave();
  else if (button?.id === "sound")
    setSound(!soundIsOn)
      .catch(() => {})
      .finally(paint);
});
// Inside the portfolio the shop is opened over the page and brings its own button to go back.
// The braces matter: without them Safari's engine makes a tail call and the page no longer sees who sent the message.
const leave = () => {
  parent.postMessage("leave-shop", "*");
};
if (parent !== window) {
  document.body.classList.add("inside");
  addEventListener("keydown", (event) => event.key === "Escape" && leave());
}

addEventListener("resize", () => {
  fanSlips();
  placeStills();
});

placeStills();
start(1, 0);
if (parent !== window) {
  const ready = () => {
    parent.postMessage("shop-ready", "*");
  };
  still("s0").decode().then(ready, ready); // the page shows the shop only when there is something to see
}
goLive();

// Read by the page tests in checks/.
window.__o = {
  get s() {
    return {
      screen,
      round,
      guard: mine,
      presses,
      served,
      orders: shown.orders.length,
      bill: shown.bill,
      log: shown.log.length,
      real: isReal,
      live: live?.now ?? null,
    };
  },
};
