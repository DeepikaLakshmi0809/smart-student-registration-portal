import bcrypt from 'bcryptjs';
import crypto from 'node:crypto';
import AcademicRecord from '../models/AcademicRecord.js';
import Notification from '../models/Notification.js';
import Student from '../models/Student.js';
import User from '../models/User.js';
import { sendPortalEmail } from '../services/mailer.js';
import { createOpaqueToken } from '../utils/tokens.js';
import { generateStudentId } from '../utils/studentId.js';

export async function dashboard(req, res, next) {
  try {
    const [total, approved, pending, rejected, byDepartment, recent] = await Promise.all([
      Student.countDocuments(),
      Student.countDocuments({ registrationStatus: 'approved' }),
      Student.countDocuments({ registrationStatus: 'pending' }),
      Student.countDocuments({ registrationStatus: 'rejected' }),
      Student.aggregate([{ $group: { _id: '$department', count: { $sum: 1 } } }, { $sort: { count: -1 } }]),
      Student.find().sort({ createdAt: -1 }).limit(6).populate('userId', 'email').select('studentId name department course registrationStatus createdAt')
    ]);
    res.json({ stats: { total, approved, pending, rejected }, byDepartment, recent });
  } catch (error) { next(error); }
}

export async function listStudents(req, res, next) {
  try {
    const { search, department, course, academicYear, registrationStatus } = req.query;
    const filter = {};
    if (department) filter.department = department;
    if (course) filter.course = course;
    if (academicYear) filter.academicYear = academicYear;
    if (registrationStatus) filter.registrationStatus = registrationStatus;
    if (search) {
      const safe = search.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
      filter.$or = [{ name: { $regex: safe, $options: 'i' } }, { studentId: { $regex: safe, $options: 'i' } }];
    }
    const students = await Student.find(filter).sort({ createdAt: -1 }).populate('userId', 'email');
    res.json({ students });
  } catch (error) { next(error); }
}

export async function createStudent(req, res, next) {
  let user;
  try {
    const { name, email, phone, dateOfBirth, gender, department, course, academicYear, semester, address } = req.body;
    const normalizedEmail = email.trim().toLowerCase();
    if (await User.exists({ email: normalizedEmail })) {
      return res.status(409).json({ message: 'An account with this email already exists.' });
    }
    const reset = createOpaqueToken();
    user = await User.create({
      email: normalizedEmail,
      password: await bcrypt.hash(crypto.randomBytes(32).toString('hex'), 12),
      role: 'student',
      isVerified: true,
      passwordResetTokenHash: reset.hash,
      passwordResetExpiresAt: new Date(Date.now() + 24 * 60 * 60 * 1000)
    });
    const student = await Student.create({
      studentId: generateStudentId(), userId: user._id,
      name, phone, dateOfBirth, gender, department, course, academicYear, semester, address,
      registrationStatus: 'approved'
    });
    const link = `${process.env.CLIENT_URL || 'http://localhost:5173'}/reset-password?token=${reset.token}`;
    await sendPortalEmail({
      to: user.email,
      subject: 'Your Smart Student Portal account',
      text: `An administrator created your student account. Set your password within 24 hours: ${link}`
    });
    await Notification.create({
      userId: user._id, type: 'registration',
      message: `Your student portal account is ready. Your Student ID is ${student.studentId}.`
    });
    res.status(201).json({ message: 'Student added. A password setup link has been sent to their email.', student });
  } catch (error) {
    if (user) {
      await Promise.all([
        Student.deleteOne({ userId: user._id }),
        Notification.deleteMany({ userId: user._id }),
        User.deleteOne({ _id: user._id })
      ]);
    }
    next(error);
  }
}

export async function getStudent(req, res, next) {
  try {
    const student = await Student.findById(req.params.id).populate('userId', 'email isVerified');
    if (!student) return res.status(404).json({ message: 'Student not found.' });
    const records = await AcademicRecord.find({ studentId: student._id }).sort({ semester: -1 });
    res.json({ student, records });
  } catch (error) { next(error); }
}

