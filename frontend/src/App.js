import { BrowserRouter as Router, Routes, Route } from 'react-router-dom';
import Navbar from './components/Navbar';
import Login from './pages/Login';
import Register from './pages/Register';
import Profile from './pages/Profile';
import Tasks from './pages/Tasks';
import ProtectedRoute from './components/ProtectedRoute';
import AdminUsers from './pages/AdminUsers';
import RegisterAdmin from './pages/RegisterAdmin';
import ManageFlowers from './pages/ManageFlowers';
import Catalogue from './pages/Catalogue';
import OrderForm from './pages/OrderForm';
import Cart from './pages/Cart';
import Checkout from './pages/Checkout';
import OrderSuccess from './pages/OrderSuccess';
import MyOrders from './pages/MyOrders';
import ManageOrders from './pages/ManageOrders';
import Notifications from './pages/Notifications'; // OFS-83

function App() {
  return (
    <Router>
      <Navbar />
      <Routes>
        <Route path="/login" element={<Login />} />
        <Route path="/register" element={<Register />} />
        <Route path="/profile" element={<Profile />} />
        <Route path="/tasks" element={<Tasks />} />
        <Route path="/admin/users" element={
          <ProtectedRoute role="admin">
            <AdminUsers />
          </ProtectedRoute>
        } />
        <Route path="/admin/orders" element={
          <ProtectedRoute role="admin">
            <ManageOrders />
          </ProtectedRoute>
        } />
      <Route path="/register-admin" element={<RegisterAdmin />} />
       <Route path="/admin/flowers" element={<ProtectedRoute role="admin"><ManageFlowers /></ProtectedRoute>} />
       <Route path="/" element={<Catalogue />} />
       <Route path="/catalogue" element={<Catalogue />} />
       <Route path="/order/:flowerId" element={<ProtectedRoute role="customer"><OrderForm /></ProtectedRoute>} />
       <Route path="/cart" element={<Cart />} />
       <Route path="/checkout" element={<ProtectedRoute role="customer"><Checkout /></ProtectedRoute>} />
       <Route path="/order-success" element={<ProtectedRoute role="customer"><OrderSuccess /></ProtectedRoute>} />
       <Route path="/my-orders" element={<ProtectedRoute role="customer"><MyOrders /></ProtectedRoute>} />
       {/* OFS-83: only logged-in customers can open the notifications page */}
       <Route path="/notifications" element={<ProtectedRoute role="customer"><Notifications /></ProtectedRoute>} />
      </Routes>
    </Router>
  );
}

export default App;
