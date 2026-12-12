// OFS-83: unit tests for viewing notifications (GET /api/notifications)

const { expect } = require('chai');
const sinon = require('sinon');
const chai = require('chai');
const chaiHttp = require('chai-http');
const Notification = require('../models/Notification');
const express = require('express');
const { getMyNotifications } = require('../controllers/notificationController');
const notificationRoutes = require('../routes/notificationRoutes');

chai.use(chaiHttp);

// A small test app that only has the notification routes.
// We do not load the whole server here, so these tests stay separate from the others.
const app = express();
app.use('/api/notifications', notificationRoutes);

// A fake Express "res" object. It records what the controller sends back.
function makeFakeResponse() {
    const res = {};
    res.status = sinon.stub().returns(res);
    res.json = sinon.stub().returns(res);
    return res;
}

// Make Notification.find(...).sort(...) return the list we choose,
// and remember what the controller searched for.
function fakeNotificationsInDatabase(list) {
    const sortStub = sinon.stub().resolves(list);
    const findStub = sinon.stub(Notification, 'find').returns({ sort: sortStub });
    return { findStub: findStub, sortStub: sortStub };
}

describe('OFS-83 View my notifications', function () {
    afterEach(function () {
        sinon.restore();
    });

    it('returns the notifications of the logged-in customer', async function () {
        const list = [
            { message: 'Your order of Red Roses has been delivered.', read: false },
            { message: 'Your order of Red Roses is on the way.', read: true },
        ];
        const fakes = fakeNotificationsInDatabase(list);
        const req = { user: { _id: 'customer-1' } };
        const res = makeFakeResponse();

        await getMyNotifications(req, res);

        // It searched only for this customer's notifications
        expect(fakes.findStub.firstCall.args[0]).to.deep.equal({ customerId: 'customer-1' });
        // It sent the list back, including whether each one is read
        expect(res.json.firstCall.args[0]).to.deep.equal(list);
    });

    it('sorts the notifications newest first', async function () {
        const fakes = fakeNotificationsInDatabase([]);
        const req = { user: { _id: 'customer-1' } };
        const res = makeFakeResponse();

        await getMyNotifications(req, res);

        expect(fakes.sortStub.firstCall.args[0]).to.deep.equal({ createdAt: -1 });
    });

    it('returns an empty list when the customer has no notifications', async function () {
        fakeNotificationsInDatabase([]);
        const req = { user: { _id: 'customer-1' } };
        const res = makeFakeResponse();

        await getMyNotifications(req, res);

        expect(res.json.firstCall.args[0]).to.deep.equal([]);
    });

    it('returns 500 when the database fails', async function () {
        const sortStub = sinon.stub().rejects(new Error('database down'));
        sinon.stub(Notification, 'find').returns({ sort: sortStub });
        const req = { user: { _id: 'customer-1' } };
        const res = makeFakeResponse();

        await getMyNotifications(req, res);

        expect(res.status.calledWith(500)).to.equal(true);
    });

    it('returns 401 when the user is not logged in', async function () {
        // sending a real HTTP request to the app, without a login token
        const response = await chai.request(app).get('/api/notifications');

        expect(response.status).to.equal(401);
    });
});
