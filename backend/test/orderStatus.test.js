// OFS-81: unit tests for the order status flow
// Pending -> Delivering -> Delivered, and Pending -> Cancelled
const { expect } = require('chai');
const sinon = require('sinon');
const mongoose = require('mongoose');
const Order = require('../models/Order');
const Flower = require('../models/Flower');
const { updateOrderStatus } = require('../controllers/orderController');

// A fake Express response that records what the controller sends back
const mockRes = () => {
    const res = {};
    res.status = sinon.stub().returns(res);
    res.json = sinon.stub().returns(res);
    return res;
};

const orderId = new mongoose.Types.ObjectId().toString();

// Makes the controller see an order that is currently in `fromStatus`
const stubOrder = (fromStatus) => {
    sinon.stub(Order, 'findById').resolves({ _id: orderId, status: fromStatus });
    const updated = { _id: orderId, flowerId: 'f1', quantity: 2, populate: sinon.stub().resolves() };
    sinon.stub(Order, 'findOneAndUpdate').callsFake(async (filter, update) => ({ ...updated, ...update }));
    sinon.stub(Flower, 'updateOne').resolves();
};

const changeStatus = async (fromStatus, toStatus) => {
    stubOrder(fromStatus);
    const req = { params: { id: orderId }, body: { status: toStatus } };
    const res = mockRes();
    // Since the refactor, errors go to next() and the errorHandler sends the response.
    // This fake next() lets the test see the error.
    const next = sinon.spy();
    await updateOrderStatus(req, res, next);
    return { res, next };
};

describe('OFS-81 Order status flow', () => {
    afterEach(() => sinon.restore());

    describe('allowed changes', () => {
        it('Pending -> Delivering succeeds', async () => {
            const { res, next } = await changeStatus('Pending', 'Delivering');
            expect(next.called).to.equal(false); // no error
            expect(res.json.firstCall.args[0].status).to.equal('Delivering');
        });

        it('Delivering -> Delivered succeeds', async () => {
            const { res } = await changeStatus('Delivering', 'Delivered');
            expect(res.json.firstCall.args[0].status).to.equal('Delivered');
        });

        it('Pending -> Cancelled succeeds and returns the stock', async () => {
            const { res } = await changeStatus('Pending', 'Cancelled');
            expect(res.json.firstCall.args[0].status).to.equal('Cancelled');
            expect(Flower.updateOne.calledOnce).to.equal(true);
        });
    });

    describe('rejected changes', () => {
        const rejected = [
            ['Pending', 'Delivered'],   // must go through Delivering first
            ['Delivering', 'Cancelled'], // too late to cancel
            ['Delivering', 'Pending'],
            ['Delivered', 'Pending'],
            ['Cancelled', 'Delivering'],
        ];

        rejected.forEach(([from, to]) => {
            it(`${from} -> ${to} is rejected with 400`, async () => {
                const { next } = await changeStatus(from, to);
                const error = next.firstCall.args[0]; // the error passed to next()
                expect(error.statusCode).to.equal(400);
                expect(error.message).to.be.a('string');
                expect(Order.findOneAndUpdate.called).to.equal(false);
            });
        });
    });
});
