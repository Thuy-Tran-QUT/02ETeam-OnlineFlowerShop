// OFS-121: unit tests for GET /api/server

const { expect } = require('chai');
const sinon = require('sinon');
const os = require('os');
const chai = require('chai');
const chaiHttp = require('chai-http');
const express = require('express');

const { getServerInfo } = require('../controllers/serverController');
const serverRoutes = require('../routes/serverRoutes');

chai.use(chaiHttp);

//fake Express "res" object. It records what the controller sends back.
function makeFakeResponse() {
    const res = {};
    res.json = sinon.stub().returns(res);
    return res;
}

describe('OFS-121 Server info endpoint', function () {
    // undo all fakes after each test
    afterEach(function () {
        sinon.restore();
    });

    it('returns the name of the server that answered', function () {
        // Pretend this computer is called "server-one"
        sinon.stub(os, 'hostname').returns('server-one');
        const res = makeFakeResponse();

        getServerInfo({}, res);

        expect(res.json.calledOnce).to.equal(true);
        expect(res.json.firstCall.args[0]).to.deep.equal({ server: 'server-one' });
    });

    it('returns a different name on a different server', function () {
        // pretend this computer is called "server-two"
        sinon.stub(os, 'hostname').returns('server-two');
        const res = makeFakeResponse();

        getServerInfo({}, res);

        expect(res.json.firstCall.args[0].server).to.equal('server-two');
    });

    it('GET /api/server works without logging in (status 200)', async function () {
        // one small test app with only this route, so we do not start the whole server
        const app = express();
        app.use('/api/server', serverRoutes);

        const response = await chai.request(app).get('/api/server');

        expect(response.status).to.equal(200);
        expect(response.body).to.have.property('server');
    });
});
