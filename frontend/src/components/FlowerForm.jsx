import { useEffect, useState } from 'react';
import { useAuth } from '../context/AuthContext';
import axiosInstance from '../axiosConfig';

const CATEGORIES = ['Bouquet', 'Single stem', 'Arrangement', 'Plant'];
const EMPTY_FORM = { name: '', description: '', price: '', stock: '', category: 'Bouquet', imageUrl: '' };

const validate = ({ name, price, stock }) => {
  const errors = {};
  if (!String(name).trim()) errors.name = 'Name is required';
  if (price === '' || Number(price) <= 0) errors.price = 'Price must be greater than 0';
  if (stock === '' || !Number.isInteger(Number(stock)) || Number(stock) < 0) {
    errors.stock = 'Stock must be a whole number of 0 or more';
  }
  return errors;
};

const FlowerForm = ({ editingFlower, onSaved, onCancel }) => {
  const { user } = useAuth();
  const [formData, setFormData] = useState(EMPTY_FORM);
  const [errors, setErrors] = useState({});
  const [message, setMessage] = useState(null);

  useEffect(() => {
    setErrors({});
    setMessage(null);
    if (editingFlower) {
      setFormData({
        name: editingFlower.name,
        description: editingFlower.description || '',
        price: editingFlower.price,
        stock: editingFlower.stock,
        category: editingFlower.category,
        imageUrl: editingFlower.imageUrl || '',
      });
    } else {
      setFormData(EMPTY_FORM);
    }
  }, [editingFlower]);

  const handleChange = (field) => (e) => setFormData({ ...formData, [field]: e.target.value });

  const handleSubmit = async (e) => {
    e.preventDefault();
    setMessage(null);
    const found = validate(formData);
    setErrors(found);
    if (Object.keys(found).length) return;

    const config = { headers: { Authorization: `Bearer ${user.token}` } };
    try {
      const response = editingFlower
        ? await axiosInstance.put(`/api/flowers/${editingFlower._id}`, formData, config)
        : await axiosInstance.post('/api/flowers', formData, config);

      onSaved(response.data, Boolean(editingFlower));
      setFormData(EMPTY_FORM);
      setMessage({
        type: 'success',
        text: `"${response.data.name}" was ${editingFlower ? 'updated' : 'added to the catalogue'}.`,
      });
    } catch (error) {
      setMessage({ type: 'error', text: error.response?.data?.message || 'Failed to save flower.' });
    }
  };

  const fieldClass = (field) => `w-full p-2 border rounded ${errors[field] ? 'border-red-500' : ''}`;

  return (
    <form onSubmit={handleSubmit} className="bg-white p-6 shadow-md rounded mb-6" noValidate>
      <h1 className="text-2xl font-bold mb-4">{editingFlower ? 'Edit Flower' : 'Add Flower'}</h1>

      {message && (
        <p className={`mb-4 p-2 rounded ${message.type === 'success' ? 'bg-green-100 text-green-700' : 'bg-red-100 text-red-700'}`}>
          {message.text}
        </p>
      )}

      <div className="mb-4">
        <input type="text" placeholder="Name *" value={formData.name} onChange={handleChange('name')} className={fieldClass('name')} />
        {errors.name && <p className="text-red-600 text-sm mt-1">{errors.name}</p>}
      </div>

      <textarea placeholder="Description" value={formData.description} onChange={handleChange('description')} className="w-full mb-4 p-2 border rounded" />

      <div className="grid grid-cols-2 gap-4 mb-4">
        <div>
          <input type="number" step="0.01" placeholder="Price (AUD) *" value={formData.price} onChange={handleChange('price')} className={fieldClass('price')} />
          {errors.price && <p className="text-red-600 text-sm mt-1">{errors.price}</p>}
        </div>
        <div>
          <input type="number" step="1" placeholder="Stock *" value={formData.stock} onChange={handleChange('stock')} className={fieldClass('stock')} />
          {errors.stock && <p className="text-red-600 text-sm mt-1">{errors.stock}</p>}
        </div>
      </div>

      <select value={formData.category} onChange={handleChange('category')} className="w-full mb-4 p-2 border rounded">
        {CATEGORIES.map((c) => <option key={c} value={c}>{c}</option>)}
      </select>

      <input type="url" placeholder="Image URL" value={formData.imageUrl} onChange={handleChange('imageUrl')} className="w-full mb-4 p-2 border rounded" />

      <div className="flex gap-2">
        <button type="submit" className="flex-1 bg-pink-600 text-white p-2 rounded hover:bg-pink-700">
          {editingFlower ? 'Save Changes' : 'Add Flower'}
        </button>
        {editingFlower && (
          <button type="button" onClick={onCancel} className="px-4 bg-gray-300 rounded hover:bg-gray-400">
            Cancel
          </button>
        )}
      </div>
    </form>
  );
};

export default FlowerForm;