const os = require('os');

// GET /api/server : return instance hostname to verify ALB routing (OFS-121)
const getServerInfo = (req, res) => {
  res.json({ server: os.hostname() });
};

module.exports = { getServerInfo };