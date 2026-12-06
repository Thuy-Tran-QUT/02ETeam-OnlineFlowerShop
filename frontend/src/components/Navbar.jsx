import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';

const Navbar = () => {
  const { user, logout } = useAuth();
  const navigate = useNavigate();

  const handleLogout = () => {
    logout();
    navigate('/login');
  };

  return (
    <nav className="bg-blue-600 text-white p-4 flex justify-between items-center">
      <Link to="/" className="text-2xl font-bold">Online Flower Shop</Link>
      <div>
        {user ? (
          <>
            {user.role === 'admin' && <Link to="/admin/users" className="mr-4">Users</Link>}
            {user.role === 'admin' && <Link to="/admin/flowers" className="mr-4">Manage Flowers</Link>}
            {user.role === 'admin' && <Link to="/admin/orders" className="mr-4">Orders</Link>}
            <Link to="/catalogue" className="mr-4">Catalogue</Link>
            {user.role === 'customer' && <Link to="/my-orders" className="mr-4">My Orders</Link>}
            {/* OFS-83: link to the customer's notifications */}
            {user.role === 'customer' && <Link to="/notifications" className="mr-4">Notifications</Link>}
            <Link to="/tasks" className="mr-4">Tasks</Link>
            <Link to="/profile" className="mr-4">Profile</Link>
            <span className="mr-4 text-sm bg-white text-blue-600 px-2 py-1 rounded">{user.role}</span>
            <button onClick={handleLogout} className="bg-red-500 px-4 py-2 rounded hover:bg-red-700">
              Logout
            </button>
          </>
          ) : (
          <>
            <Link to="/catalogue" className="mr-4">Catalogue</Link>
            <Link to="/login" className="mr-4">Login</Link>
            <Link
              to="/register"
              className="bg-green-500 px-4 py-2 rounded hover:bg-green-700"
            >
              Register
            </Link>
          </>
        )}
      </div>
    </nav>
  );
};

export default Navbar;
