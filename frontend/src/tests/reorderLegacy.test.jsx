// EPIC OFS-88 Reorder functionality implementation Unit Tests

import React from 'react';
import { render, screen, waitFor, cleanup } from '@testing-library/react';

import userEvent from '@testing-library/user-event';
import '@testing-library/jest-dom';

import { MemoryRouter, Routes, Route, useLocation } from 'react-router-dom';

import ReorderFactory from '../utils/ReorderFactory';
import MyOrders from '../pages/MyOrders';
import OrderForm from '../pages/OrderForm';
import OrderSuccess from '../pages/OrderSuccess';
import { useCart } from '../context/CartContext';
import Checkout from '../pages/Checkout';

import axiosInstance from '../axiosConfig';
import { useAuth } from '../context/AuthContext';

jest.mock('../axiosConfig', () => ({
  __esModule: true,
  default: {
    get: jest.fn(),
    post: jest.fn(),
  },
}));

jest.mock('../context/AuthContext',() => ({ useAuth: jest.fn()}));

jest.mock('../context/CartContext',() => ({
    useCart: jest.fn(),
}));

const mockAddToCart = jest.fn();
const mockClearCart = jest.fn();

const getDeliveryDate = (types) => {
    const deliveryDate = new Date();

    if ( types === 'past') {
        deliveryDate.setDate(deliveryDate.getDate() - 2);
    } else if ( types === 'future') {
        deliveryDate.setDate(deliveryDate.getDate() + 2);
    }
    return deliveryDate.toISOString().split('T')[0];
}

const LocationDisplay = () => {
  const location = useLocation();
  return (
    <div data-testid="location-display">
      {JSON.stringify({
        pathname: location.pathname,
        state: location.state,
      })}
    </div>
  );
};

// render MyOrders component 
const renderPage = () => {
    return render(
        <MemoryRouter initialEntries={['/my-orders']}
        future={{v7_relativeSplatPath: true, v7_startTransition: true,}}>
            <Routes>
                <Route path="/my-orders" element={<MyOrders />} />
                <Route path="/checkout" 
                element={
                    <>
                        <Checkout />
                        <LocationDisplay />
                    </>
                }
                />
                <Route path="/order-success" element={<OrderSuccess />} />
            </Routes>
        </MemoryRouter>
    );
};

const legacySampleOrder = {
    _id: 'OF_1',
    customerId: 'customer_1',
    flower: { _id: 'flower_1' },
    flowerId: 'flower_1',
    flowerName: 'Rose',
    unitPrice: 20,
    quantity: 2,
    totalPrice: 40,
    deliveryAddress: '200 North Quay, Brisbane',
    deliveryDate: '2026-12-03',
    cardMessage: 'Happy Birthday',
    status: 'Delivered'
};
// sample flower with current price and stock values
const legacySampleFlower = {
    _id: 'flower_1',
    name: 'Rose',
    price: 25,
    stock: 5,
    imageUrl: '',
};

const legacyReorderData = {
    ...legacySampleOrder,
    deliveryDate: '',
};

// User Story OFS-89 AddReorder button for all delivered orders
describe('Legacy - MyOrders - User Story OFS-89 Reorder button visibility',() => {

    beforeEach(() => {
        useAuth.mockReturnValue({ user : {token: 'test'}})
        axiosInstance.get.mockResolvedValue({
            data: [legacySampleOrder],
        });
        useCart.mockReturnValue({
            addToCart: mockAddToCart,
        });
    });

    afterEach( () => {
        cleanup();
        jest.clearAllMocks();

    });

    it('should display Reorder button for Delivered orders', async() => {
        renderPage();
        expect(await screen.findByText(/Rose × 2/i)).toBeInTheDocument();
        expect(await screen.findByRole('button',{name: 'Reorder'})).toBeInTheDocument();
    });

    it('should not display Reorder button for Pending orders', async() => {
        axiosInstance.get.mockResolvedValue({
            data: [ {...legacySampleOrder,status: 'Pending'}],
        });
        renderPage();

        //wait for the order to be loaded
        expect(await screen.findByText(/Rose × 2/i)).toBeInTheDocument();
        expect(await screen.queryByRole('button',{name: 'Reorder'})).not.toBeInTheDocument();
    });

    it('should not display Reorder button for Delivering orders', async() => {
        axiosInstance.get.mockResolvedValue({
            data: [ {...legacySampleOrder,status: 'Delivering'}],
        });
        renderPage();

        //wait for the order to be loaded
        expect(await screen.findByText(/Rose × 2/i)).toBeInTheDocument();
        expect(await screen.queryByRole('button',{name: 'Reorder'})).not.toBeInTheDocument();
    });

    it('should not display Reorder button for Cancelled orders', async() => {
        axiosInstance.get.mockResolvedValue({
            data: [ {...legacySampleOrder,status: 'Cancelled'}],
        });
        renderPage();

        //wait for the order is loaded
        expect(await screen.findByText(/Rose × 2/i)).toBeInTheDocument();
        expect(await screen.queryByRole('button',{name: 'Reorder'})).not.toBeInTheDocument();
    });
});

