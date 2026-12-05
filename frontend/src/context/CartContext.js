import React, { createContext, useContext, useEffect, useState } from 'react';
import * as cart from '../utils/cart';

const CartContext = createContext();
const STORAGE_KEY = 'flowershop_cart';

// Keep the cart after a page refresh; ignore corrupted or blocked storage
const loadCart = () => {
  try {
    const saved = JSON.parse(localStorage.getItem(STORAGE_KEY));
    return Array.isArray(saved) ? saved : [];
  } catch {
    return [];
  }
};

export const CartProvider = ({ children }) => {
  const [items, setItems] = useState(loadCart);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(items));
    } catch {
      // Storage unavailable: the cart still works until the page is reloaded
    }
  }, [items]);

  // Returns { ok, message } so the page can show feedback
  const addToCart = (flower, quantity = 1) => {
    const existing = cart.findLine(items, flower._id);
    if (flower.stock < 1) return { ok: false, message: `${flower.name} is out of stock` };
    if (existing && existing.quantity >= flower.stock) {
      return { ok: false, message: `All ${flower.stock} ${flower.name} in stock are already in your cart` };
    }
    if (!existing && items.length >= cart.MAX_CART_LINES) {
      return { ok: false, message: `Your cart can hold up to ${cart.MAX_CART_LINES} different flowers` };
    }
    setItems((current) => cart.addItem(current, flower, quantity));
    return { ok: true, message: `${flower.name} added to your cart` };
  };

  const value = {
    items,
    addToCart,
    updateQuantity: (flowerId, quantity) => setItems((current) => cart.updateQuantity(current, flowerId, quantity)),
    removeFromCart: (flowerId) => setItems((current) => cart.removeItem(current, flowerId)),
    clearCart: () => setItems([]),
    quantityInCart: (flowerId) => cart.findLine(items, flowerId)?.quantity || 0,
    count: cart.cartCount(items),
    total: cart.cartTotal(items),
  };

  return <CartContext.Provider value={value}>{children}</CartContext.Provider>;
};

export const useCart = () => useContext(CartContext);