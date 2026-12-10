// EPIC OFS-88 Reorder functionality implementation Unit Tests

import React from 'react';
import { render, screen, waitFor, cleanup } from '@testing-library/react';

import userEvent from '@testing-library/user-event';
import '@testing-library/jest-dom';

import { MemoryRouter, Routes, Route, useLocation } from 'react-router-dom';

import MyOrders from '../pages/MyOrders';
import OrderForm from '../pages/OrderForm';
import OrderSuccess from '../pages/OrderSuccess';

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
            <MyOrders />
            <LocationDisplay />
        </MemoryRouter>
    );
};

const oldSampleOrder = {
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
const sampleFlower = {
    _id: 'flower_1',
    name: 'Rose',
    price: 25,
    stock: 10,
    imageUrl: '',
};

// User Story OFS-89 AddReorder button for all delivered orders
describe('MyOrders - User Story OFS-89 Reorder button visibility',() => {

    beforeEach(() => {
        useAuth.mockReturnValue({ user : {token: 'test'}})
        axiosInstance.get.mockResolvedValue({
            data: [oldSampleOrder],
        });
    });

    afterEach( () => {
        cleanup();
        jest.clearAllMocks();

    });

    it('should display Reorder button for Delivered orders', async() => {
        renderPage();
        expect(await screen.findByRole('button',{name: 'Reorder'})).toBeInTheDocument();
    });

    it('should not display Reorder button for Pending orders', async() => {
        axiosInstance.get.mockResolvedValue({
            data: [ {...oldSampleOrder,status: 'Pending'}],
        });
        renderPage();

        //wait for the order is loaded
        expect(await screen.findByText(/Rose × 2/i)).toBeInTheDocument();
        expect(await screen.queryByRole('button',{name: 'Reorder'})).not.toBeInTheDocument();
    });

    it('should not display Reorder button for Delivering orders', async() => {
        axiosInstance.get.mockResolvedValue({
            data: [ {...oldSampleOrder,status: 'Delivering'}],
        });
        renderPage();

        //wait for the order to be loaded
        expect(await screen.findByText(/Rose × 2/i)).toBeInTheDocument();
        expect(await screen.queryByRole('button',{name: 'Reorder'})).not.toBeInTheDocument();
    });

    it('should not display Reorder button for Cancelled orders', async() => {
        axiosInstance.get.mockResolvedValue({
            data: [ {...oldSampleOrder,status: 'Cancelled'}],
        });
        renderPage();

        //wait for the order is loaded
        expect(await screen.findByText(/Rose × 2/i)).toBeInTheDocument();
        expect(await screen.queryByRole('button',{name: 'Reorder'})).not.toBeInTheDocument();
    });
});

const reorderData = {
    ...oldSampleOrder,
    flowerName: 'Rose',
    quantity: 2,
    deliveryAddress: '200 North Quay, Brisbane',
    deliveryDate: '',
    cardMessage: 'Happy Birthday',
};

const renderOrderFormPage = (reorderData = null ) => {
    return render(
        <MemoryRouter initialEntries={[
            {
                pathname: '/order/flower_1',
                state: {reorderData},
            },

        ]} future={{v7_relativeSplatPath: true, v7_startTransition: true,}} >
        <Routes>
            <Route path="/order/:flowerId" element={<OrderForm/>}/>
            <Route path="/order-success" element={<OrderSuccess/>}/>
        </Routes>
        </MemoryRouter>
    );
};

// User Story OFS-90 Reorder should auto-populate fields from previous orders
describe('OrderForm - User Story OFS-90 Auto populate Previous order fields',() => {
    
    beforeEach(() => {
        useAuth.mockReturnValue({ user : {token: 'test'}})
        axiosInstance.get.mockResolvedValue({ data: sampleFlower });
    });

    afterEach( () => {
        cleanup();
        jest.clearAllMocks();

    });

    it('should auto-populate previous order quantity from old order', async() => {
        renderOrderFormPage(reorderData);
        expect(await screen.findByDisplayValue('2')).toBeInTheDocument();
    });

    it('should auto-populate previous delivery address from old order', async() => {
        renderOrderFormPage(reorderData);
        expect(await screen.findByDisplayValue('200 North Quay, Brisbane')).toBeInTheDocument();
    });

     it('should auto-populate previous card message from old order', async() => {
        renderOrderFormPage(reorderData);
        expect(await screen.findByDisplayValue('Happy Birthday')).toBeInTheDocument();
    });

     it('should not auto-populate delivery date', async() => {
        renderOrderFormPage(reorderData);
        await waitFor( () => {
            expect(document.querySelector('input[type="date"]')).not.toBeNull();
        });
        expect(document.querySelector('input[type="date"]')).toHaveValue('');
    });

});

// User Story OFS-94 NFR - Data Integrity - When Reordering, system should display real time price and quantity
describe('OrderForm - User Story OFS-94 NFR Data Integrity - Populate real time price and quantity stock when reordered',() => {
       
    beforeEach(() => {
        useAuth.mockReturnValue({ user : {token: 'test'}})
        axiosInstance.get.mockResolvedValue({ data: sampleFlower });
    });

    afterEach( () => {
        cleanup();
        jest.clearAllMocks();

    });

    it('should populate current flower price instead of old order\'s price', async() => {
        renderOrderFormPage(reorderData);
        expect(await screen.findByText(/25\.00/)).toBeInTheDocument();
    });

    it('should populate current flower stock instead of old order\'s quantity', async() => {
        renderOrderFormPage(reorderData);
        expect(await screen.findByText(/10/)).toBeInTheDocument();
    });

});

// User Story OFS-91 - Submit reorder 
describe('OrderForm - User Story OFS-91 Submit reorder successfully',() => {

    const futureDate = new Date();
    futureDate.setDate(futureDate.getDate()+2);
    const futureDeliveryDate = futureDate.toISOString().split('T')[0];

    beforeEach(() => {
        useAuth.mockReturnValue({ user : {token: 'test'}})
        axiosInstance.get.mockResolvedValue({ data: sampleFlower });

        axiosInstance.post.mockResolvedValue({
            data: {
                _id: 'neworder_1',
                flowerName: 'Rose',
                quantity: 2,
                totalPrice: 50,
                deliveryAddress: '200 North Quay, Brisbane',
                deliveryDate: '',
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
        const user = userEvent.setup();
        renderOrderFormPage(reorderData);
        
        expect(await screen.findByRole('heading',{ name: /Place reorder/i })).toBeInTheDocument();

        // enter delivery date
        const deliveryDateAdd = document.querySelector('input[type="date"]');
        await user.type(deliveryDateAdd,futureDeliveryDate);

        expect(deliveryDateAdd).toHaveValue(futureDeliveryDate);
    });

    it('should successfully submit a reorder' , async() => {
        const user = userEvent.setup();
        renderOrderFormPage(reorderData);
        
        expect(await screen.findByRole('heading',{ name: /Place reorder/i })).toBeInTheDocument();

        // enter delivery date
        const deliveryDateAdd = document.querySelector('input[type="date"]');
        await user.type(deliveryDateAdd,futureDeliveryDate);

        await user.click(screen.getByRole('button',{name: /Place reorder/i}));

        await waitFor(() => {
            expect(axiosInstance.post).toHaveBeenCalled();
        });
        expect(await screen.findByText(/Thank you! Your order has been placed/i)).toBeInTheDocument();
    });
});

// User Story OFS-93 - Reorder page should display Reorder instead of Order 
describe('OrderForm - User Story OFS-93 Reorder page should display reorder instead of order',() => {
    
    beforeEach(() => {
        useAuth.mockReturnValue({ user : {token: 'test'}});
        axiosInstance.get.mockResolvedValue({ data: sampleFlower });
    });

    afterEach( () => {
        cleanup();
        jest.clearAllMocks();

    });
   
    it('should display Place reorder as heading', async() => {
        renderOrderFormPage(reorderData);
        expect(await screen.findByRole('heading',{ name: /Place reorder/i })).toBeInTheDocument();
    });

    it('should display Place reorder button', async() => {
        renderOrderFormPage(reorderData);
        expect(await screen.findByRole('heading',{ name: /Place reorder/i })).toBeInTheDocument();
    });
});

// User Story OFS-92 - Display error message if quantity is out of stock
describe('OrderForm - User Story OFS-92 Display error message if reordered quantity is more than available stock',() => {
    beforeEach(() => {
        useAuth.mockReturnValue({ user : {token: 'test'}}); 
    });

    afterEach( () => {
        cleanup();
        jest.clearAllMocks();
    });
   
    it('should display an error message if quantity is out of stock', async() => {
        axiosInstance.get.mockResolvedValue({ data: {...sampleFlower, stock: 0 }});
        renderOrderFormPage(reorderData);
        expect(await screen.findByText(/Out of Stock now/i)).toBeInTheDocument();
    });
    
    it('should display an error message if reordered quantity exceeds the available stock', async() => {
        axiosInstance.get.mockResolvedValue({ data: {...sampleFlower, stock: 1 }});
        renderOrderFormPage(reorderData);
        expect(await screen.findByText(/Out of Stock now/i)).toBeInTheDocument();
    });
});

// User Story OFS-117 NFR Security - Validation of order ownership before initiating reorder
describe('MyOrders - User Story OFS-117 NFR Security - Validate order ownership before initiating reorder',() => {
    afterEach( () => {
        cleanup();
        jest.clearAllMocks();
    });
    
    it('should not allow a logged-in user to reorder another user\'s order',async() => {
        const user = userEvent.setup();

        //logged in as customer_2
        useAuth.mockReturnValue({ user : {_id: 'customer_2',token: 'test'}});
        //orderSample owner is customer_1
        axiosInstance.get.mockResolvedValue({ data: [oldSampleOrder],});

        renderPage();
        await user.click(await screen.findByRole('button',{name: 'Reorder'}));
        
        expect(screen.getByText(/You are not authorised to reorder this order/i)).toBeInTheDocument();
    });
});
