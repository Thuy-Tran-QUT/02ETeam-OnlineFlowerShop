import React from 'react';
import { render, screen, waitFor, cleanup } from '@testing-library/react';

import userEvent from '@testing-library/user-event';
import '@testing-library/jest-dom';

import { MemoryRouter, Routes, Route, useLocation } from 'react-router-dom';

import ReorderFactory from '../utils/ReorderFactory';
import MyOrders from '../pages/MyOrders';
import OrderForm from '../pages/OrderForm';
import OrderSuccess from '../pages/OrderSuccess';
import { CartProvider } from '../context/CartContext';
import Checkout from '../pages/Checkout';

import axiosInstance from '../axiosConfig';
import { useAuth } from '../context/AuthContext';

//import {getDeliveryDate, LocationDisplay, renderPage, renderAndReorder,} from './reorderLegacy.test';

jest.mock('../axiosConfig', () => ({
  __esModule: true,
  default: {
    get: jest.fn(),
    post: jest.fn(),
  },
}));

jest.mock('../context/AuthContext',() => ({ useAuth: jest.fn()}));

const mockAddToCart = jest.fn();
const mockClearCart = jest.fn();

const multiSampleOrder = {
    _id: 'OF_300',
    customerId: 'customer_3',
    items: [
        {
            flowerId: 'flower_31',
            flowerName: 'Rose',
            quantity: 2,
            unitPrice: 20,
            subtotal: 40,
        },
        {
            flowerId: 'flower_32',
            flowerName: 'Lily',
            quantity: 3,
            unitPrice: 30,
            subtotal: 90,
        },
    ],
    totalPrice: 130,
    deliveryAddress: '200 North Quay, Brisbane',
    deliveryDate: '2026-12-03',
    cardMessage: 'Happy Birthday',
    status: 'Delivered'
}

const rose = {
    _id : 'flower_31',
    name : 'Rose',
    price: 25,
    stock: 5,
    imageUrl: '',
};

const lily = {
    _id: 'flower_32',
    name: 'Lily',
    price: 30,
    stock: 6,
    imageUrl: '',
};

beforeEach( () => {
    localStorage.clear();

    useAuth.mockReturnValue({ user : { id: 'customer_3', token: 'test'}});

    axiosInstance.get.mockReset();
    axiosInstance.post.mockReset();

    axiosInstance.get.mockImplementation((url) => {
        if ( url === '/api/orders/my') {
            return Promise.resolve({
                data: [multiSampleOrder],
            });
        }
        if( url === '/api/flowers/flower_31') {
            return Promise.resolve({
                data: rose,
            });
        }
        if( url === '/api/flowers/flower_32') {
            return Promise.resolve({
                data: lily,
            });
        }
        return Promise.reject(
            new Error('Unexpected API request')
        );
    });
    jest.spyOn(window,'alert').mockImplementation(() => {});
});

afterEach(() => {
    cleanup();
    jest.restoreAllMocks();
});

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
        <CartProvider>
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
        </CartProvider>
    );
};

const renderOrderFormPage = (legacyReorderData = null ) => {
    return render(
        <MemoryRouter initialEntries={[
            {
                pathname: '/order/flower_31',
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

describe('Multiple Orders - OFS-134 and OFS-135 Update reorder to support multiple item orders',() => {

    it('Should auto populate previous multiple item orders', async() => {
        await renderAndReorder();

        //both API requests

        expect(axiosInstance.get).toHaveBeenCalledWith(
            '/api/flowers/flower_31',
            expect.objectContaining({
                headers:{
                    Authorization: 'Bearer test',
                }
            })
        );

        expect(axiosInstance.get).toHaveBeenCalledWith(
            '/api/flowers/flower_32',
            expect.objectContaining({
                headers: {
                    Authorization: 'Bearer test',
                }
            })
        );

        expect(await screen.findByText(/Rose × 2/i)).toBeInTheDocument();
        expect(await screen.findByText(/Lily × 3/i)).toBeInTheDocument();

        expect(screen.getByText('$140.00')).toBeInTheDocument();

        //verify route state
        const locationDisplay = await screen.findByTestId('location-display');

        const location = JSON.parse(locationDisplay.textContent);

        expect(location.pathname).toBe('/checkout');
        expect(location.state.reorderData).toEqual({
            items: [
                {
                    flowerId: 'flower_31',
                    flowerName: 'Rose',
                    quantity: 2,
                },
                {
                    flowerId: 'flower_32',
                    flowerName: 'Lily',
                    quantity: 3,
                },
            ],
            deliveryAddress: '200 North Quay, Brisbane',
            deliveryDate: '',
            cardMessage: 'Happy Birthday',
        });
    });

    it('should display error when one of the flowers reordered quantity exceeds available stock', async () => {
        axiosInstance.get.mockImplementation((url) => {
            if (url === '/api/orders/my') {
                return Promise.resolve({ data: [multiSampleOrder],
                });
            }
            if (url === '/api/flowers/flower_31') {
                return Promise.resolve({
                    data: {...rose, stock: 1,},
                });
            }
            if (url === '/api/flowers/flower_32') {
                return Promise.resolve({
                    data: lily,
                });
            }
            return Promise.reject(
                new Error('Unexpected API request')
            );
        });

        await renderAndReorder();
        // Rose quantity is 2, but available stock is 1
        await waitFor(() => {
            expect(window.alert).toHaveBeenCalledWith(
                expect.stringContaining( 'Rose: ordered quantity exceeds availability')
            );
        });
        // Lily should still be added
        expect( await screen.findByText(/Lily × 3/i)).toBeInTheDocument();
        // Rose should not be added
        expect(screen.queryByText(/Rose × 2/i)).not.toBeInTheDocument();

        const locationDisplay = await screen.findByTestId( 'location-display');
        const location = JSON.parse( locationDisplay.textContent);

        expect(location.state.reorderData.items).toEqual([
            {
                flowerId: 'flower_32',
                flowerName: 'Lily',
                quantity: 3,
            },
        ]);
    });

    it('should display error when one of the ordered flowers is out of stock',async() => {
        axiosInstance.get.mockImplementation((url) => {
            if (url === '/api/orders/my') {
                return Promise.resolve({ data: [multiSampleOrder],
                });
            }
            if (url === '/api/flowers/flower_31') {
                return Promise.resolve({
                    data: {...rose, stock: 0,},
                });
            }
            if (url === '/api/flowers/flower_32') {
                return Promise.resolve({
                    data: lily,
                });
            }
            return Promise.reject(
                new Error('Unexpected API request')
            );
        });

        await renderAndReorder();
       
        await waitFor(() => {
            expect(window.alert).toHaveBeenCalledWith(
                expect.stringContaining( 'Rose is out of stock')
            );
        });

        expect(await screen.findByText(/Lily × 3/i)).toBeInTheDocument();
        expect(screen.queryByText(/Rose × 2/i)).not.toBeInTheDocument();
    });
});
