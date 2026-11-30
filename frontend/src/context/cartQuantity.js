export const MAX_ORDER_QUANTITY = 99;

export function getCartQuantityLimit(stock) {
  return Number.isInteger(stock)
    ? Math.max(0, Math.min(stock, MAX_ORDER_QUANTITY))
    : MAX_ORDER_QUANTITY;
}