const renderOrderFormPage = (legacyReorderData = null ) => {
    return render(
        <MemoryRouter initialEntries={[
            {
                pathname: '/order/flower_1',
                state: {legacyReorderData},
            },

        ]} future={{v7_relativeSplatPath: true, v7_startTransition: true,}} >
        <Routes>
            <Route path="/order/:flowerId" element={<OrderForm/>}/>
            <Route path="/order-success" element={<OrderSuccess/>}/>
        </Routes>
        </MemoryRouter>
    );
};

const renderAndReorder = async() => {
    const user = userEvent.setup();

    renderPage();
    const reorderButton = await screen.findByRole('button',{name: /reorder/i});

    await user.click(reorderButton);
    return user;
};

// User Story OFS-90 Reorder should auto-populate fields from previous orders
describe('Legacy - OrderForm - User Story OFS-90 Auto populate Previous order fields',() => {
    
    beforeEach(() => {
        axiosInstance.get.mockReset();
        mockAddToCart.mockReset();

        useAuth.mockReturnValue({ user : { id: 'customer_1', token: 'test'}});
       
        //useCart.mockReturnValue({ addToCart: mockAddToCart});
        useCart.mockReturnValue({ 
            items: [
                {
                    ...legacySampleFlower,
                }
            ],
            total: 50,
            addToCart: mockAddToCart,
            clearCart: mockClearCart,
        });
        mockAddToCart.mockReturnValue({ ok:true});

         axiosInstance.get
            .mockResolvedValueOnce({ data: [legacySampleOrder] })
            .mockResolvedValueOnce({data: legacySampleFlower});
    });

    afterEach( () => {
        cleanup();
        axiosInstance.get.mockReset();
        jest.clearAllMocks();

    });

    it('should auto-populate previous order quantity from old order', async() => {
        await renderAndReorder();

        await waitFor( () => {
            expect(mockAddToCart).toHaveBeenCalledWith(legacySampleFlower,2);
        });
        expect(await screen.findByTestId('location-display')).toHaveTextContent('"quantity":2');
    });

    it('should auto-populate previous delivery address from old order', async() => {
        await renderAndReorder();
        await waitFor( () => {
            expect(mockAddToCart).toHaveBeenCalledWith(legacySampleFlower,2);
        });
        expect(screen.getByTestId('location-display')).toHaveTextContent('"deliveryAddress":"200 North Quay, Brisbane"');
    });

     it('should auto-populate previous card message from old order', async() => {
        await renderAndReorder();
        await waitFor( () => {
            expect(mockAddToCart).toHaveBeenCalledWith(legacySampleFlower,2);
        });
        expect(screen.getByTestId('location-display')).toHaveTextContent('"cardMessage":"Happy Birthday"');
    });

     it('should not auto-populate delivery date', async() => {
        await renderAndReorder();
        await waitFor( () => {
            expect(mockAddToCart).toHaveBeenCalledWith(legacySampleFlower,2);
        });
        expect(screen.getByTestId('location-display')).toHaveTextContent('"deliveryDate":""');
    });

});

