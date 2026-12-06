export const itemsOf = (order) => {
  if (order?.items?.length) return order.items;
  if (order?.flowerName) {
    return [{
      flowerId: order.flowerId,
      flowerName: order.flowerName,
      unitPrice: order.unitPrice,
      quantity: order.quantity,
      subtotal: order.totalPrice,
    }];
  }
  return [];
};

// "Rose × 2, Tulip × 1"
export const describeItems = (order) => itemsOf(order).map((i) => `${i.flowerName} × ${i.quantity}`).join(', ');

export const totalQuantity = (order) => itemsOf(order).reduce((sum, i) => sum + i.quantity, 0);