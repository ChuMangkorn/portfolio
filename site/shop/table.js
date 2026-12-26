// The guest's phone: opens a table and sends orders. Uses the real server, or the stand-in when the server cannot be reached.
import { localTable } from "./local.js";

const GIVE_UP_MS = 2400; // how long the phone waits for an answer when the connection has dropped
const SLOW_MS = 2600;
const wait = (ms) => new Promise((done) => setTimeout(done, ms));

async function ask(path, options, patience = 20000) {
  const response = await fetch("/api/tables" + path, { ...options, signal: AbortSignal.timeout(patience) });
  const answer = await response.json();
  if (answer.error) throw Object.assign(new Error(answer.error), { status: response.status });
  return answer;
}

// One more try after a real failure. Only for calls that are safe to repeat.
const twice = (call) =>
  call().catch((error) => {
    if (error.status === 404) throw error;
    return wait(500).then(call);
  });

async function serverTable() {
  const began = performance.now();
  const { id } = await ask("", { method: "POST" }, 6000);
  const lag = performance.now() - began; // how slow the visitor's real connection is
  const send = (method, path, egg, headers, patience) =>
    ask(
      `/${id}/orders${path}`,
      { method, headers: { "content-type": "application/json", ...headers }, body: JSON.stringify({ egg }) },
      patience,
    );
  return {
    real: true,
    view: () => twice(() => ask(`/${id}`)),
    change: (no, egg) => twice(() => send("PATCH", `/${no}`, egg)),
    order({ key, egg, network }) {
      const headers = { ...(key && { "idempotency-key": key }), ...(network && { "demo-network": network }) };
      const post = () => send("POST", "", egg, headers, network === "lost" ? GIVE_UP_MS + lag : undefined);
      return key && network !== "lost" ? twice(post) : post(); // without a number, sending again could mean a second bowl
    },
  };
}

function standInTable() {
  const table = localTable();
  return {
    real: false,
    view: async () => table.view(),
    change: async (no, egg) => table.change(no, egg),
    async order({ key, egg, network }) {
      if (network === "slow") await wait(SLOW_MS);
      const answer = table.order(key, egg);
      if (network !== "lost") return answer;
      await wait(GIVE_UP_MS);
      throw new Error("no answer");
    },
  };
}

let awayUntil = Infinity; // this copy is online without its server
export const forgetServer = () => (awayUntil = performance.now() + 30_000); // then the next table tries the server again

export async function openTable() {
  if (performance.now() >= awayUntil) {
    try {
      return await serverTable();
    } catch {
      forgetServer();
    }
  }
  return standInTable();
}

// What an engineer can paste in a terminal: five copies of one order at the same moment, then the bill.
export const terminalTest = (host) => `shop=${host}/api/tables
table=$shop/$(curl -s -X POST $shop | cut -d'"' -f4)
for i in 1 2 3 4 5; do curl -s -o /dev/null -X POST $table/orders -H 'Idempotency-Key: mine' -d '{"egg":false}' & done; wait
curl -s $table`;
