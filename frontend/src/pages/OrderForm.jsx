import { useEffect, useState } from 'react';
import { useNavigate, useParams, Link, useLocation } from 'react-router-dom';
import axiosInstance from '../axiosConfig';
import { useAuth } from '../context/AuthContext';

const todayLocal = () => new Date().toLocaleDateString('en-CA'); // YYYY-MM-DD

const validate = ({ quantity, deliveryAddress, deliveryDate, cardMessage }, stock) => {
  const errors = {};
  const q = Number(quantity);
  if (!Number.isInteger(q) || q < 1) errors.quantity = 'Quantity must be at least 1';
  else if (q > stock) errors.quantity = `Only ${stock} left in stock`;
  if (!deliveryAddress.trim()) errors.deliveryAddress = 'Delivery address is required';
  else if (deliveryAddress.trim().length > 200) errors.deliveryAddress = 'Maximum 200 characters';
  if (!deliveryDate) errors.deliveryDate = 'Delivery date is required';
  else if (deliveryDate < todayLocal()) errors.deliveryDate = 'Delivery date cannot be in the past';
  if (cardMessage.length > 200) errors.cardMessage = 'Maximum 200 characters';
  return errors;
};

const OrderForm = () => {
  const { flowerId } = useParams();
  const { user } = useAuth();
  const navigate = useNavigate();

  // Check whether its a reorder
  const location = useLocation();
  const reorderData = location.state?.reorderData;

  const [flower, setFlower] = useState(null);
  const [loadError, setLoadError] = useState('');
  
  // Auto populate if its re-order
  const [formData, setFormData] = useState({ 
    quantity: reorderData?.quantity || 1, 
    deliveryAddress:  reorderData?.deliveryAddress || '', 
    deliveryDate: '', 
    cardMessage: reorderData?.cardMessage || '' });

  const [errors, setErrors] = useState({});
  const [serverError, setServerError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    axiosInstance
      .get(`/api/flowers/${flowerId}`)
      .then((res) => {
        setFlower(res.data);
        // if stock is less when reordered
        if(reorderData && reorderData.quantity > res.data.stock ) {
          setErrors((prev) => ({
            ...prev,
            quantity: `Out of Stock now`,
          }));
        }
      })
      .catch(() => setLoadError('This flower could not be found.'));
  }, [flowerId, reorderData]);

  const handleChange = (field) => (e) => setFormData({ ...formData, [field]: e.target.value });

  const handleSubmit = async (e) => {
    e.preventDefault();
    setServerError('');
    const found = validate(formData, flower.stock);
    setErrors(found);
    if (Object.keys(found).length) return;

    setSubmitting(true);
    try {
      const response = await axiosInstance.post(
        '/api/orders',
        { flowerId, ...formData, quantity: Number(formData.quantity) },
        { headers: { Authorization: `Bearer ${user.token}` } }
      );
      navigate('/order-success', { state: { order: response.data } });
    } catch (error) {
      setServerError(
        error.response ? error.response.data?.message || 'Could not place the order.' : 'Cannot reach the server. Please try again later.'
      );
    } finally {
      setSubmitting(false);
    }
  };

  if (loadError) {
    return (
      <div className="max-w-xl mx-auto mt-10 p-6 bg-white rounded shadow text-center">
        <p className="text-red-700 mb-4">{loadError}</p>
        <Link to="/catalogue" className="text-blue-600 underline">Back to catalogue</Link>
      </div>
    );
  }
  if (!flower) return <p className="text-center mt-10 text-gray-500">Loading...</p>;

  const total = Number(flower.price) * (Number(formData.quantity) || 0);
  const fieldClass = (field) => `w-full p-2 border rounded ${errors[field] ? 'border-red-500' : ''}`;

  return (
    <div className="max-w-xl mx-auto mt-10">
      <form onSubmit={handleSubmit} className="bg-white p-6 shadow-md rounded" noValidate>
        <h1 className="text-2xl font-bold mb-4">
          {reorderData ? 'Place Reorder' : 'Place an order'} 
        </h1>

        <div className="flex gap-4 mb-6 p-3 bg-pink-50 rounded">
          {flower.imageUrl && <img src={flower.imageUrl} alt={flower.name} className="w-20 h-20 object-cover rounded" />}
          <div>
            <p className="font-semibold">{flower.name}</p>
            <p className="text-sm text-gray-600">${Number(flower.price).toFixed(2)} each · {flower.stock} in stock</p>
          </div>
        </div>

        {serverError && <p className="mb-4 p-2 bg-red-100 text-red-700 rounded">{serverError}</p>}

        <label className="block text-sm font-medium mb-1">Quantity *</label>
        <input type="number" min="1" max={flower.stock} value={formData.quantity} onChange={handleChange('quantity')} className={fieldClass('quantity')} />
        {errors.quantity && <p className="text-red-600 text-sm mt-1">{errors.quantity}</p>}

        <label className="block text-sm font-medium mt-4 mb-1">Delivery address *</label>
        <input type="text" value={formData.deliveryAddress} onChange={handleChange('deliveryAddress')} className={fieldClass('deliveryAddress')} placeholder="Street, suburb, postcode" />
        {errors.deliveryAddress && <p className="text-red-600 text-sm mt-1">{errors.deliveryAddress}</p>}

        <label className="block text-sm font-medium mt-4 mb-1">Delivery date *</label>
        <input type="date" min={todayLocal()} value={formData.deliveryDate} onChange={handleChange('deliveryDate')} className={fieldClass('deliveryDate')} />
        {errors.deliveryDate && <p className="text-red-600 text-sm mt-1">{errors.deliveryDate}</p>}

        <label className="block text-sm font-medium mt-4 mb-1">Card message (optional)</label>
        <textarea value={formData.cardMessage} onChange={handleChange('cardMessage')} className={fieldClass('cardMessage')} rows={3} />
        <p className={`text-sm mt-1 ${formData.cardMessage.length > 200 ? 'text-red-600' : 'text-gray-500'}`}>
          {formData.cardMessage.length}/200
        </p>

        <div className="flex justify-between items-center mt-6 mb-4">
          <span className="text-gray-600">Total</span>
          <span className="text-2xl font-bold text-pink-600">${total.toFixed(2)}</span>
        </div>

        <button type="submit" disabled={submitting} className="w-full bg-pink-600 text-white p-2 rounded hover:bg-pink-700 disabled:opacity-50">
          {submitting ? 'Placing order...' : reorderData ? 'Place reorder' : 'Place order'}  
        </button>
        <Link to="/catalogue" className="block text-center text-sm text-gray-600 mt-3 underline">Cancel</Link>
      </form>
    </div>
  );
};

export default OrderForm;