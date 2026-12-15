// jest-dom adds custom jest matchers for asserting on DOM nodes.
// allows you to do things like:
// expect(element).toHaveTextContent(/react/i)
// learn more: https://github.com/testing-library/jest-dom
import '@testing-library/jest-dom';

const originalConsoleWarning = console.error;

beforeAll( () => {
    jest.spyOn(console,'error').mockImplementation((...args) => {
    const message = args[0];

    if( typeof message === 'string') {
        if(message.includes('Each child in a list should havea unique "key" prop'))
        { return; }
    

        if(message.includes('not wrapped in act')) { return; }
    }
    originalConsoleError(...args);
    });
});