// User Story OFS-94 NFR - Data Integrity - When Reordering, system should display real time price and quantity
describe('Legacy - MyOrders - User Story OFS-94 NFR Data Integrity - Populate real time price and quantity stock when reordered',() => {
       
    beforeEach(() => {
        axiosInstance.get.mockReset();
        mockAddToCart.mockReset();

        useAuth.mockReturnValue({ user : { id: 'customer_1', token: 'test'}})
       
        useCart.mockReturnValue({ 
            items: [
                {
                    ...legacySampleFlower,
                }
            ],
            total: 50,
            addToCart: mockAddToCart,
            clearCart: mockClearCart,
        });

        mockAddToCart.mockReturnValue({ ok:true});

        axiosInstance.get
            .mockResolvedValueOnce({ data: [legacySampleOrder] })
            .mockResolvedValueOnce({data: legacySampleFlower});
    });

    afterEach( () => {
        cleanup();
        jest.clearAllMocks();

    });

    it('should populate current flower price instead of old order\'s price', async() => {
        await renderAndReorder();

        expect(axiosInstance.get).toHaveBeenNthCalledWith(2,'/api/flowers/flower_1', {
            headers:{Authorization: 'Bearer test'}
        });
        await waitFor (() => {
            expect(mockAddToCart).toHaveBeenCalledWith(expect.objectContaining({price: 25}),2);
        });
    });

    it('should populate current flower stock instead of old order\'s quantity', async() => {
        await renderAndReorder();

        expect(axiosInstance.get).toHaveBeenNthCalledWith(2,'/api/flowers/flower_1', {
            headers:{Authorization: 'Bearer test'}
        });
        expect(mockAddToCart).toHaveBeenCalledWith(expect.objectContaining({stock: 5}),2);
    });

});

// User Story OFS-91 - Submit reorder 
describe('Legacy - CheckOut Form - User Story OFS-91 Submit reorder successfully',() => {
    const user = userEvent.setup();
    const futureDeliveryDate = getDeliveryDate('future');
    beforeEach(() => {
        
        axiosInstance.get.mockReset();
        axiosInstance.post.mockReset();
        mockAddToCart.mockReset();
        mockClearCart.mockReset();

        useAuth.mockReturnValue({ user : { id: 'customer_1', token: 'test'}});
       
        useCart.mockReturnValue({ 
            items: [
                {
                    ...legacySampleFlower,
                }
            ],
            total: 50,
            addToCart: mockAddToCart,
            clearCart: mockClearCart,
        }    
        );
        mockAddToCart.mockReturnValue({ ok:true});

        axiosInstance.get
            .mockResolvedValueOnce({ data: [legacySampleOrder] })
            .mockResolvedValueOnce({data: legacySampleFlower});

        axiosInstance.post.mockResolvedValue({
            data: {
                _id: 'neworder_1',
                flowerName: 'Rose',
                quantity: 2,
                totalPrice: 50,
                deliveryAddress: '200 North Quay, Brisbane',
                deliveryDate: getDeliveryDate('future'),
                cardMessage: 'Happy Birthday',
                status: 'Pending',
            }
        });
       
    });

    afterEach( () => {
        cleanup();
        jest.clearAllMocks();

    });

    it('should be able to edit Delivery Date', async() => {
        await renderPage();

        await user.click(await screen.findByRole('button',{ name: /reorder/i}));
        expect(await screen.findByRole('heading', { name: /checkout/i })).toBeInTheDocument();

        const deliveryDateAdd = document.querySelector('input[type="date"]');
        await user.type(deliveryDateAdd,futureDeliveryDate);

        expect(deliveryDateAdd).toHaveValue(futureDeliveryDate);
    });

    it('should successfully submit a reorder' , async() => {
        const user = userEvent.setup();
        await renderPage();

        await user.click(await screen.findByRole('button',{ name: /reorder/i}));
        expect(await screen.findByRole('heading', { name: /checkout/i })).toBeInTheDocument();

        const deliveryDateAdd = document.querySelector('input[type="date"]');
        await user.type(deliveryDateAdd,futureDeliveryDate);

        await user.click(screen.getByRole('button',{name: /Place order/i}));

        await waitFor(() => {
            expect(axiosInstance.post).toHaveBeenCalledWith('/api/orders',
                expect.objectContaining({
                    deliveryAddress: legacyReorderData.deliveryAddress,
                    deliveryDate: futureDeliveryDate,
                    cardMessage: legacyReorderData.cardMessage
                }),
                {
                    headers: { Authorization: 'Bearer test'}
                }
            );
        });
        expect(await screen.findByText(/Thank you! Your order has been placed/i)).toBeInTheDocument();
    });
});

