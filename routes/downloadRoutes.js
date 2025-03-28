const express = require('express');
const router = express.Router();
const { getDownloadUrl } = require('../controllers/downloadController');

router.post('/', getDownloadUrl);

module.exports = router;