// OFS-82: connect the observers to the subject when the server starts.
//
// To add another observer later (for example, an EmailObserver),
// create it and subscribe it here. The order controller does not need to change.

const { orderStatusSubject } = require('./OrderStatusSubject');
const { NotificationObserver } = require('./NotificationObserver');

orderStatusSubject.subscribe(new NotificationObserver());

module.exports = orderStatusSubject;
