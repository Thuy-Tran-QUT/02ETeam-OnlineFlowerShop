import { itemsOf } from './orderItems'; 

class ReorderFactory {
    static createReorderData (oldOrder) {
        return {
            items: itemsOf(oldOrder).map((item) => ({
                flowerId: item.flowerId?._id || item.flowerId,
                flowerName: item.flowerName,
                quantity: item.quantity,
            })),
            deliveryAddress: oldOrder?.deliveryAddress || '',
            deliveryDate: '',
            cardMessage: oldOrder?.cardMessage || '',
        };
    }
}

export default ReorderFactory;


