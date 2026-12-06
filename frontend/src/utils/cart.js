export const MAX_CART_LINES = 10; // same limit as the backend

const roundMoney = (value) => Math.round(value * 100) / 100;

// Quantity is always a whole number between 1 and the available stock
export const clampQuantity = (quantity, stock) => {
  const q = Math.floor(Number(quantity));
  return Math.max(1, Math.min(Number.isFinite(q) ? q : 1, stock));
};

export const findLine = (items, flowerId) => items.find((line) => line.flowerId === flowerId);

// Adding a flower that is already in the cart increases its quantity
export const addItem = (items, flower, quantity = 1) => {
  if (!flower || flower.stock < 1) return items;
  const existing = findLine(items, flower._id);
  if (existing) {
    return items.map((line) =>
      line.flowerId === flower._id
        ? { ...line, price: Number(flower.price), stock: flower.stock, quantity: clampQuantity(line.quantity + quantity, flower.stock) }
        : line
    );
  }
  if (items.length >= MAX_CART_LINES) return items;
  return [
    ...items,
    {
      flowerId: flower._id,
      name: flower.name,
      price: Number(flower.price),
      imageUrl: flower.imageUrl || '',
      stock: flower.stock,
      quantity: clampQuantity(quantity, flower.stock),
    },
  ];
};

export const updateQuantity = (items, flowerId, quantity) =>
  items.map((line) => (line.flowerId === flowerId ? { ...line, quantity: clampQuantity(quantity, line.stock) } : line));

export const removeItem = (items, flowerId) => items.filter((line) => line.flowerId !== flowerId);

export const lineSubtotal = (line) => roundMoney(line.price * line.quantity);

export const cartTotal = (items) => roundMoney(items.reduce((sum, line) => sum + line.price * line.quantity, 0));

export const cartCount = (items) => items.reduce((sum, line) => sum + line.quantity, 0);

// Body for POST /api/orders
export const toOrderItems = (items) => items.map(({ flowerId, quantity }) => ({ flowerId, quantity }));