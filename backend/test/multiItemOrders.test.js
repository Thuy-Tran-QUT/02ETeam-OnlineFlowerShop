// Multi-item orders: OrderService (Facade), OrderValidator items rules, Order model
process.env.NODE_ENV = 'test';

const { expect } = require('chai');
const sinon = require('sinon');
const mongoose = require('mongoose');

const OrderService = require('../services/OrderService');
const OrderValidator = require('../validators/OrderValidator');
const Order = require('../models/Order');
const { AppError, ValidationError, NotFoundError } = require('../errors/AppError');

const id = () => new mongoose.Types.ObjectId().toString();
const ROSE = id();
const TULIP = id();
const LILY = id();

const flowers = {
    [ROSE]: { _id: ROSE, name: 'Rose', price: 12.5, stock: 10 },
    [TULIP]: { _id: TULIP, name: 'Tulip', price: 8, stock: 5 },
    [LILY]: { _id: LILY, name: 'Lily', price: 15, stock: 0 },
};

// Fake Flower model that keeps stock in memory
const fakeFlowerModel = () => {
    const stock = Object.fromEntries(Object.values(flowers).map((f) => [f._id, f.stock]));
    return {
        stock,
        findOneAndUpdate: sinon.stub().callsFake(async ({ _id, stock: { $gte } }, { $inc }) => {
            if (!(_id in stock) || stock[_id] < $gte) return null;
            stock[_id] += $inc.stock;
            return { ...flowers[_id], stock: stock[_id] };
        }),
        findById: sinon.stub().callsFake(async (_id) => (_id in stock ? { ...flowers[_id], stock: stock[_id] } : null)),
        updateOne: sinon.stub().callsFake(async ({ _id }, { $inc }) => {
            if (_id in stock) stock[_id] += $inc.stock;
        }),
    };
};

const fakeOrderModel = () => ({ create: sinon.stub().callsFake(async (data) => ({ _id: id(), status: 'Pending', ...data })) });

const baseInput = {
    deliveryAddress: '  1 George St, Brisbane  ',
    deliveryDate: '2026-12-10',
    cardMessage: ' Happy birthday ',
};

const makeService = () => {
    const flowerModel = fakeFlowerModel();
    const orderModel = fakeOrderModel();
    const service = new OrderService({
        flowerModel,
        orderModel,
        validator: new OrderValidator({ today: () => '2026-12-04' }),
    });
    return { service, flowerModel, orderModel };
};

describe('OrderValidator – items', () => {
    const v = new OrderValidator({ today: () => '2026-12-04' });

    it('accepts several different flowers', () => {
        expect(v.isValid({ ...baseInput, items: [{ flowerId: ROSE, quantity: 2 }, { flowerId: TULIP, quantity: 1 }] })).to.be.true;
    });

    it('still accepts the old single-flower body', () => {
        expect(v.isValid({ ...baseInput, flowerId: ROSE, quantity: 1 })).to.be.true;
    });

    it('rejects an empty items list', () => {
        expect(v.getErrors({ ...baseInput, items: [] })).to.include('The order must contain at least one flower');
    });

    it('rejects more than 10 different flowers', () => {
        const items = Array.from({ length: 11 }, () => ({ flowerId: id(), quantity: 1 }));
        expect(v.getErrors({ ...baseInput, items })).to.include('An order can contain at most 10 different flowers');
    });

    it('rejects the same flower twice', () => {
        const errors = v.getErrors({ ...baseInput, items: [{ flowerId: ROSE, quantity: 1 }, { flowerId: ROSE, quantity: 2 }] });
        expect(errors).to.include('Item 2: The same flower appears more than once; change its quantity instead');
    });

    it('names the line number of an invalid item', () => {
        const errors = v.getErrors({ ...baseInput, items: [{ flowerId: ROSE, quantity: 1 }, { flowerId: 'bad', quantity: 0 }] });
        expect(errors).to.include('Item 2: A valid flower must be selected');
        expect(errors).to.include('Item 2: Quantity must be a whole number of at least 1');
    });
});

