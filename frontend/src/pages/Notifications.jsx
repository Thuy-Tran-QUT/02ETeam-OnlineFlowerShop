// OFS-83: the "My Notifications" page for customers
//
// When the page opens, it asks the backend for the customer's notifications
// (GET /api/notifications) and shows them in a list, newest first.
// Unread notifications are marked with a "New" label.

import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import axiosInstance from '../axiosConfig';
import { useAuth } from '../context/AuthContext';
import StatusBadge from '../components/StatusBadge';

const Notifications = () => {
  // The logged-in user. user.token is the login token the backend needs.
  const { user } = useAuth();

  // "State" is data the page remembers. When it changes, the page redraws.
  const [notifications, setNotifications] = useState([]); // the list from the backend
  const [loading, setLoading] = useState(true);           // true while we wait for the backend
  const [error, setError] = useState('');                 // an error message, if loading fails

  // useEffect runs this code once when the page opens
  useEffect(() => {
    axiosInstance
      .get('/api/notifications', { headers: { Authorization: `Bearer ${user.token}` } })
      .then((res) => setNotifications(res.data))
      .catch(() => setError('Could not load your notifications. Please try again later.'))
      .finally(() => setLoading(false));
  }, [user]);

  // Count how many notifications the customer has not read yet
  const unreadCount = notifications.filter((n) => !n.read).length;

  return (
    <div className="container mx-auto p-6 max-w-3xl">
      <h1 className="text-3xl font-bold mb-2">My Notifications</h1>
      {!loading && !error && notifications.length > 0 && (
        <p className="text-gray-600 mb-6">{unreadCount} unread</p>
      )}

      {/* While waiting for the backend */}
      {loading && <p className="text-center text-gray-500">Loading your notifications...</p>}

      {/* If loading failed */}
      {error && <p className="p-4 bg-red-100 text-red-700 rounded">{error}</p>}

      {/* If the customer has no notifications yet */}
      {!loading && !error && notifications.length === 0 && (
        <div className="bg-white p-10 rounded shadow text-center">
          <p className="text-gray-500 mb-4">You have no notifications yet.</p>
          <Link to="/my-orders" className="inline-block bg-pink-600 text-white px-4 py-2 rounded hover:bg-pink-700">
            View my orders
          </Link>
        </div>
      )}

      {/* The list of notifications. The backend already sorted them newest first. */}
      <div className="space-y-3">
        {notifications.map((n) => (
          <div
            key={n._id}
            // Unread notifications get a pink border on the left so they stand out
            className={`bg-white p-4 rounded shadow flex justify-between items-start ${
              n.read ? '' : 'border-l-4 border-pink-600'
            }`}
          >
            <div>
              <p className={n.read ? 'text-gray-700' : 'font-semibold'}>{n.message}</p>
              <p className="text-sm text-gray-500 mt-1">
                {new Date(n.createdAt).toLocaleString('en-AU')}
              </p>
            </div>
            <div className="flex items-center gap-2 ml-4">
              {!n.read && (
                <span className="text-xs font-semibold bg-pink-100 text-pink-700 px-2 py-0.5 rounded">New</span>
              )}
              <StatusBadge status={n.status} />
            </div>
          </div>
        ))}
      </div>
    </div>
  );
};

export default Notifications;
