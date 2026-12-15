const express = require('express');
const crypto = require('crypto');
const bcrypt = require('bcrypt');
const jwt = require('jsonwebtoken');
const Joi = require('joi');
const User = require('../models/User');
const validate = require('../middleware/validate');
const { verifyToken, verifyCsrf, requireRole } = require('../middleware/auth');
const { AppError } = require('../middleware/errorHandler');

const router = express.Router();

const registerSchema = Joi.object({
  name: Joi.string().min(2).max(80).required(),
  email: Joi.string().email().required(),
  password: Joi.string().min(8).max(72).required(),
  role: Joi.string().valid('admin', 'member').default('member'),
});

const loginSchema = Joi.object({
  email: Joi.string().email().required(),
  password: Joi.string().required(),
});

const updateProfileSchema = Joi.object({
  name: Joi.string().min(2).max(80),
  currentPassword: Joi.string(),
  newPassword: Joi.string().min(8).max(72),
});

const issueAuthCookies = (res, user) => {
  const accessToken = jwt.sign(
    { sub: user._id.toString(), role: user.role },
    process.env.JWT_SECRET,
    { expiresIn: process.env.JWT_EXPIRES_IN || '15m' }
  );
  const csrfToken = crypto.randomBytes(24).toString('hex');
  const isProd = process.env.NODE_ENV === 'production';

  res.cookie('accessToken', accessToken, {
    httpOnly: true,
    secure: isProd,
    sameSite: 'lax',
    maxAge: 15 * 60 * 1000,
  });

  res.cookie('XSRF-TOKEN', csrfToken, {
    httpOnly: false,
    secure: isProd,
    sameSite: 'lax',
    maxAge: 15 * 60 * 1000,
  });

  return csrfToken;
};

// POST /api/v1/auth/register
router.post('/register', validate(registerSchema), async (req, res, next) => {
  try {
    const { name, email, password, role } = req.body;
    const existing = await User.findOne({ email });
    if (existing) {
      return next(new AppError('An account with this email already exists.', 409));
    }

    const passwordHash = await bcrypt.hash(password, 10);
    const user = await User.create({ name, email, passwordHash, role });
    const csrfToken = issueAuthCookies(res, user);

    return res.status(201).json({
      status: 'success',
      user,
      csrfToken,
    });
  } catch (err) {
    return next(err);
  }
});

// POST /api/v1/auth/login
router.post('/login', validate(loginSchema), async (req, res, next) => {
  try {
    const { email, password } = req.body;
    const user = await User.findOne({ email }).select('+passwordHash');

    if (!user) {
      return next(new AppError('Invalid email or password.', 401));
    }

    const isMatch = await bcrypt.compare(password, user.passwordHash);
    if (!isMatch) {
      return next(new AppError('Invalid email or password.', 401));
    }

    const csrfToken = issueAuthCookies(res, user);

    return res.status(200).json({
      status: 'success',
      user,
      csrfToken,
    });
  } catch (err) {
    return next(err);
  }
});

// POST /api/v1/auth/logout
router.post('/logout', (req, res) => {
  const isProd = process.env.NODE_ENV === 'production';
  const nextCsrf = crypto.randomBytes(24).toString('hex');

  res.clearCookie('accessToken', {
    httpOnly: true,
    secure: isProd,
    sameSite: 'lax',
  });

  res.cookie('XSRF-TOKEN', nextCsrf, {
    httpOnly: false,
    secure: isProd,
    sameSite: 'lax',
    maxAge: 15 * 60 * 1000,
  });

  return res.status(200).json({
    status: 'success',
    message: 'Logged out successfully',
    csrfToken: nextCsrf,
  });
});

// GET /api/v1/auth/me
router.get('/me', verifyToken, (req, res) => {
  return res.status(200).json({
    status: 'success',
    user: req.user,
  });
});

// PATCH /api/v1/auth/me (Profile & password update)
router.patch('/me', verifyToken, verifyCsrf, validate(updateProfileSchema), async (req, res, next) => {
  try {
    const { name, currentPassword, newPassword } = req.body;
    const user = await User.findById(req.user._id).select('+passwordHash');

    if (name) {
      user.name = name;
    }

    if (newPassword) {
      if (!currentPassword) {
        return next(new AppError('Current password is required to set a new password.', 400));
      }
      const valid = await bcrypt.compare(currentPassword, user.passwordHash);
      if (!valid) {
        return next(new AppError('Current password is incorrect.', 401));
      }
      user.passwordHash = await bcrypt.hash(newPassword, 10);
    }

    await user.save();
    return res.status(200).json({ status: 'success', user });
  } catch (err) {
    return next(err);
  }
});

// GET /api/v1/auth/users (List users for task assignment dropdown)
router.get('/users', verifyToken, async (req, res, next) => {
  try {
    const users = await User.find().select('name email role').sort({ name: 1 });
    return res.status(200).json({ status: 'success', users });
  } catch (err) {
    return next(err);
  }
});

// GET /api/v1/auth/admin-check (Role guard verification endpoint)
router.get('/admin-check', verifyToken, requireRole('admin'), (req, res) => {
  return res.status(200).json({ status: 'success', message: 'Admin access verified' });
});

module.exports = router;
