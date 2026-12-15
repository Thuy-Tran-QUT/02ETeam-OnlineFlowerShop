// NFR – Data integrity of multi-item orders
// "Placing an order is all-or-nothing: when any item cannot be reserved or the order cannot be saved,
//  the stock of every flower is exactly as it was before; concurrent orders never oversell stock."
process.env.NODE_ENV = 'test';

const { expect } = require('chai');
const sinon = require('sinon');
const mongoose = require('mongoose');

const OrderService = require('../services/OrderService');
const OrderValidator = require('../validators/OrderValidator');
const { AppError } = require('../errors/AppError');

const id = () => new mongoose.Types.ObjectId().toString();

// In-memory Flower model. findOneAndUpdate checks and changes stock in one synchronous step,
// like MongoDB's atomic conditional update. lowest[] records the smallest stock ever seen.
const fakeFlowerModel = (catalogue) => {
    const stock = Object.fromEntries(catalogue.map((f) => [f._id, f.stock]));
    const lowest = { ...stock };
    const byId = Object.fromEntries(catalogue.map((f) => [f._id, f]));
    const change = (_id, delta) => {
        stock[_id] += delta;
        lowest[_id] = Math.min(lowest[_id], stock[_id]);
    };
    return {
        stock,
        lowest,
        byId,
        findOneAndUpdate: sinon.stub().callsFake(async ({ _id, stock: { $gte } }, { $inc }) => {
            if (!(_id in stock) || stock[_id] < $gte) return null;
            change(_id, $inc.stock);
            return { ...byId[_id], stock: stock[_id] };
        }),
        findById: sinon.stub().callsFake(async (_id) => (_id in stock ? { ...byId[_id], stock: stock[_id] } : null)),
        updateOne: sinon.stub().callsFake(async ({ _id }, { $inc }) => {
            if (_id in stock) change(_id, $inc.stock);
        }),
    };
};

const fakeOrderModel = () => ({ create: sinon.stub().callsFake(async (data) => ({ _id: id(), status: 'Pending', ...data })) });

const DELIVERY = { deliveryAddress: '1 George St, Brisbane', deliveryDate: '2026-12-20', cardMessage: '' };

const setup = (catalogue, { orderModel = fakeOrderModel() } = {}) => {
    const flowerModel = fakeFlowerModel(catalogue);
    const service = new OrderService({
        flowerModel,
        orderModel,
        validator: new OrderValidator({ today: () => '2026-12-13' }),
    });
    return { service, flowerModel, orderModel };
};

const order = (...items) => ({ ...DELIVERY, items: items.map(([flowerId, quantity]) => ({ flowerId, quantity })) });

