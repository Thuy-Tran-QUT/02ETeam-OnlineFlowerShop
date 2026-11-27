import { useEffect, useState } from 'react';
import axiosInstance from '../axiosConfig';
import FlowerForm from '../components/FlowerForm';
import { useAuth } from '../context/AuthContext';

const ManageFlowers = () => {
    const { user } = useAuth();
  const [flowers, setFlowers] = useState([]);
  const [editingFlower, setEditingFlower] = useState(null);

  useEffect(() => {
    axiosInstance
      .get('/api/flowers')
      .then((res) => setFlowers(res.data))
      .catch(() => alert('Failed to load flowers.'));
  }, []);

  const handleSaved = (flower, wasEdit) => {
    setFlowers(wasEdit ? flowers.map((f) => (f._id === flower._id ? flower : f)) : [flower, ...flowers]);
    setEditingFlower(null);
  };

  const startEdit = (flower) => {
    setEditingFlower(flower);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleDelete = async (flower) => {
  if (!window.confirm(`Delete "${flower.name}"? This cannot be undone.`)) return;
  try {
    await axiosInstance.delete(`/api/flowers/${flower._id}`, {
      headers: { Authorization: `Bearer ${user.token}` },
    });
    setFlowers(flowers.filter((f) => f._id !== flower._id));
    if (editingFlower?._id === flower._id) setEditingFlower(null);
  } catch (error) {
    alert(error.response?.data?.message || 'Failed to delete flower.');
  }
};

  return (
    <div className="container mx-auto p-6">
      <FlowerForm editingFlower={editingFlower} onSaved={handleSaved} onCancel={() => setEditingFlower(null)} />

      <h2 className="text-xl font-bold mb-2">Catalogue ({flowers.length})</h2>
      {flowers.length === 0 ? (
        <p className="bg-white p-6 rounded shadow text-gray-500 text-center">
          No flowers yet. Add your first flower above.
        </p>
      ) : (
        <table className="w-full bg-white shadow rounded">
          <thead>
            <tr className="text-left border-b">
              <th className="p-2">Image</th><th className="p-2">Name</th><th className="p-2">Category</th>
              <th className="p-2">Price</th><th className="p-2">Stock</th><th className="p-2">Actions</th>
            </tr>
          </thead>
          <tbody>
            {flowers.map((f) => (
              <tr key={f._id} className={`border-b ${editingFlower?._id === f._id ? 'bg-yellow-50' : ''}`}>
                <td className="p-2">
                  {f.imageUrl ? <img src={f.imageUrl} alt={f.name} className="w-12 h-12 object-cover rounded" /> : '—'}
                </td>
                <td className="p-2">{f.name}</td>
                <td className="p-2">{f.category}</td>
                <td className="p-2">${Number(f.price).toFixed(2)}</td>
                <td className="p-2">{f.stock}</td>
                <td className="p-2">
                  <button onClick={() => startEdit(f)} className="mr-2 bg-yellow-500 text-white px-3 py-1 rounded hover:bg-yellow-600">
                    Edit
                  </button>

                  <button onClick={() => handleDelete(f)} className="bg-red-500 text-white px-3 py-1 rounded hover:bg-red-600">
                    Delete
                </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </div>
  );
};

export default ManageFlowers;