describe('OrderService.placeOrder (Facade)', () => {
    afterEach(() => sinon.restore());

    it('creates one order with a snapshot of every item and the correct total', async () => {
        const { service, flowerModel, orderModel } = makeService();
        const order = await service.placeOrder('customer1', {
            ...baseInput,
            items: [{ flowerId: ROSE, quantity: 3 }, { flowerId: TULIP, quantity: '2' }],
        });

        expect(order.items).to.deep.equal([
            { flowerId: ROSE, flowerName: 'Rose', unitPrice: 12.5, quantity: 3, subtotal: 37.5 },
            { flowerId: TULIP, flowerName: 'Tulip', unitPrice: 8, quantity: 2, subtotal: 16 },
        ]);
        expect(order.totalPrice).to.equal(53.5);
        expect(order.customerId).to.equal('customer1');
        expect(order.deliveryAddress).to.equal('1 George St, Brisbane');
        expect(order.cardMessage).to.equal('Happy birthday');
        expect(flowerModel.stock[ROSE]).to.equal(7);
        expect(flowerModel.stock[TULIP]).to.equal(3);
        expect(orderModel.create.calledOnce).to.be.true;
    });

    it('rounds the total to 2 decimals', async () => {
        const { service } = makeService();
        flowers[TULIP].price = 0.1;
        try {
            const order = await service.placeOrder('c', { ...baseInput, items: [{ flowerId: TULIP, quantity: 3 }] });
            expect(order.totalPrice).to.equal(0.3);
        } finally {
            flowers[TULIP].price = 8;
        }
    });

    it('turns the old single-flower body into one item', async () => {
        const { service } = makeService();
        const order = await service.placeOrder('c', { ...baseInput, flowerId: ROSE, quantity: 1 });
        expect(order.items).to.have.lengthOf(1);
        expect(order.items[0].flowerName).to.equal('Rose');
    });

    it('rejects invalid input before touching stock', async () => {
        const { service, flowerModel } = makeService();
        let error;
        try {
            await service.placeOrder('c', { ...baseInput, items: [] });
        } catch (e) {
            error = e;
        }
        expect(error).to.be.instanceOf(ValidationError);
        expect(flowerModel.findOneAndUpdate.called).to.be.false;
    });

    it('all-or-nothing: not enough stock for the 2nd item -> 400 and the 1st item is put back', async () => {
        const { service, flowerModel, orderModel } = makeService();
        let error;
        try {
            await service.placeOrder('c', { ...baseInput, items: [{ flowerId: ROSE, quantity: 4 }, { flowerId: TULIP, quantity: 6 }] });
        } catch (e) {
            error = e;
        }
        expect(error).to.be.instanceOf(AppError);
        expect(error.statusCode).to.equal(400);
        expect(error.message).to.equal('Only 5 left in stock for Tulip');
        expect(flowerModel.stock[ROSE]).to.equal(10); // reserved, then released
        expect(flowerModel.stock[TULIP]).to.equal(5);
        expect(orderModel.create.called).to.be.false;
    });

    it('names an out-of-stock flower', async () => {
        const { service } = makeService();
        let error;
        try {
            await service.placeOrder('c', { ...baseInput, items: [{ flowerId: LILY, quantity: 1 }] });
        } catch (e) {
            error = e;
        }
        expect(error.message).to.equal('Lily is out of stock');
    });

    it('unknown flower -> 404 and earlier items are put back', async () => {
        const { service, flowerModel } = makeService();
        let error;
        try {
            await service.placeOrder('c', { ...baseInput, items: [{ flowerId: ROSE, quantity: 2 }, { flowerId: id(), quantity: 1 }] });
        } catch (e) {
            error = e;
        }
        expect(error).to.be.instanceOf(NotFoundError);
        expect(flowerModel.stock[ROSE]).to.equal(10);
    });

    it('saving the order fails -> all stock is put back and the error is passed on', async () => {
        const { service, flowerModel, orderModel } = makeService();
        orderModel.create = sinon.stub().rejects(new Error('db write failed'));
        let error;
        try {
            await service.placeOrder('c', { ...baseInput, items: [{ flowerId: ROSE, quantity: 2 }, { flowerId: TULIP, quantity: 1 }] });
        } catch (e) {
            error = e;
        }
        expect(error.message).to.equal('db write failed');
        expect(flowerModel.stock[ROSE]).to.equal(10);
        expect(flowerModel.stock[TULIP]).to.equal(5);
    });
});

describe('OrderService.restockOrder', () => {
    it('returns the stock of every item', async () => {
        const { service, flowerModel } = makeService();
        await service.restockOrder({ items: [{ flowerId: ROSE, quantity: 2 }, { flowerId: TULIP, quantity: 1 }] });
        expect(flowerModel.stock[ROSE]).to.equal(12);
        expect(flowerModel.stock[TULIP]).to.equal(6);
    });

    it('works for a legacy single-flower order', async () => {
        const { service, flowerModel } = makeService();
        await service.restockOrder({ items: [], flowerId: ROSE, quantity: 3 });
        expect(flowerModel.stock[ROSE]).to.equal(13);
    });
});

describe('Order model', () => {
    it('API output of a legacy order contains an items array', () => {
        const legacy = new Order({
            customerId: id(), flowerId: ROSE, flowerName: 'Rose', unitPrice: 10, quantity: 2, totalPrice: 20,
            deliveryAddress: 'x', deliveryDate: '2026-12-10',
        });
        const json = legacy.toJSON();
        expect(json.items).to.have.lengthOf(1);
        expect(json.items[0]).to.include({ flowerName: 'Rose', quantity: 2, subtotal: 20 });
    });

    it('a new order keeps its own items', () => {
        const order = new Order({
            customerId: id(),
            items: [{ flowerId: ROSE, flowerName: 'Rose', unitPrice: 10, quantity: 1, subtotal: 10 }],
            totalPrice: 10, deliveryAddress: 'x', deliveryDate: '2026-12-10',
        });
        expect(order.toJSON().items).to.have.lengthOf(1);
        expect(order.validateSync()).to.be.undefined;
    });
});