import { Router } from 'express';
import multer from 'multer';
import path from 'node:path';
import { mkdirSync } from 'node:fs';
import crypto from 'node:crypto';
import { fileURLToPath } from 'node:url';
import { body } from 'express-validator';
import { authenticate, requireRole } from '../middleware/auth.js';
import { validationFailure } from '../middleware/validate.js';
import {
  changeStudentPassword, getAcademicRecords, getNotifications, getProfile, getProfilePicture,
  readNotification, updateProfile, uploadProfilePicture
} from '../controllers/studentController.js';

const router = Router();
const uploadDirectory = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../uploads');
mkdirSync(uploadDirectory, { recursive: true });
const storage = multer.diskStorage({
  destination: uploadDirectory,
  filename: (req, file, callback) => {
    const extension = { 'image/jpeg': '.jpg', 'image/png': '.png', 'image/webp': '.webp' }[file.mimetype];
    callback(null, `${crypto.randomUUID()}${extension}`);
  }
});
const upload = multer({
  storage,
  limits: { fileSize: 3 * 1024 * 1024 },
  fileFilter: (req, file, callback) => {
    if (!['image/jpeg', 'image/png', 'image/webp'].includes(file.mimetype)) {
      const error = new Error('Profile picture must be JPG, PNG, or WebP.');
      error.status = 400;
      return callback(error);
    }
    callback(null, true);
  }
});

router.use(authenticate, requireRole('student'));
router.get('/profile', getProfile);
router.get('/profile-picture', getProfilePicture);
router.patch('/profile', [
  body('name').optional().trim().notEmpty().withMessage('Name cannot be empty.'),
  body('phone').optional().trim().matches(/^[+()\d\s-]{7,20}$/).withMessage('Enter a valid phone number.'),
  body('address').optional().trim().notEmpty().withMessage('Address cannot be empty.').isLength({ max: 500 }),
  validationFailure, updateProfile
]);
router.post('/profile-picture', upload.single('picture'), uploadProfilePicture);
router.get('/academic-records', getAcademicRecords);
router.get('/notifications', getNotifications);
router.patch('/notifications/:id/read', readNotification);
router.post('/change-password', [
  body('currentPassword').notEmpty().withMessage('Current password is required.'),
  body('password').isLength({ min: 8 }).withMessage('Password must be at least 8 characters long.'),
  validationFailure, changeStudentPassword
]);

export default router;
