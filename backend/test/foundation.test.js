process.env.NODE_ENV = 'test';

const chai = require('chai');
const chaiHttp = require('chai-http');
const sinon = require('sinon');

const {
    AppError, ValidationError, UnauthorizedError, ForbiddenError, NotFoundError, ConflictError,
} = require('../errors/AppError');
const { errorHandler } = require('../middleware/errorHandler');
const asyncHandler = require('../utils/asyncHandler');
const Validator = require('../validators/Validator');
const FlowerValidator = require('../validators/FlowerValidator');
const OrderValidator = require('../validators/OrderValidator');
const { RegistrationValidator, LoginValidator } = require('../validators/UserValidator');

const { expect } = chai;
chai.use(chaiHttp);

const mockRes = () => {
    const res = {};
    res.status = sinon.stub().returns(res);
    res.json = sinon.stub().returns(res);
    return res;
};

describe('AppError hierarchy', () => {
    it('subclasses inherit from AppError and Error with the right status codes', () => {
        const cases = [
            [new ValidationError(['a', 'b']), 400],
            [new UnauthorizedError(), 401],
            [new ForbiddenError(), 403],
            [new NotFoundError('Flower'), 404],
            [new ConflictError(), 409],
        ];
        cases.forEach(([err, code]) => {
            expect(err).to.be.instanceOf(AppError);
            expect(err).to.be.instanceOf(Error);
            expect(err.statusCode).to.equal(code);
        });
    });

    it('ValidationError joins messages and keeps the list', () => {
        const err = new ValidationError(['Name is required', 'Invalid category']);
        expect(err.message).to.equal('Name is required. Invalid category');
        expect(err.errors).to.deep.equal(['Name is required', 'Invalid category']);
    });

    it('NotFoundError builds the message from the resource name', () => {
        expect(new NotFoundError('Order').message).to.equal('Order not found');
    });
});

describe('errorHandler middleware', () => {
    it('sends status and message for an AppError', () => {
        const res = mockRes();
        errorHandler(new NotFoundError('Flower'), {}, res, () => {});
        expect(res.status.calledWith(404)).to.be.true;
        expect(res.json.calledWith({ message: 'Flower not found' })).to.be.true;
    });

    it('includes the errors array for a ValidationError', () => {
        const res = mockRes();
        errorHandler(new ValidationError(['Name is required']), {}, res, () => {});
        expect(res.status.calledWith(400)).to.be.true;
        expect(res.json.firstCall.args[0]).to.deep.equal({ message: 'Name is required', errors: ['Name is required'] });
    });

    it('returns 500 for an unexpected error', () => {
        const res = mockRes();
        errorHandler(new Error('db down'), {}, res, () => {});
        expect(res.status.calledWith(500)).to.be.true;
        expect(res.json.calledWith({ message: 'db down' })).to.be.true;
    });
});

describe('asyncHandler', () => {
    it('passes a rejected promise to next()', async () => {
        const err = new Error('boom');
        const next = sinon.spy();
        await asyncHandler(async () => { throw err; })({}, {}, next);
        expect(next.calledOnceWith(err)).to.be.true;
    });

    it('does not call next() when the handler succeeds', async () => {
        const next = sinon.spy();
        await asyncHandler(async () => 'ok')({}, {}, next);
        expect(next.called).to.be.false;
    });
});

describe('Validator base class', () => {
    it('cannot be instantiated directly (abstract)', () => {
        expect(() => new Validator()).to.throw(TypeError);
    });

    it('subclass without rules() throws', () => {
        class Empty extends Validator {}
        expect(() => new Empty().validate({})).to.throw(/must implement rules/);
    });
});

describe('FlowerValidator', () => {
    const v = new FlowerValidator();
    const valid = { name: 'Rose', price: 10, stock: 5, category: 'Bouquet' };

    it('accepts a valid flower', () => {
        expect(v.validate(valid)).to.be.true;
    });

    it('rejects missing name, zero price, negative/decimal stock and bad category', () => {
        expect(v.getErrors({ ...valid, name: '  ' })).to.include('Name is required');
        expect(v.getErrors({ ...valid, price: 0 })).to.include('Price must be greater than 0');
        expect(v.getErrors({ ...valid, stock: -1 })).to.include('Stock must be a whole number of 0 or more');
        expect(v.getErrors({ ...valid, stock: 1.5 })).to.include('Stock must be a whole number of 0 or more');
        expect(v.getErrors({ ...valid, category: 'Tree' })).to.include('Invalid category');
    });

    it('throws ValidationError (400) when invalid', () => {
        expect(() => v.validate({})).to.throw(ValidationError);
    });
});

