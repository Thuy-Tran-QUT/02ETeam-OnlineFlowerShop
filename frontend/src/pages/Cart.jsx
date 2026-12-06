import { Link, Navigate, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { useCart } from '../context/CartContext';
import { lineSubtotal } from '../utils/cart';

const Cart = () => {
  const { user } = useAuth();
  const { items, updateQuantity, removeFromCart, total } = useCart();
  const navigate = useNavigate();

  // Admins manage the shop and do not buy
  if (user?.role === 'admin') return <Navigate to="/" />;

  if (items.length === 0) {
    return (
      <div className="max-w-xl mx-auto mt-10 p-10 bg-white rounded shadow text-center">
        <p className="text-gray-500 mb-4">Your cart is empty.</p>
        <Link to="/catalogue" className="inline-block bg-pink-600 text-white px-4 py-2 rounded hover:bg-pink-700">
          Browse flowers
        </Link>
      </div>
    );
  }

  return (
    <div className="container mx-auto p-6 max-w-4xl">
      <h1 className="text-3xl font-bold mb-6">My Cart</h1>

      <div className="bg-white rounded shadow divide-y">
        {items.map((line) => (
          <div key={line.flowerId} className="flex flex-wrap items-center gap-4 p-4">
            {line.imageUrl ? (
              <img src={line.imageUrl} alt={line.name} className="w-16 h-16 object-cover rounded" />
            ) : (
              <div className="w-16 h-16 bg-pink-100 rounded" />
            )}
            <div className="flex-1 min-w-[10rem]">
              <p className="font-semibold">{line.name}</p>
              <p className="text-sm text-gray-500">${line.price.toFixed(2)} each · {line.stock} in stock</p>
            </div>

            <div className="flex items-center">
              <button
                onClick={() => updateQuantity(line.flowerId, line.quantity - 1)}
                disabled={line.quantity <= 1}
                className="px-3 py-1 border rounded-l disabled:opacity-40"
                aria-label={`Decrease ${line.name}`}
              >
                −
              </button>
              <input
                type="number"
                min="1"
                max={line.stock}
                value={line.quantity}
                onChange={(e) => updateQuantity(line.flowerId, e.target.value)}
                className="w-16 text-center border-t border-b py-1"
                aria-label={`Quantity of ${line.name}`}
              />
              <button
                onClick={() => updateQuantity(line.flowerId, line.quantity + 1)}
                disabled={line.quantity >= line.stock}
                className="px-3 py-1 border rounded-r disabled:opacity-40"
                aria-label={`Increase ${line.name}`}
              >
                +
              </button>
            </div>

            <p className="w-24 text-right font-semibold">${lineSubtotal(line).toFixed(2)}</p>
            <button onClick={() => removeFromCart(line.flowerId)} className="text-red-600 text-sm underline">
              Remove
            </button>
          </div>
        ))}
      </div>

      <div className="flex justify-between items-center mt-6">
        <Link to="/catalogue" className="text-gray-600 underline">Continue shopping</Link>
        <div className="text-right">
          <p className="text-gray-600">Total</p>
          <p className="text-2xl font-bold text-pink-600">${total.toFixed(2)}</p>
        </div>
      </div>

      <button
        onClick={() => navigate('/checkout')}
        className="w-full mt-4 bg-pink-600 text-white p-2 rounded hover:bg-pink-700"
      >
        {user ? 'Checkout' : 'Log in to checkout'}
      </button>
    </div>
  );
};

export default Cart;