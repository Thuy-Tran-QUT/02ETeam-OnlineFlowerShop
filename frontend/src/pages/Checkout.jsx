import { useState } from 'react';
import { Link, useNavigate, useLocation } from 'react-router-dom';
import axiosInstance from '../axiosConfig';
import { useAuth } from '../context/AuthContext';
import { useCart } from '../context/CartContext';
import { lineSubtotal, toOrderItems } from '../utils/cart';

const todayLocal = () => new Date().toLocaleDateString('en-CA'); // YYYY-MM-DD

const validate = ({ deliveryAddress, deliveryDate, cardMessage }) => {
  const errors = {};
  if (!deliveryAddress.trim()) errors.deliveryAddress = 'Delivery address is required';
  else if (deliveryAddress.trim().length > 200) errors.deliveryAddress = 'Maximum 200 characters';
  if (!deliveryDate) errors.deliveryDate = 'Delivery date is required';
  else if (deliveryDate < todayLocal()) errors.deliveryDate = 'Delivery date cannot be in the past';
  if (cardMessage.length > 200) errors.cardMessage = 'Maximum 200 characters';
  return errors;
};

const Checkout = () => {
  const { user } = useAuth();
  const { items, total, clearCart } = useCart();
  const navigate = useNavigate();

  const location = useLocation();
  const reorderData = location.state?.reorderData;
  // Auto populate if its a reorder
  const [formData, setFormData] = useState({
     deliveryAddress: reorderData?.deliveryAddress || '', 
     deliveryDate: '', 
     cardMessage: reorderData?.cardMessage || '' 
  });

  const [errors, setErrors] = useState({});
  const [serverError, setServerError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const handleChange = (field) => (e) => setFormData({ ...formData, [field]: e.target.value });

  const handleSubmit = async (e) => {
    e.preventDefault();
    setServerError('');
    const found = validate(formData);
    setErrors(found);
    if (Object.keys(found).length) return;

    setSubmitting(true);
    try {
      const response = await axiosInstance.post(
        '/api/orders',
        { items: toOrderItems(items), ...formData },
        { headers: { Authorization: `Bearer ${user.token}` } }
      );
      navigate('/order-success', { state: { order: response.data } });
      clearCart();
    } catch (error) {
      setServerError(
        error.response
          ? error.response.data?.message || 'Could not place the order.'
          : 'Cannot reach the server. Please try again later.'
      );
    } finally {
      setSubmitting(false);
    }
  };

  if (items.length === 0) {
    return (
      <div className="max-w-xl mx-auto mt-10 p-6 bg-white rounded shadow text-center">
        <p className="mb-4">Your cart is empty.</p>
        <Link to="/catalogue" className="text-blue-600 underline">Back to catalogue</Link>
      </div>
    );
  }

  const fieldClass = (field) => `w-full p-2 border rounded ${errors[field] ? 'border-red-500' : ''}`;

  return (
    <div className="max-w-xl mx-auto mt-10">
      <form onSubmit={handleSubmit} className="bg-white p-6 shadow-md rounded" noValidate>
        <h1 className="text-2xl font-bold mb-4">Checkout</h1>

        <div className="mb-6 p-3 bg-pink-50 rounded text-sm">
          {items.map((line) => (
            <div key={line.flowerId} className="flex justify-between py-1">
              <span>{line.name} × {line.quantity}</span>
              <span>${lineSubtotal(line).toFixed(2)}</span>
            </div>
          ))}
          <Link to="/cart" className="text-blue-600 underline">Edit cart</Link>
        </div>

        {serverError && (
          <p className="mb-4 p-2 bg-red-100 text-red-700 rounded">
            {serverError}
            {' '}<Link to="/cart" className="underline">Update your cart</Link>
          </p>
        )}

        <label className="block text-sm font-medium mb-1">Delivery address *</label>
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
          {submitting ? 'Placing order...' : 'Place order'}
        </button>
      </form>
    </div>
  );
};

export default Checkout;