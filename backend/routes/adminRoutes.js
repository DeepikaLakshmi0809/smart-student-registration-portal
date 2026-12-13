import { Router } from 'express';
import { body } from 'express-validator';
import { authenticate, requireRole } from '../middleware/auth.js';
import { validationFailure } from '../middleware/validate.js';
import {
  announce, createStudent, dashboard, deleteStudent, exportStudents, getStudent, listAcademicRecords,
  listStudents, saveAcademicRecord, updateStudent
} from '../controllers/adminController.js';

const router = Router();
router.use(authenticate, requireRole('admin'));
router.get('/dashboard', dashboard);
router.get('/students', listStudents);
router.get('/students/export', exportStudents);
router.post('/students', [
  body('name').trim().notEmpty().isLength({ max: 100 }).withMessage('Enter a name of at most 100 characters.'),
  body('email').isEmail().withMessage('Enter a valid email address.').normalizeEmail(),
  body('phone').trim().matches(/^[+()\d\s-]{7,20}$/).withMessage('Enter a valid phone number.'),
  body('dateOfBirth').isISO8601().withMessage('Enter a valid date of birth.').custom((value) => new Date(value) < new Date()).withMessage('Date of birth must be in the past.'),
  body('gender').isIn(['Female', 'Male', 'Non-binary', 'Prefer not to say']),
  body('department').trim().notEmpty(),
  body('course').trim().notEmpty(),
  body('academicYear').trim().notEmpty(),
  body('semester').isInt({ min: 1, max: 12 }),
  body('address').trim().notEmpty().isLength({ max: 500 }),
  validationFailure, createStudent
]);
router.get('/students/:id', getStudent);
router.patch('/students/:id', [
  body('name').optional().trim().notEmpty().isLength({ max: 100 }),
  body('phone').optional().trim().matches(/^[+()\d\s-]{7,20}$/),
  body('dateOfBirth').optional().isISO8601().custom((value) => new Date(value) < new Date()),
  body('gender').optional().isIn(['Female', 'Male', 'Non-binary', 'Prefer not to say']),
  body('department').optional().trim().notEmpty(),
  body('course').optional().trim().notEmpty(),
  body('academicYear').optional().trim().notEmpty(),
  body('semester').optional().isInt({ min: 1, max: 12 }),
  body('address').optional().trim().notEmpty().isLength({ max: 500 }),
  body('statusNote').optional().trim().isLength({ max: 500 }),
  body('registrationStatus').optional().isIn(['pending', 'approved', 'rejected']).withMessage('Invalid registration status.'),
  validationFailure, updateStudent
]);
router.delete('/students/:id', deleteStudent);
router.get('/academic-records', listAcademicRecords);
router.post('/academic-records', [
  body('studentId').isMongoId().withMessage('Choose a student.'),
  body('semester').isInt({ min: 1, max: 12 }).withMessage('Semester must be between 1 and 12.'),
  body('academicYear').trim().notEmpty().withMessage('Academic year is required.'),
  body('subjects').isArray({ min: 1 }).withMessage('Add at least one subject.'),
  body('subjects.*.name').trim().notEmpty().withMessage('Each subject needs a name.'),
  body('subjects.*.marks').isFloat({ min: 0, max: 100 }).withMessage('Marks must be between 0 and 100.'),
  body('subjects.*.grade').trim().notEmpty().withMessage('Each subject needs a grade.'),
  body('attendance').isFloat({ min: 0, max: 100 }).withMessage('Attendance must be between 0 and 100.'),
  validationFailure, saveAcademicRecord
]);
router.put('/academic-records/:id', [
  body('studentId').isMongoId(),
  body('semester').isInt({ min: 1, max: 12 }),
  body('academicYear').trim().notEmpty(),
  body('subjects').isArray({ min: 1 }),
  body('subjects.*.name').trim().notEmpty(),
  body('subjects.*.marks').isFloat({ min: 0, max: 100 }),
  body('subjects.*.grade').trim().notEmpty(),
  body('attendance').isFloat({ min: 0, max: 100 }),
  validationFailure, (req, res, next) => {
    req.body.recordId = req.params.id;
    next();
  }, saveAcademicRecord
]);
router.post('/announcements', body('message').trim().notEmpty().isLength({ max: 1000 }), validationFailure, announce);

export default router;
