import { Link } from 'react-router-dom';
import { useCart } from '../context/CartContext';
import { useAuth } from '../context/AuthContext';
import { useEffect, useState } from 'react';
import axiosInstance from '../axiosConfig';

const CATEGORIES = ['All', 'Bouquet', 'Single stem', 'Arrangement', 'Plant'];

const Catalogue = () => {
  const [flowers, setFlowers] = useState([]);
  const [category, setCategory] = useState('All');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const { user } = useAuth();
  const [notice, setNotice] = useState(null);
  const { addToCart, quantityInCart } = useCart();

  useEffect(() => {
    axiosInstance
      .get('/api/flowers')
      .then((res) => setFlowers(res.data))
      .catch(() => setError('Could not load flowers. Please try again later.'))
      .finally(() => setLoading(false));
  }, []);

  const visible = category === 'All' ? flowers : flowers.filter((f) => f.category === category);

  return (
    <div className="container mx-auto p-6">
      <div className="flex justify-between items-center mb-6">
        <h1 className="text-3xl font-bold">Our Flowers</h1>
        <select value={category} onChange={(e) => setCategory(e.target.value)} className="p-2 border rounded">
          {CATEGORIES.map((c) => <option key={c} value={c}>{c}</option>)}
        </select>
      </div>

      {loading && <p className="text-center text-gray-500">Loading flowers...</p>}
      {notice && (
        <p className={`mb-4 p-3 rounded ${notice.ok ? 'bg-green-100 text-green-700' : 'bg-red-100 text-red-700'}`}>
          {notice.message}{notice.ok && <> · <Link to="/cart" className="underline">View cart</Link></>}
        </p>
      )}
      {error && <p className="p-4 bg-red-100 text-red-700 rounded">{error}</p>}

      {!loading && !error && visible.length === 0 && (
        <p className="bg-white p-10 rounded shadow text-center text-gray-500">
          No flowers available{category !== 'All' ? ` in ${category}` : ''}. Please check back soon.
        </p>
      )}

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
        {visible.map((f) => {
          const outOfStock = f.stock === 0;
          const inCart = quantityInCart(f._id);
          return (
            <div key={f._id} className={`bg-white rounded shadow overflow-hidden ${outOfStock ? 'opacity-60' : ''}`}>
              {f.imageUrl ? (
                <img src={f.imageUrl} alt={f.name} className="w-full h-48 object-cover" />
              ) : (
                <div className="w-full h-48 bg-pink-100 flex items-center justify-center text-pink-400">No image</div>
              )}
              <div className="p-4">
                <div className="flex justify-between items-start">
                  <h2 className="text-lg font-semibold">{f.name}</h2>
                  <span className="text-pink-600 font-bold">${Number(f.price).toFixed(2)}</span>
                </div>
                <p className="text-sm text-gray-500 mb-2">{f.category}</p>
                {f.description && <p className="text-sm text-gray-700 mb-3">{f.description}</p>}
                {outOfStock ? (
                  <span className="inline-block bg-gray-200 text-gray-700 text-sm px-2 py-1 rounded">Out of stock</span>
                ) : (
                  <span className="inline-block bg-green-100 text-green-700 text-sm px-2 py-1 rounded">{f.stock} in stock</span>
                )}

                {!outOfStock && user?.role !== 'admin' && (
                  <button
                    onClick={() => setNotice(addToCart(f))}
                    disabled={inCart >= f.stock}
                    className="mt-3 w-full bg-pink-600 text-white py-2 rounded hover:bg-pink-700 disabled:opacity-50"
                  >
                    {inCart >= f.stock ? 'All in your cart' : inCart > 0 ? `Add to cart (${inCart} in cart)` : 'Add to cart'}
                  </button>
                )}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
};

export default Catalogue;