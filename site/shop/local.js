// The same shop inside the browser, for when the server cannot be reached. Same answers, no database.
import { LOG_LINES, MOST_ORDERS, price, repeat } from "./rule.js";

export function localTable() {
  const orders = [];
  const log = [];

  const view = () => {
    const shown = orders.map(({ no, key, egg, again }) => ({ no, key, egg, again, price: price(egg) }));
    return { orders: shown, bill: shown.reduce((sum, order) => sum + order.price, 0), log: log.map((line) => ({ ...line })) };
  };
  const answer = (did, order, key, egg) => {
    if (did === "same") order.again++;
    if (log.length < LOG_LINES) log.push({ n: log.length + 1, no: order.no, key, egg, did });
    return { did, no: order.no, table: view() };
  };

  return {
    view,
    order(key, egg) {
      const known = key !== null && orders.find((order) => order.key === key);
      if (known) return answer(repeat(known, egg), known, key, egg);
      if (orders.length >= MOST_ORDERS) return { did: "full" };
      const order = { no: orders.length + 1, key, asked: egg, egg, again: 0 };
      orders.push(order);
      return answer("new", order, key, egg);
    },
    change(no, egg) {
      const order = orders[no - 1];
      if (!order) return null;
      order.egg = egg;
      return answer("changed", order, order.key, egg);
    },
  };
}