export async function updateStudent(req, res, next) {
  try {
    const allowed = ['name', 'phone', 'dateOfBirth', 'gender', 'department', 'course', 'academicYear', 'semester', 'address', 'registrationStatus', 'statusNote'];
    const updates = {};
    for (const key of allowed) if (req.body[key] !== undefined) updates[key] = req.body[key];
    const student = await Student.findByIdAndUpdate(req.params.id, updates, { new: true, runValidators: true }).populate('userId', 'email');
    if (!student) return res.status(404).json({ message: 'Student not found.' });
    if (updates.registrationStatus) {
      const message = updates.registrationStatus === 'approved'
        ? `Your registration (${student.studentId}) has been approved.`
        : updates.registrationStatus === 'rejected'
          ? `Your registration (${student.studentId}) was not approved.${student.statusNote ? ` Note: ${student.statusNote}` : ''}`
          : `Your registration (${student.studentId}) is pending review.`;
      await Notification.create({ userId: student.userId._id, type: 'registration', message });
    }
    res.json({ message: 'Student record updated.', student });
  } catch (error) { next(error); }
}

export async function deleteStudent(req, res, next) {
  try {
    const student = await Student.findById(req.params.id);
    if (!student) return res.status(404).json({ message: 'Student not found.' });
    await Promise.all([
      Student.deleteOne({ _id: student._id }),
      AcademicRecord.deleteMany({ studentId: student._id }),
      Notification.deleteMany({ userId: student.userId }),
      User.deleteOne({ _id: student.userId })
    ]);
    res.json({ message: 'Student and associated account records deleted.' });
  } catch (error) { next(error); }
}

export async function saveAcademicRecord(req, res, next) {
  try {
    const { studentId, semester, academicYear, subjects, attendance, published = true, recordId } = req.body;
    const student = await Student.findById(studentId);
    if (!student) return res.status(404).json({ message: 'Student not found.' });
    const record = recordId
      ? await AcademicRecord.findOneAndUpdate(
        { _id: recordId, studentId },
        { semester, academicYear, subjects, attendance, published },
        { new: true, runValidators: true }
      )
      : await AcademicRecord.create({ studentId, semester, academicYear, subjects, attendance, published });
    if (!record) return res.status(404).json({ message: 'Academic record not found.' });
    await Notification.create({
      userId: student.userId,
      type: 'academic',
      message: `Academic records for semester ${record.semester} (${record.academicYear}) were updated.`
    });
    res.status(recordId ? 200 : 201).json({ message: 'Academic record saved.', record });
  } catch (error) { next(error); }
}

export async function listAcademicRecords(req, res, next) {
  try {
    const records = await AcademicRecord.find()
      .sort({ createdAt: -1 })
      .populate({ path: 'studentId', select: 'studentId name department course' });
    res.json({ records });
  } catch (error) { next(error); }
}

export async function announce(req, res, next) {
  try {
    const users = await User.find({ role: 'student' }).select('_id');
    if (users.length) {
      await Notification.insertMany(users.map(({ _id }) => ({
        userId: _id, type: 'announcement', message: req.body.message
      })));
    }
    res.status(201).json({ message: `Announcement sent to ${users.length} student${users.length === 1 ? '' : 's'}.` });
  } catch (error) { next(error); }
}

export async function exportStudents(req, res, next) {
  try {
    const students = await Student.find().sort({ createdAt: -1 }).populate('userId', 'email');
    const columns = ['Student ID', 'Name', 'Email', 'Phone', 'Department', 'Course', 'Academic Year', 'Semester', 'Status'];
    const rows = students.map((student) => [
      student.studentId, student.name, student.userId?.email || '', student.phone,
      student.department, student.course, student.academicYear, student.semester, student.registrationStatus
    ]);
    const escape = (value) => {
      const text = String(value ?? '');
      const safe = /^[\s]*[=+\-@]/.test(text) ? `'${text}` : text;
      return `"${safe.replace(/"/g, '""')}"`;
    };
    const csv = [columns, ...rows].map((row) => row.map(escape).join(',')).join('\r\n');
    res.setHeader('Content-Type', 'text/csv; charset=utf-8');
    res.setHeader('Content-Disposition', 'attachment; filename="student-report.csv"');
    res.send(`\uFEFF${csv}`);
  } catch (error) { next(error); }
}

