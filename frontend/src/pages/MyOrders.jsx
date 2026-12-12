import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import axiosInstance from '../axiosConfig';
import { useAuth } from '../context/AuthContext';
import StatusBadge from '../components/StatusBadge';
import { itemsOf } from '../utils/orderItems';
import { useNavigate } from 'react-router-dom';
import ReorderFactory from '../utils/ReorderFactory';
import { useCart } from '../context/CartContext';

const MyOrders = () => {
  const { user } = useAuth();
  const [orders, setOrders] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const navigate = useNavigate();
  const { addToCart } = useCart();

  useEffect(() => {
    axiosInstance
      .get('/api/orders/my', { headers: { Authorization: `Bearer ${user.token}` } })
      .then((res) => setOrders(res.data))
      .catch(() => setError('Could not load your orders. Please try again later.'))
      .finally(() => setLoading(false));
  }, [user]);

  const updateReorder = async (oldOrder) => {
    const loginUserId = user?.id;
    const orderOwnerId = oldOrder.customerId?._id || oldOrder.customerId;
    if( String(loginUserId) !== String(orderOwnerId) ){
      setError('You are not authorised to reorder this order.');
      return;
    }

    const reorderData = ReorderFactory.createReorderData(oldOrder);
    if (!reorderData.items || reorderData.items.length === 0) return;

    const reorderMessages = [];
    const reorderItemsAddedtoCart = [];

    try {
      await Promise.all(
        reorderData.items.map(async(eachOldItem) => {
          try {
            const res = await axiosInstance.get(`/api/flowers/${eachOldItem.flowerId}`, {
            headers: {Authorization: `Bearer ${user.token}`}
          });

          // validate stock availability
          if( res.data.stock === 0 ) {
              reorderMessages.push(`${eachOldItem.flowerName} is out of stock`);
            } else if ( res.data.stock < eachOldItem.quantity) {
              reorderMessages.push(`${eachOldItem.flowerName}: ordered quantity exceeds availability`);
            } else {
              const result = addToCart(res.data,eachOldItem.quantity);
              if (!result.ok) {
                reorderMessages.push(`${result.message}`);
                console.log("ret is", result.message);
              } else {
              reorderItemsAddedtoCart.push(eachOldItem);
              }
            }
          } catch(itemError) {
            reorderMessages.push(`${eachOldItem.flowerName} is no longer available`);
          }
        })
      );
      if(reorderMessages.length > 0) {
        alert(`Some Items couldn't be added :\n\n ${reorderMessages.join("\n")} `);
      }
      if(reorderItemsAddedtoCart.length > 0) {
        navigate('/checkout',{
        state: {reorderData: {...reorderData, items: reorderItemsAddedtoCart}},
        });
      }
    } catch (error) {
      console.error("Error reordering items",error);
      alert("Error")
    }
  };

  return (
    <div className="container mx-auto p-6 max-w-4xl">
      <h1 className="text-3xl font-bold mb-6">My Orders</h1>

      {loading && <p className="text-center text-gray-500">Loading your orders...</p>}
      {error && <p className="p-4 bg-red-100 text-red-700 rounded">{error}</p>}

      {!loading && !error && orders.length === 0 && (
        <div className="bg-white p-10 rounded shadow text-center">
          <p className="text-gray-500 mb-4">You have not placed any orders yet.</p>
          <Link to="/catalogue" className="inline-block bg-pink-600 text-white px-4 py-2 rounded hover:bg-pink-700">
            Browse flowers
          </Link>
        </div>
      )}

      <div className="space-y-4">
        {orders.map((order) => (
          <div key={order._id} className="bg-white p-4 rounded shadow">
            <div className="flex justify-between items-start mb-2">
                          <ul className="font-semibold text-lg">
                {itemsOf(order).map((item) => (
                  <li key={item.flowerId}>
                    {item.flowerName} × {item.quantity}
                    <span className="ml-2 text-sm font-normal text-gray-500">${Number(item.subtotal).toFixed(2)}</span>
                  </li>
                ))}
              </ul>
              <StatusBadge status={order.status} />
            </div>
            <div className="flex justify-between items-center">
              <p className="text-sm text-gray-500">
                Ordered {new Date(order.createdAt).toLocaleDateString('en-AU')}
              </p>
              {order.status === 'Delivered' && (   
                <button onClick= {() => updateReorder(order)} 
                 className="inline-block bg-blue-600 text-white text-sm px-3 py-1 rounded hover:bg-blue-700"
                 >
                  Reorder
                </button>
              )}
            </div>         
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 text-sm">
              <p><span className="text-gray-600">Total:</span> <span className="font-semibold">${Number(order.totalPrice).toFixed(2)}</span></p>
              <p><span className="text-gray-600">Delivery date:</span> {order.deliveryDate}</p>
              <p className="sm:col-span-1"><span className="text-gray-600">Address:</span> {order.deliveryAddress}</p>
            </div>
            {order.cardMessage && <p className="text-sm italic text-gray-700 mt-2">Card: "{order.cardMessage}"</p>}
          </div>
        ))}
      </div>
    </div>
  );
};

export default MyOrders;