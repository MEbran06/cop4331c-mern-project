const express = require('express');
const auth = require('../controllers/authController');

const router = express.Router();

// POST /api/auth/login - Verify credentials
// Logging in is an action rather than a resource, so this is the one
// deliberate, conventional exception to noun-only REST URLs.
router.post('/login', auth.login);

// POST /api/auth/forgot-password
router.post('/forgot-password', auth.forgotPassword);

// POST /api/auth/verify-reset-code
router.post('/verify-reset-code', auth.verifyResetCode);

// POST /api/auth/reset-password
router.post('/reset-password', auth.resetPassword);

// POST /api/auth/verify-email
router.post('/verify-email', auth.verifyEmail);

// POST /api/auth/resend-verification
router.post('/resend-verification', auth.resendVerification);

module.exports = router;