// User Story OFS-93 - Reorder page should display Reorder instead of Order 
// Skipping this test case as its not valid 
describe.skip('Not Applicable - OrderForm - User Story OFS-93 Reorder page should display reorder instead of order',() => {
    
    beforeEach(() => {
        useAuth.mockReturnValue({ user : {token: 'test'}});
        axiosInstance.get.mockResolvedValue({ data: legacySampleFlower });
    });
    afterEach( () => {
        cleanup();
        jest.clearAllMocks();

    });
   
    it('Skipped - Not Applicable now - should display Place reorder as heading', async() => {
        renderOrderFormPage(legacyReorderData);
        expect(await screen.findByRole('heading',{ name: /Place reorder/i })).toBeInTheDocument();
    });

    it('Skipped - Not Applicable now - should display Place reorder button', async() => {
        renderOrderFormPage(legacyReorderData);
        expect(await screen.findByRole('heading',{ name: /Place reorder/i })).toBeInTheDocument();
    });
});

// User Story OFS-92 - Display error message if quantity is out of stock
describe('Legacy - OrderForm - User Story OFS-92 Display error message if reordered quantity is more than available stock',() => {
    beforeEach(() => {
        axiosInstance.get.mockReset();
        mockAddToCart.mockReset();

        useAuth.mockReturnValue({ user : { id: 'customer_1', token: 'test'}})
       
        useCart.mockReturnValue({ addToCart: mockAddToCart});
        mockAddToCart.mockReturnValue({ ok:true});

        jest.spyOn(window, 'alert').mockImplementation(() => {});
    });

    afterEach( () => {
        cleanup();
        jest.clearAllMocks();
        jest.restoreAllMocks();
    });
   
    it('should display an error message if quantity is out of stock', async() => {
        axiosInstance.get
            .mockResolvedValueOnce({ data: [legacySampleOrder]})
            .mockResolvedValueOnce({
                data: {
                        ...legacySampleFlower,
                        stock: 0
                }
            });

        await renderAndReorder();

        await waitFor(() => {
            expect(window.alert).toHaveBeenCalledWith(
                expect.stringContaining('Rose is out of stock')
            );
        });

        expect(mockAddToCart).not.toHaveBeenCalled();

        expect(screen.getByRole('heading', {
                name: /my orders/i
        })).toBeInTheDocument();

        expect(screen.queryByTestId('location-display')).not.toBeInTheDocument();
    });
    
    it('should display an error message if reordered quantity exceeds the available stock', async() => {
        axiosInstance.get
            .mockResolvedValueOnce({ data: [legacySampleOrder]})
            .mockResolvedValueOnce({
                data: {
                        ...legacySampleFlower,
                        stock: 1
                }
            });
        
        await renderAndReorder();
        //console.log('response',axiosInstance.get.mock.results[1].value);

        await waitFor(() => {
            expect(window.alert).toHaveBeenCalledWith(
                expect.stringContaining('Rose: ordered quantity exceeds availability')
            );
        });

        expect(mockAddToCart).not.toHaveBeenCalled();

        expect(screen.getByRole('heading', {
                name: /my orders/i
        })).toBeInTheDocument();

        expect(screen.queryByTestId('location-display')).not.toBeInTheDocument();
    });
});

// User Story OFS-117 NFR Security - Validation of order ownership before initiating reorder
describe('MyOrders - User Story OFS-117 NFR Security - Validate order ownership before initiating reorder',() => {
    afterEach( () => {
        cleanup();
        jest.clearAllMocks();
    });
    
    it('should not allow a logged-in user to reorder another user\'s order',async() => {
        axiosInstance.get.mockReset();
        mockAddToCart.mockReset();

        //logged in as customer_2
        useAuth.mockReturnValue({ user : {id: 'customer_2',token: 'test'}});

        useCart.mockReturnValue({
            addToCart: mockAddToCart
        });

        //orderSample owner is customer_1
        axiosInstance.get.mockResolvedValue({ data: [legacySampleOrder],});
        const user = userEvent.setup();

        renderPage();
        await user.click(await screen.findByRole('button',{name: 'Reorder'}));
        
        expect(await screen.getByText(/You are not authorised to reorder this order/i)).toBeInTheDocument();
    });
});
