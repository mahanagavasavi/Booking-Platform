const express = require('express');
const { body } = require('express-validator');
const router = express.Router();
const ctrl = require('../controllers/services.controller');
const { authenticate } = require('../middleware/auth');
const validate = require('../middleware/validate');

const serviceRules = [
  body('name').trim().notEmpty().withMessage('Service name is required'),
  body('durationMins').isInt({ min: 5 }).withMessage('Duration must be at least 5 minutes'),
  body('price').isFloat({ min: 0 }).withMessage('Price must be a positive number'),
];

router.use(authenticate);

router.get('/', ctrl.getAll);
router.get('/:id', ctrl.getById);
router.post('/', serviceRules, validate, ctrl.create);
router.put('/:id', ctrl.update);
router.delete('/:id', ctrl.remove);

module.exports = router;