describe('OrderValidator', () => {
    const v = new OrderValidator({ today: () => '2026-12-04' });
    const valid = {
        flowerId: '507f1f77bcf86cd799439011',
        quantity: 2,
        deliveryAddress: '1 George St, Brisbane',
        deliveryDate: '2026-12-10',
    };

    it('accepts a valid order', () => {
        expect(v.isValid(valid)).to.be.true;
    });

    it('accepts delivery today', () => {
        expect(v.isValid({ ...valid, deliveryDate: '2026-12-04' })).to.be.true;
    });

    it('rejects a past delivery date', () => {
        expect(v.getErrors({ ...valid, deliveryDate: '2026-12-03' })).to.include('Delivery date cannot be in the past');
    });

    it('rejects invalid flower id, quantity, address and long card message', () => {
        expect(v.getErrors({ ...valid, flowerId: 'abc' })).to.include('A valid flower must be selected');
        expect(v.getErrors({ ...valid, quantity: 0 })).to.include('Quantity must be a whole number of at least 1');
        expect(v.getErrors({ ...valid, deliveryAddress: '' })).to.include('Delivery address is required');
        expect(v.getErrors({ ...valid, deliveryAddress: 'x'.repeat(201) }))
            .to.include('Delivery address must be 200 characters or fewer');
        expect(v.getErrors({ ...valid, cardMessage: 'x'.repeat(201) }))
            .to.include('Card message must be 200 characters or fewer');
    });
});

describe('RegistrationValidator / LoginValidator', () => {
    it('validates name, email and password length', () => {
        const v = new RegistrationValidator();
        expect(v.isValid({ name: 'An', email: 'an@example.com', password: 'secret1' })).to.be.true;
        const errors = v.getErrors({ name: '', email: 'not-an-email', password: '123' });
        expect(errors).to.have.lengthOf(3);
    });

    it('requires email and password to log in', () => {
        expect(new LoginValidator().getErrors({ email: 'a@b.com' })).to.deep.equal(['Email and password are required']);
    });
});


describe('API error responses (no database)', () => {
    const app = require('../server');

    it('POST /api/auth/register with invalid data -> 400 with errors list', async () => {
        const res = await chai.request(app).post('/api/auth/register').send({ email: 'bad' });
        expect(res).to.have.status(400);
        expect(res.body.errors).to.be.an('array').with.lengthOf(3);
    });

    it('POST /api/auth/login without password -> 400', async () => {
        const res = await chai.request(app).post('/api/auth/login').send({ email: 'a@b.com' });
        expect(res).to.have.status(400);
        expect(res.body.message).to.equal('Email and password are required');
    });

    it('POST /api/auth/register-admin with wrong code -> 403', async () => {
        const res = await chai.request(app).post('/api/auth/register-admin').send({ adminCode: 'wrong' });
        expect(res).to.have.status(403);
        expect(res.body.message).to.equal('Invalid admin code');
    });

    it('GET /api/flowers/not-an-id -> 404 JSON', async () => {
        const res = await chai.request(app).get('/api/flowers/not-an-id');
        expect(res).to.have.status(404);
        expect(res.body.message).to.equal('Flower not found');
    });

    it('unknown /api route -> 404 JSON', async () => {
        const res = await chai.request(app).get('/api/does-not-exist');
        expect(res).to.have.status(404);
        expect(res.body.message).to.match(/Route not found/);
    });

    it('malformed JSON body -> 400', async () => {
        const res = await chai.request(app)
            .post('/api/auth/login')
            .set('Content-Type', 'application/json')
            .send('{"email": ');
        expect(res).to.have.status(400);
        expect(res.body.message).to.equal('Request body is not valid JSON');
    });
});
