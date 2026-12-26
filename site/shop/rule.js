// The shop's rule. The server and the browser stand-in both use this file, so they cannot drift apart.

export const MOST_ORDERS = 12;
export const LOG_LINES = 30;

export const price = (egg) => 50 + (egg ? 10 : 0);

// A request arrived with an order number the shop already has. Is it the same order sent again?
// `asked` is what the first request said and `egg` is what the order says now. They differ once the guest has
// changed the order, and a late copy of the first request must still count as a repeat, not as another change.
export function repeat(order, egg) {
  return egg === Boolean(order.egg) || egg === Boolean(order.asked) ? "same" : "ask";
}
