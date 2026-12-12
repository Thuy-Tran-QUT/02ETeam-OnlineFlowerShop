
const express = require('express');
const dotenv = require('dotenv');
const cors = require('cors');
const connectDB = require('./config/db');
require('./observers'); // OFS-82: register the order status observers
const { errorHandler, notFound } = require('./middleware/errorHandler');

dotenv.config();


const app = express();

app.use(cors());
app.use(express.json());
app.use('/api/server', require('./routes/serverRoutes')); // OFS-121: which instance answered
app.use('/api/auth', require('./routes/authRoutes'));
app.use('/api/tasks', require('./routes/taskRoutes'));
app.use('/api/flowers', require('./routes/flowerRoutes'));
app.use('/api/orders', require('./routes/orderRoutes'));
app.use('/api/notifications', require('./routes/notificationRoutes')); // OFS-83

// Must be registered after all routes
app.use('/api', notFound);
app.use(errorHandler);

// Export the app object for testing
if (require.main === module) {
    connectDB();
    // If the file is run directly, start the server
    const PORT = process.env.PORT || 5001;
    app.listen(PORT, () => console.log(`Server running on port ${PORT}`));
  }


module.exports = app
