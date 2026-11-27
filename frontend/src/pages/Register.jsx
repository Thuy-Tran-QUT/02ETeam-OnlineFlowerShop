import { useState } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import axiosInstance from '../axiosConfig';

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

const validate = ({ name, email, password, confirmPassword }) => {
  const errors = {};
  if (!name.trim()) errors.name = 'Name is required';
  if (!EMAIL_PATTERN.test(email.trim())) errors.email = 'Enter a valid email address';
  if (password.length < 6) errors.password = 'Password must be at least 6 characters';
  if (confirmPassword !== password) errors.confirmPassword = 'Passwords do not match';
  return errors;
};

const Register = () => {
  const [formData, setFormData] = useState({ name: '', email: '', password: '', confirmPassword: '' });
  const [errors, setErrors] = useState({});
  const [serverError, setServerError] = useState('');
  const navigate = useNavigate();

  const handleChange = (field) => (e) => setFormData({ ...formData, [field]: e.target.value });

  const handleSubmit = async (e) => {
    e.preventDefault();
    setServerError('');
    const found = validate(formData);
    setErrors(found);
    if (Object.keys(found).length) return;

    try {
      const { name, email, password } = formData;
      await axiosInstance.post('/api/auth/register', { name, email, password });
      navigate('/login', { state: { registered: true } });
    } catch (error) {
      setServerError(
        error.response
          ? error.response.data?.message || 'Registration failed. Please try again.'
          : 'Cannot reach the server. Please try again later.'
      );
    }
  };

  const fieldClass = (field) => `w-full p-2 border rounded ${errors[field] ? 'border-red-500' : ''}`;

  return (
    <div className="max-w-md mx-auto mt-20">
      <form onSubmit={handleSubmit} className="bg-white p-6 shadow-md rounded" noValidate>
        <h1 className="text-2xl font-bold mb-4 text-center">Register</h1>
        {serverError && <p className="mb-4 p-2 bg-red-100 text-red-700 rounded">{serverError}</p>}

        {[
          { field: 'name', type: 'text', placeholder: 'Name' },
          { field: 'email', type: 'email', placeholder: 'Email' },
          { field: 'password', type: 'password', placeholder: 'Password (min 6 characters)' },
          { field: 'confirmPassword', type: 'password', placeholder: 'Confirm password' },
        ].map(({ field, type, placeholder }) => (
          <div key={field} className="mb-4">
            <input type={type} placeholder={placeholder} value={formData[field]} onChange={handleChange(field)} className={fieldClass(field)} />
            {errors[field] && <p className="text-red-600 text-sm mt-1">{errors[field]}</p>}
          </div>
        ))}

        <button type="submit" className="w-full bg-green-600 text-white p-2 rounded hover:bg-green-700">
          Register
        </button>
        <p className="text-sm text-center mt-4">
          Already have an account? <Link to="/login" className="text-blue-600 underline">Log in</Link>
        </p>
      </form>
    </div>
  );
};

export default Register;