describe('NFR – order data integrity (all-or-nothing, no overselling)', () => {
    let ROSE;
    let TULIP;
    let catalogue;

    beforeEach(() => {
        ROSE = id();
        TULIP = id();
        catalogue = [
            { _id: ROSE, name: 'Rose', price: 12.5, stock: 10 },
            { _id: TULIP, name: 'Tulip', price: 8, stock: 5 },
        ];
    });

    describe('every failed order leaves all stock unchanged', () => {
        const failures = [
            ['invalid input (past delivery date)', () => ({ ...order([ROSE, 2]), deliveryDate: '2020-01-01' }), 400],
            ['second item has too little stock', () => order([ROSE, 4], [TULIP, 6]), 400],
            ['last item is an unknown flower', () => order([ROSE, 1], [TULIP, 1], [id(), 1]), 404],
        ];

        failures.forEach(([name, makeInput, status]) => {
            it(`${name} -> ${status}, stock identical to before`, async () => {
                const { service, flowerModel, orderModel } = setup(catalogue);
                const before = { ...flowerModel.stock };

                let error;
                try {
                    await service.placeOrder('customer-1', makeInput());
                } catch (e) {
                    error = e;
                }

                expect(error).to.be.instanceOf(AppError);
                expect(error.statusCode).to.equal(status);
                expect(flowerModel.stock).to.deep.equal(before);
                expect(orderModel.create.called).to.equal(false);
            });
        });

        it('the order cannot be saved -> original error passed on, stock identical to before', async () => {
            const orderModel = { create: sinon.stub().rejects(new Error('database unavailable')) };
            const { service, flowerModel } = setup(catalogue, { orderModel });
            const before = { ...flowerModel.stock };

            let error;
            try {
                await service.placeOrder('customer-1', order([ROSE, 3], [TULIP, 2]));
            } catch (e) {
                error = e;
            }

            expect(error.message).to.equal('database unavailable');
            expect(flowerModel.stock).to.deep.equal(before);
        });
    });

    describe('concurrent orders', () => {
        it('never oversell: 5 customers each order 3 of 10 roses at once -> exactly 3 succeed, stock never below 0', async () => {
            const { service, flowerModel } = setup(catalogue);

            const results = await Promise.allSettled(
                [1, 2, 3, 4, 5].map((n) => service.placeOrder(`customer-${n}`, order([ROSE, 3])))
            );

            const succeeded = results.filter((r) => r.status === 'fulfilled');
            const failed = results.filter((r) => r.status === 'rejected');
            expect(succeeded).to.have.length(3);
            expect(failed).to.have.length(2);
            failed.forEach((r) => expect(r.reason.statusCode).to.equal(400));
            expect(flowerModel.stock[ROSE]).to.equal(1);
            expect(flowerModel.lowest[ROSE]).to.be.at.least(0);
        });

        it('competing multi-item orders keep stock consistent with the orders that were saved', async () => {
            const { service, flowerModel } = setup(catalogue);
            const inputs = [
                order([ROSE, 6], [TULIP, 3]),
                order([TULIP, 3], [ROSE, 6]),
                order([ROSE, 2], [TULIP, 1]),
            ];

            const results = await Promise.allSettled(inputs.map((input, n) => service.placeOrder(`customer-${n}`, input)));

            // Stock left = starting stock minus exactly what the saved orders contain
            const saved = results.filter((r) => r.status === 'fulfilled').map((r) => r.value);
            const sold = (flowerId) => saved
                .flatMap((o) => o.items)
                .filter((item) => String(item.flowerId) === flowerId)
                .reduce((sum, item) => sum + item.quantity, 0);

            expect(saved.length).to.be.at.least(1);
            expect(flowerModel.stock[ROSE]).to.equal(10 - sold(ROSE));
            expect(flowerModel.stock[TULIP]).to.equal(5 - sold(TULIP));
            expect(flowerModel.lowest[ROSE]).to.be.at.least(0);
            expect(flowerModel.lowest[TULIP]).to.be.at.least(0);
        });
    });

    describe('saved orders keep the price that was paid', () => {
        it('a later catalogue price change does not change the order', async () => {
            const { service, flowerModel } = setup(catalogue);

            const saved = await service.placeOrder('customer-1', order([ROSE, 2], [TULIP, 1]));
            flowerModel.byId[ROSE].price = 99; // admin edits the catalogue afterwards

            const rose = saved.items.find((item) => String(item.flowerId) === ROSE);
            expect(rose.unitPrice).to.equal(12.5);
            expect(rose.subtotal).to.equal(25);
            expect(saved.totalPrice).to.equal(33);
        });
    });

    describe('restocking a cancelled order', () => {
        it('returns exactly the ordered quantities', async () => {
            const { service, flowerModel } = setup(catalogue);
            const before = { ...flowerModel.stock };

            const saved = await service.placeOrder('customer-1', order([ROSE, 4], [TULIP, 2]));
            await service.restockOrder(saved);

            expect(flowerModel.stock).to.deep.equal(before);
        });

        it('is not affected by a flower that was deleted after the order', async () => {
            const { service, flowerModel } = setup(catalogue);
            const saved = await service.placeOrder('customer-1', order([ROSE, 1], [TULIP, 1]));

            delete flowerModel.stock[TULIP]; // flower removed from the catalogue
            await service.restockOrder(saved);

            expect(flowerModel.stock[ROSE]).to.equal(10);
            expect(flowerModel.stock).to.not.have.property(TULIP);
        });
    });
});
