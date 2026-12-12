import { useEffect, useState } from 'react';
import axiosInstance from '../axiosConfig';
import { useAuth } from '../context/AuthContext';
import StatusBadge from '../components/StatusBadge';
import { describeItems, itemsOf, totalQuantity } from '../utils/orderItems';

const FILTERS = ['All', 'Pending', 'Delivering', 'Delivered', 'Cancelled'];

const ManageOrders = () => {
  const { user } = useAuth();
  const [orders, setOrders] = useState([]);
  const [filter, setFilter] = useState('All');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [message, setMessage] = useState(null);

  useEffect(() => {
    axiosInstance
      .get('/api/orders', { headers: { Authorization: `Bearer ${user.token}` } })
      .then((res) => setOrders(res.data))
      .catch(() => setError('Could not load orders. Please try again later.'))
      .finally(() => setLoading(false));
  }, [user]);

  const visible = filter === 'All' ? orders : orders.filter((o) => o.status === filter);
  const updateStatus = async (order, status) => {
    if (status === 'Cancelled' && !window.confirm(`Cancel the order for ${describeItems(order)}? Stock will be returned.`)) return;
    setMessage(null);
    try {
        const res = await axiosInstance.put(
        `/api/orders/${order._id}/status`,
        { status },
        { headers: { Authorization: `Bearer ${user.token}` } }
        );
        setOrders(orders.map((o) => (o._id === res.data._id ? res.data : o)));
        setMessage({ type: 'success', text: `Order for ${describeItems(res.data)} marked as ${status}.` });
    } catch (err) {
        setMessage({ type: 'error', text: err.response?.data?.message || 'Could not update the order status.' });
    }
  };
  const countOf = (status) => orders.filter((o) => o.status === status).length;

  return (
    <div className="container mx-auto p-6">
      <div className="flex justify-between items-center mb-6">
        <h1 className="text-3xl font-bold">Manage Orders</h1>
        <select value={filter} onChange={(e) => setFilter(e.target.value)} className="p-2 border rounded">
          {FILTERS.map((f) => (
            <option key={f} value={f}>
              {f === 'All' ? `All (${orders.length})` : `${f} (${countOf(f)})`}
            </option>
          ))}
        </select>
      </div>

      {loading && <p className="text-center text-gray-500">Loading orders...</p>}
      {error && <p className="p-4 bg-red-100 text-red-700 rounded">{error}</p>}

      {message && (
        <p className={`mb-4 p-3 rounded ${message.type === 'success' ? 'bg-green-100 text-green-700' : 'bg-red-100 text-red-700'}`}>
            {message.text}
        </p>
        )}

      {!loading && !error && visible.length === 0 && (
        <p className="bg-white p-10 rounded shadow text-center text-gray-500">
          {orders.length === 0 ? 'No orders have been placed yet.' : `No ${filter.toLowerCase()} orders.`}
        </p>
      )}

      {visible.length > 0 && (
        <div className="overflow-x-auto">
          <table className="w-full bg-white shadow rounded text-sm">
            <thead>
              <tr className="text-left border-b bg-gray-50">
                <th className="p-2">Ordered</th>
                <th className="p-2">Customer</th>
                <th className="p-2">Flowers</th>
                <th className="p-2">Qty</th>
                <th className="p-2">Total</th>
                <th className="p-2">Delivery</th>
                <th className="p-2">Status</th>
                <th className="p-2">Actions</th>
              </tr>
            </thead>
            <tbody>
              {visible.map((o) => (
                <tr key={o._id} className="border-b align-top">
                  <td className="p-2 whitespace-nowrap">{new Date(o.createdAt).toLocaleDateString('en-AU')}</td>
                  <td className="p-2">
                    {o.customerId ? (
                      <>
                        <p>{o.customerId.name}</p>
                        <p className="text-gray-500">{o.customerId.email}</p>
                      </>
                    ) : (
                      <span className="text-gray-400">Deleted user</span>
                    )}
                  </td>
                  <td className="p-2">
                    {itemsOf(o).map((item) => (
                      <p key={item.flowerId}>{item.flowerName} × {item.quantity}</p>
                    ))}
                    {o.cardMessage && <p className="text-gray-500 italic">"{o.cardMessage}"</p>}
                  </td>
                  <td className="p-2">{totalQuantity(o)}</td>
                  <td className="p-2">${Number(o.totalPrice).toFixed(2)}</td>
                  <td className="p-2">
                    <p className="whitespace-nowrap">{o.deliveryDate}</p>
                    <p className="text-gray-500">{o.deliveryAddress}</p>
                  </td>
                  <td className="p-2"><StatusBadge status={o.status} /></td>
                  <td className="p-2 whitespace-nowrap">
                    {o.status === 'Pending' ? (
                        <>
                        <button onClick={() => updateStatus(o, 'Delivering')} className="mr-2 bg-blue-600 text-white px-3 py-1 rounded hover:bg-blue-700">
                            Mark delivering
                        </button>
                        <button onClick={() => updateStatus(o, 'Cancelled')} className="bg-gray-300 px-3 py-1 rounded hover:bg-gray-400">
                            Cancel
                        </button>
                        </>
                    ) : o.status === 'Delivering' ? (
                        <button onClick={() => updateStatus(o, 'Delivered')} className="bg-green-600 text-white px-3 py-1 rounded hover:bg-green-700">
                            Mark delivered
                        </button>
                    ) : (
                        <span className="text-gray-400">—</span>
                    )}
                    </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
};

export default ManageOrders;