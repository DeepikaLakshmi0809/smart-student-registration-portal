import { Router } from 'express';
import { body } from 'express-validator';
import { validationFailure } from '../middleware/validate.js';
import { authenticate } from '../middleware/auth.js';
import {
  adminLogin, forgotPassword, me, register, resetPassword,
  studentLogin, verifyEmail
} from '../controllers/authController.js';

const router = Router();
const emailRule = body('email').isEmail().withMessage('Enter a valid email address.').normalizeEmail();
const passwordRule = body('password').isLength({ min: 8 }).withMessage('Password must be at least 8 characters long.');
const roleValidators = (handler) => [emailRule, body('password').notEmpty().withMessage('Password is required.'), validationFailure, handler];

router.post('/register', [
  body('name').trim().notEmpty().withMessage('Name is required.').isLength({ max: 100 }),
  emailRule,
  passwordRule,
  body('phone').trim().matches(/^[+()\d\s-]{7,20}$/).withMessage('Enter a valid phone number.'),
  body('dateOfBirth').isISO8601().withMessage('Enter a valid date of birth.').custom((value) => new Date(value) < new Date()).withMessage('Date of birth must be in the past.'),
  body('gender').isIn(['Female', 'Male', 'Non-binary', 'Prefer not to say']).withMessage('Choose a valid gender option.'),
  body('department').trim().notEmpty().withMessage('Department is required.'),
  body('course').trim().notEmpty().withMessage('Course is required.'),
  body('academicYear').trim().notEmpty().withMessage('Academic year is required.'),
  body('semester').isInt({ min: 1, max: 12 }).withMessage('Semester must be between 1 and 12.'),
  body('address').trim().notEmpty().isLength({ max: 500 }).withMessage('Address is required and must be under 500 characters.'),
  validationFailure, register
]);
router.post('/login', roleValidators(studentLogin));
router.post('/admin/login', roleValidators(adminLogin));
router.post('/verify-email', body('token').notEmpty(), validationFailure, verifyEmail);
router.post('/forgot-password', emailRule, validationFailure, forgotPassword);
router.post('/reset-password', [
  body('token').notEmpty().withMessage('Reset token is required.'),
  passwordRule, validationFailure, resetPassword
]);
router.get('/me', authenticate, me);
export default router;
