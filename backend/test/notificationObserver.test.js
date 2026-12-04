// OFS-82: unit tests for the Observer pattern behind in-app notifications

const { expect } = require('chai');
const sinon = require('sinon');
const Order = require('../models/Order');
const Flower = require('../models/Flower');
const Notification = require('../models/Notification');
const { OrderStatusSubject, orderStatusSubject } = require('../observers/OrderStatusSubject');
const { NotificationObserver, buildMessage } = require('../observers/NotificationObserver');
const { updateOrderStatus } = require('../controllers/orderController');

// A sample order used by the tests
const sampleOrder = {
    _id: '650000000000000000000001',
    customerId: '650000000000000000000002',
    flowerName: 'Red Roses',
    flowerId: '650000000000000000000003',
    quantity: 1,
};

// A fake Express "res" object. It records what the controller sends back.
function makeFakeResponse() {
    const res = {};
    res.status = sinon.stub().returns(res);
    res.json = sinon.stub().returns(res);
    return res;
}

describe('OFS-82 Order status notifications (Observer pattern)', function () {
    // Undo all fakes after each test
    afterEach(function () {
        sinon.restore();
    });

    // ---------- The subject ----------

    it('the subject tells every observer about a status change', async function () {
        const subject = new OrderStatusSubject();
        const observerA = { update: sinon.stub().resolves() };
        const observerB = { update: sinon.stub().resolves() }; // e.g. a future email observer
        subject.subscribe(observerA);
        subject.subscribe(observerB);

        const event = { order: sampleOrder, previousStatus: 'Pending', newStatus: 'Delivering' };
        await subject.notify(event);

        expect(observerA.update.calledOnce).to.equal(true);
        expect(observerB.update.calledOnce).to.equal(true);
    });

    it('the subject keeps going when one observer fails', async function () {
        sinon.stub(console, 'error'); // hide the error message in the test output
        const subject = new OrderStatusSubject();
        const brokenObserver = { update: sinon.stub().rejects(new Error('database down')) };
        const workingObserver = { update: sinon.stub().resolves() };
        subject.subscribe(brokenObserver);
        subject.subscribe(workingObserver);

        await subject.notify({ order: sampleOrder, previousStatus: 'Pending', newStatus: 'Delivering' });

        expect(workingObserver.update.calledOnce).to.equal(true);
    });

    it('an observer is not told after it unsubscribes', async function () {
        const subject = new OrderStatusSubject();
        const observer = { update: sinon.stub().resolves() };
        subject.subscribe(observer);
        subject.unsubscribe(observer);

        await subject.notify({ order: sampleOrder, previousStatus: 'Pending', newStatus: 'Delivering' });

        expect(observer.update.called).to.equal(false);
    });

    // ---------- The notification observer ----------

    it('builds the right message for each status', function () {
        expect(buildMessage('Delivering', 'Red Roses')).to.equal('Your order of Red Roses is on the way.');
        expect(buildMessage('Delivered', 'Red Roses')).to.equal('Your order of Red Roses has been delivered.');
        expect(buildMessage('Cancelled', 'Red Roses')).to.equal('Your order of Red Roses has been cancelled.');
        expect(buildMessage('Pending', 'Red Roses')).to.equal(null);
    });

    it('saves a notification when an order becomes Delivering', async function () {
        sinon.stub(Notification, 'create').resolves({});

        const observer = new NotificationObserver();
        await observer.update({ order: sampleOrder, previousStatus: 'Pending', newStatus: 'Delivering' });

        expect(Notification.create.calledOnce).to.equal(true);
        const saved = Notification.create.firstCall.args[0];
        expect(saved.customerId).to.equal(sampleOrder.customerId);
        expect(saved.orderId).to.equal(sampleOrder._id);
        expect(saved.status).to.equal('Delivering');
        expect(saved.message).to.equal('Your order of Red Roses is on the way.');
    });

    it('a new notification is unread by default', function () {
        const notification = new Notification({
            customerId: sampleOrder.customerId,
            orderId: sampleOrder._id,
            status: 'Delivering',
            message: 'test',
        });
        expect(notification.read).to.equal(false);
    });

    // ---------- The order controller ----------

    // Pretend the database holds an order with this status
    function fakeOrderInDatabase(currentStatus) {
        sinon.stub(Order, 'findById').resolves({ _id: sampleOrder._id, status: currentStatus });
        sinon.stub(Order, 'findOneAndUpdate').callsFake(async function (filter, update) {
            return {
                _id: sampleOrder._id,
                customerId: sampleOrder.customerId,
                flowerName: sampleOrder.flowerName,
                flowerId: sampleOrder.flowerId,
                quantity: sampleOrder.quantity,
                status: update.status,
                populate: sinon.stub().resolves(),
            };
        });
        sinon.stub(Flower, 'updateOne').resolves();
    }

    it('the controller tells the subject after a successful status change', async function () {
        fakeOrderInDatabase('Pending');
        sinon.stub(orderStatusSubject, 'notify').resolves();
        const req = { params: { id: sampleOrder._id }, body: { status: 'Delivering' } };
        const res = makeFakeResponse();

        await updateOrderStatus(req, res);

        expect(orderStatusSubject.notify.calledOnce).to.equal(true);
        const event = orderStatusSubject.notify.firstCall.args[0];
        expect(event.previousStatus).to.equal('Pending');
        expect(event.newStatus).to.equal('Delivering');
    });

    it('the controller does not tell the subject when the change is rejected', async function () {
        fakeOrderInDatabase('Delivered');
        sinon.stub(orderStatusSubject, 'notify').resolves();
        const req = { params: { id: sampleOrder._id }, body: { status: 'Pending' } };
        const res = makeFakeResponse();

        await updateOrderStatus(req, res);

        expect(res.status.calledWith(400)).to.equal(true);
        expect(orderStatusSubject.notify.called).to.equal(false);
    });

    it('the order is still updated when saving the notification fails', async function () {
        fakeOrderInDatabase('Pending');
        sinon.stub(console, 'error');
        sinon.stub(Notification, 'create').rejects(new Error('database down'));
        const observer = new NotificationObserver();
        orderStatusSubject.subscribe(observer);
        const req = { params: { id: sampleOrder._id }, body: { status: 'Delivering' } };
        const res = makeFakeResponse();

        await updateOrderStatus(req, res);
        orderStatusSubject.unsubscribe(observer); // clean up for the other tests

        expect(res.status.called).to.equal(false); // no error status was sent
        expect(res.json.firstCall.args[0].status).to.equal('Delivering');
    });
});
