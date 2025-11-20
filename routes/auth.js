const express = require('express');
const router = express.Router();
const { body, validationResult } = require('express-validator');
const User = require('../models/User');

// Middleware to check if user is already logged in
const redirectIfLoggedIn = (req, res, next) => {
  if (req.session.userId) {
    return res.redirect('/');
  }
  next();
};

// Registration form
router.get('/register', redirectIfLoggedIn, (req, res) => {
  res.render('register', { 
    errors: null,
    user: null
  });
});

// Registration route with validation
router.post('/register', redirectIfLoggedIn, [
  body('username')
    .isLength({ min: 3 }).withMessage('Username must be at least 3 characters long')
    .trim(),
  body('email')
    .isEmail().withMessage('Must be a valid email')
    .normalizeEmail(),
  body('password')
    .isLength({ min: 6 }).withMessage('Password must be at least 6 characters long')
], async (req, res) => {
  const errors = validationResult(req);
  if (!errors.isEmpty()) {
    return res.render('register', { 
      errors: errors.array(),
      user: null
    });
  }

  try {
    const { username, email, password } = req.body;
    
    // Check if user already exists
    const existingUser = await User.findOne({ 
      $or: [{ email }, { username }] 
    });
    
    if (existingUser) {
      return res.render('register', { 
        errors: [{ msg: 'User with this email or username already exists' }],
        user: null
      });
    }

    // Create new user
    const user = new User({ username, email, password });
    await user.save();
    
    // Auto-login after registration
    req.session.userId = user._id;
    res.redirect('/');
  } catch (error) {
    res.status(500).render('register', { 
      errors: [{ msg: 'Server error during registration' }],
      user: null
    });
  }
});

// Login form
router.get('/login', redirectIfLoggedIn, (req, res) => {
  res.render('login', { 
    errors: null,
    user: null
  });
});

// Login route with validation
router.post('/login', redirectIfLoggedIn, [
  body('email').isEmail().withMessage('Must be a valid email'),
  body('password').notEmpty().withMessage('Password is required')
], async (req, res) => {
  const errors = validationResult(req);
  if (!errors.isEmpty()) {
    return res.render('login', { 
      errors: errors.array(),
      user: null
    });
  }

  try {
    const { email, password } = req.body;
    
    // Find user by email
    const user = await User.findOne({ email });
    if (!user) {
      return res.render('login', { 
        errors: [{ msg: 'Invalid email or password' }],
        user: null
      });
    }

    // Check password
    const isMatch = await user.correctPassword(password, user.password);
    if (!isMatch) {
      return res.render('login', { 
        errors: [{ msg: 'Invalid email or password' }],
        user: null
      });
    }

    // Set session
    req.session.userId = user._id;
    res.redirect('/');
  } catch (error) {
    res.status(500).render('login', { 
      errors: [{ msg: 'Server error during login' }],
      user: null
    });
  }
});

// Logout route
router.post('/logout', (req, res) => {
  req.session.destroy((err) => {
    if (err) {
      return res.status(500).send('Error logging out');
    }
    res.redirect('/');
  });
});

module.exports = router;