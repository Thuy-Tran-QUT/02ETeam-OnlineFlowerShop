// OFS-84: Seed 50 test notifications for a specified customer.
//
// required for performance testing:
// "GET /api/notifications returns 50 notifications in under 1 second".
// usage (run from backend directory):
//     node scripts/seedNotifications.js perftest@example.com
// IMPORTANT: Use a test customer account only. 
// existing notifications for the target user will be cleared before seeding.

require('dotenv').config();
const mongoose = require('mongoose');

const User = require('../models/User');
const Notification = require('../models/Notification');

async function seedNotifications() {
    // Parse target email from CLI args
    const email = process.argv[2];

    if (!email) {
        console.log('Please type the customer email after the script name.');
        console.log('Example: node scripts/seedNotifications.js perftest@example.com');
        return;
    }

    await mongoose.connect(process.env.MONGO_URI);
    console.log('Connected to MongoDB');

    const customer = await User.findOne({ email: email });

    if (!customer) {
        console.log('No user found with this email: ' + email);
        return;
    }

    // Clear existing notifications to ensure an exact count of 50
    await Notification.deleteMany({ customerId: customer._id });
    console.log('Deleted the old notifications');

    // Seed 50 new notifications
    for (let number = 1; number <= 50; number++) {
        await Notification.create({
            customerId: customer._id,
            orderId: new mongoose.Types.ObjectId(), // Mock order ID for test data
            status: 'Delivering',
            message: 'Test notification number ' + number,
        });
    }

    // Verify final count
    const total = await Notification.countDocuments({ customerId: customer._id });
    console.log('Done! ' + email + ' now has ' + total + ' notifications.');
}

async function run() {
    try {
        await seedNotifications();
    } catch (error) {
        console.log('Something went wrong: ' + error.message);
    } finally {
        await mongoose.disconnect();
    }
}

run();