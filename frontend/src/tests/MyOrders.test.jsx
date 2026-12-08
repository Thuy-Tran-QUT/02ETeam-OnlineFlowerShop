// EPIC OFS-88 Reorder functionality implementation Unit Tests

import React from 'react';
import { render, screen, waitFor, cleanup } from '@testing-library/react';

import userEvent from '@testing-library/user-event';
import '@testing-library/jest-dom';

import { MemoryRouter, useLocation } from 'react-router-dom';

import MyOrders from '../pages/MyOrders';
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
