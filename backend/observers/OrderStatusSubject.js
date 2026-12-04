// OFS-82: Observer pattern - the SUBJECT
//
// The subject keeps a list of observers.
// When an order's status changes, the subject tells every observer on the list.
// The subject does not care what each observer does with the news.

class OrderStatusSubject {
    constructor() {
        // The list of observers. It starts empty.
        this.observers = [];
    }

    // Add an observer to the list
    subscribe(observer) {
        this.observers.push(observer);
    }

    // Remove an observer from the list
    unsubscribe(observer) {
        const index = this.observers.indexOf(observer);
        if (index !== -1) {
            this.observers.splice(index, 1);
        }
    }

    // Tell every observer that an order's status has changed.
    // event looks like: { order: ..., previousStatus: 'Pending', newStatus: 'Delivering' }
    async notify(event) {
        for (const observer of this.observers) {
            try {
                await observer.update(event);
            } catch (error) {
                // If one observer fails, we only log the error.
                // The order status change must still succeed.
                console.error('An order status observer failed:', error.message);
            }
        }
    }
}

// The whole app shares this one subject
const orderStatusSubject = new OrderStatusSubject();

module.exports = { OrderStatusSubject, orderStatusSubject };
