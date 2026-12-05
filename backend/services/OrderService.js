const Order = require('../models/Order');
const Flower = require('../models/Flower');
const OrderValidator = require('../validators/OrderValidator');
const { AppError, NotFoundError } = require('../errors/AppError');

const roundMoney = (value) => Math.round(value * 100) / 100;

// Facade: one simple interface (placeOrder, restockOrder) that hides
// validation, stock reservation, rollback and price calculation.
// Models are passed in through the constructor so unit tests can use fakes.
class OrderService {
    #Order;
    #Flower;
    #validator;

    constructor({ orderModel = Order, flowerModel = Flower, validator = new OrderValidator() } = {}) {
        this.#Order = orderModel;
        this.#Flower = flowerModel;
        this.#validator = validator;
    }

    // All-or-nothing: either every item is reserved and the order is saved,
    // or no stock is changed at all.
    async placeOrder(customerId, input = {}) {
        this.#validator.validate(input);

        const requested = OrderValidator.toItems(input).map((item) => ({
            flowerId: item.flowerId,
            quantity: Number(item.quantity),
        }));

        const reserved = [];
        try {
            for (const item of requested) {
                const flower = await this.#reserveStock(item.flowerId, item.quantity);
                reserved.push({ flower, quantity: item.quantity });
            }

            const items = reserved.map(({ flower, quantity }) => ({
                flowerId: flower._id,
                flowerName: flower.name,
                unitPrice: flower.price,
                quantity,
                subtotal: roundMoney(flower.price * quantity),
            }));

            return await this.#Order.create({
                customerId,
                items,
                totalPrice: roundMoney(items.reduce((sum, item) => sum + item.subtotal, 0)),
                deliveryAddress: String(input.deliveryAddress).trim(),
                deliveryDate: input.deliveryDate,
                cardMessage: input.cardMessage ? String(input.cardMessage).trim() : '',
            });
        } catch (error) {
            // Give back everything reserved so far, then report the original error
            await this.#releaseStock(reserved.map(({ flower, quantity }) => ({ flowerId: flower._id, quantity })));
            throw error;
        }
    }

    // Returns the stock of every item of a cancelled order (new or legacy order)
    async restockOrder(order) {
        await this.#releaseStock(OrderService.itemsOf(order));
    }

    // Works for Mongoose documents and plain objects, multi-item and legacy single-flower orders
    static itemsOf(order) {
        if (order.items && order.items.length) return order.items;
        if (order.flowerId) return [{ flowerId: order.flowerId, quantity: order.quantity }];
        return [];
    }

    // Decrease stock only if enough is available, in a single atomic update,
    // so two customers cannot buy the last item at the same time
    async #reserveStock(flowerId, quantity) {
        const flower = await this.#Flower.findOneAndUpdate(
            { _id: flowerId, stock: { $gte: quantity } },
            { $inc: { stock: -quantity } },
            { new: true }
        );
        if (flower) return flower;

        const existing = await this.#Flower.findById(flowerId);
        if (!existing) throw new NotFoundError('Flower');
        throw new AppError(
            existing.stock === 0
                ? `${existing.name} is out of stock`
                : `Only ${existing.stock} left in stock for ${existing.name}`,
            400
        );
    }

    // No effect for a flower that has since been deleted
    async #releaseStock(items) {
        await Promise.all(items.map(({ flowerId, quantity }) =>
            this.#Flower.updateOne({ _id: flowerId }, { $inc: { stock: quantity } })));
    }
}

module.exports = OrderService;