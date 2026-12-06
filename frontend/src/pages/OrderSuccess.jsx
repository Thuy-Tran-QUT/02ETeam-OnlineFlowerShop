import { Link, useLocation } from 'react-router-dom';
import { itemsOf } from '../utils/orderItems';

const OrderSuccess = () => {
  const order = useLocation().state?.order;

  if (!order) {
    return (
      <div className="max-w-xl mx-auto mt-10 p-6 bg-white rounded shadow text-center">
        <p className="mb-4">No recent order to show.</p>
        <Link to="/catalogue" className="text-blue-600 underline">Back to catalogue</Link>
      </div>
    );
  }

  return (
    <div className="max-w-xl mx-auto mt-10 p-6 bg-white rounded shadow">
      <p className="p-3 mb-4 bg-green-100 text-green-700 rounded font-semibold">Thank you! Your order has been placed.</p>
      <table className="w-full text-sm">
        <tbody>
          {itemsOf(order).map((item) => (
            <tr key={item.flowerId}>
              <td className="py-1 text-gray-600">{item.flowerName} × {item.quantity}</td>
              <td className="py-1">${Number(item.subtotal).toFixed(2)}</td>
            </tr>
          ))}
          <tr><td className="py-1 text-gray-600">Total</td><td className="py-1 font-semibold">${Number(order.totalPrice).toFixed(2)}</td></tr>
          <tr><td className="py-1 text-gray-600">Delivery</td><td className="py-1">{order.deliveryDate} – {order.deliveryAddress}</td></tr>
          {order.cardMessage && <tr><td className="py-1 text-gray-600">Card</td><td className="py-1 italic">"{order.cardMessage}"</td></tr>}
          <tr><td className="py-1 text-gray-600">Status</td><td className="py-1"><span className="bg-yellow-100 text-yellow-800 px-2 py-0.5 rounded">{order.status}</span></td></tr>
        </tbody>
      </table>
      <div className="flex gap-2 mt-6">
        <Link to="/my-orders" className="flex-1 text-center bg-pink-600 text-white py-2 rounded hover:bg-pink-700">
            View my orders
        </Link>
        <Link to="/catalogue" className="flex-1 text-center bg-gray-200 py-2 rounded hover:bg-gray-300">
            Continue shopping
        </Link>
        </div>
    </div>
  );
};

export default OrderSuccess;