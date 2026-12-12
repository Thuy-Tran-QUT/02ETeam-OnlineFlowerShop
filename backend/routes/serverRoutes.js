// OFS-121: route for GET /api/server
//
// No login is needed: the answer only contains the server name,
// and the load balancer can also use this address to check that a server is healthy.

const express = require('express');
const { getServerInfo } = require('../controllers/serverController');

const router = express.Router();

router.get('/', getServerInfo);

module.exports = router;
