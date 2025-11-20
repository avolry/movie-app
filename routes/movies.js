const express = require('express');
const router = express.Router();
const { body, validationResult } = require('express-validator');
const Movie = require('../models/Movie');
const User = require('../models/User');

// Middleware to check if user is logged in
const requireAuth = (req, res, next) => {
  if (!req.session.userId) {
    return res.redirect('/auth/login');
  }
  next();
};

// Middleware to check if user owns the movie
const checkMovieOwnership = async (req, res, next) => {
  try {
    const movie = await Movie.findById(req.params.id);
    if (!movie) {
      return res.status(404).send('Movie not found');
    }
    if (movie.createdBy.toString() !== req.session.userId) {
      return res.status(403).send('Not authorized to modify this movie');
    }
    next();
  } catch (error) {
    res.status(500).send('Server error');
  }
};

// Home page - list all movies
router.get('/', async (req, res) => {
  try {
    const movies = await Movie.find().populate('createdBy', 'username');
    res.render('index', { 
      movies, 
      user: req.session.userId ? await User.findById(req.session.userId) : null 
    });
  } catch (error) {
    res.status(500).send('Error fetching movies');
  }
});

// Add movie form
router.get('/movies/add', requireAuth, async (req, res) => {
  res.render('add-movie', { 
    errors: null,
    user: req.session.userId ? await User.findById(req.session.userId) : null
  });
});

// Add movie route with validation
router.post('/movies/add', requireAuth, [
  body('name').notEmpty().withMessage('Movie name is required'),
  body('description').notEmpty().withMessage('Description is required'),
  body('year').isInt({ min: 1888, max: new Date().getFullYear() + 5 }).withMessage('Valid year is required'),
  body('rating').isFloat({ min: 0, max: 10 }).withMessage('Rating must be between 0 and 10')
], async (req, res) => {
  const errors = validationResult(req);
  if (!errors.isEmpty()) {
    return res.render('add-movie', { 
      errors: errors.array(),
      user: req.session.userId ? await User.findById(req.session.userId) : null
    });
  }

  try {
    const { name, description, year, genres, rating } = req.body;
    const movie = new Movie({
      name,
      description,
      year,
      genres: genres ? genres.split(',').map(g => g.trim()) : [],
      rating,
      createdBy: req.session.userId
    });
    
    await movie.save();
    res.redirect('/');
  } catch (error) {
    res.status(500).send('Error saving movie');
  }
});

// Movie details
router.get('/movies/:id', async (req, res) => {
  try {
    const movie = await Movie.findById(req.params.id).populate('createdBy', 'username');
    if (!movie) {
      return res.status(404).send('Movie not found');
    }
    res.render('movie-details', { 
      movie,
      user: req.session.userId ? await User.findById(req.session.userId) : null
    });
  } catch (error) {
    res.status(500).send('Error fetching movie');
  }
});

// Edit movie form
router.get('/movies/:id/edit', requireAuth, checkMovieOwnership, async (req, res) => {
  try {
    const movie = await Movie.findById(req.params.id);
    res.render('edit-movie', { 
      movie,
      errors: null,
      user: req.session.userId ? await User.findById(req.session.userId) : null
    });
  } catch (error) {
    res.status(500).send('Error fetching movie');
  }
});

// Update movie route
router.post('/movies/:id/edit', requireAuth, checkMovieOwnership, [
  body('name').notEmpty().withMessage('Movie name is required'),
  body('description').notEmpty().withMessage('Description is required'),
  body('year').isInt({ min: 1888, max: new Date().getFullYear() + 5 }).withMessage('Valid year is required'),
  body('rating').isFloat({ min: 0, max: 10 }).withMessage('Rating must be between 0 and 10')
], async (req, res) => {
  const errors = validationResult(req);
  if (!errors.isEmpty()) {
    const movie = await Movie.findById(req.params.id);
    return res.render('edit-movie', { 
      movie,
      errors: errors.array(),
      user: req.session.userId ? await User.findById(req.session.userId) : null
    });
  }

  try {
    const { name, description, year, genres, rating } = req.body;
    await Movie.findByIdAndUpdate(req.params.id, {
      name,
      description,
      year,
      genres: genres ? genres.split(',').map(g => g.trim()) : [],
      rating
    });
    res.redirect(`/movies/${req.params.id}`);
  } catch (error) {
    res.status(500).send('Error updating movie');
  }
});

// Delete movie route
router.post('/movies/:id/delete', requireAuth, checkMovieOwnership, async (req, res) => {
  try {
    await Movie.findByIdAndDelete(req.params.id);
    res.redirect('/');
  } catch (error) {
    res.status(500).send('Error deleting movie');
  }
});

module.exports = router;