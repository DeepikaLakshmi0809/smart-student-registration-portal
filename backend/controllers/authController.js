import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import User from '../models/User.js';
import Student from '../models/Student.js';
import Notification from '../models/Notification.js';
import { sendPortalEmail } from '../services/mailer.js';
import { createOpaqueToken, hashToken } from '../utils/tokens.js';
import { generateStudentId } from '../utils/studentId.js';

function tokenFor(user) {
  if (!process.env.JWT_SECRET) throw new Error('JWT_SECRET is required');
  return jwt.sign({ sub: user._id.toString(), role: user.role }, process.env.JWT_SECRET, { expiresIn: '12h' });
}

export async function register(req, res, next) {
  try {
    const { name, email, password, phone, dateOfBirth, gender, department, course, academicYear, semester, address } = req.body;
    const normalizedEmail = email.trim().toLowerCase();
    if (await User.exists({ email: normalizedEmail })) {
      return res.status(409).json({ message: 'An account with this email already exists.' });
    }

    const verification = createOpaqueToken();
    const user = await User.create({
      email: normalizedEmail,
      password: await bcrypt.hash(password, 12),
      role: 'student',
      isVerified: false,
      verificationTokenHash: verification.hash,
      verificationExpiresAt: new Date(Date.now() + 24 * 60 * 60 * 1000)
    });

    try {
      const student = await Student.create({
        studentId: generateStudentId(),
        userId: user._id,
        name, phone, dateOfBirth, gender, department, course, academicYear, semester, address,
        registrationStatus: 'pending'
      });
      await Notification.create({
        userId: user._id,
        type: 'registration',
        message: `Your registration request (${student.studentId}) has been received and is awaiting review.`
      });
      const link = `${process.env.CLIENT_URL || 'http://localhost:5173'}/verify-email?token=${verification.token}`;
      await sendPortalEmail({
        to: user.email,
        subject: 'Verify your Smart Student Portal account',
        text: `Welcome, ${student.name}. Verify your email within 24 hours: ${link}`
      });
      return res.status(201).json({
        message: 'Registration submitted. Check your email to verify your account before signing in.',
        studentId: student.studentId
      });
    } catch (error) {
      await Promise.all([
        Student.deleteOne({ userId: user._id }),
        Notification.deleteMany({ userId: user._id }),
        User.deleteOne({ _id: user._id })
      ]);
      throw error;
    }
  } catch (error) {
    if (error.code === 11000) return res.status(409).json({ message: 'An account with this email already exists.' });
    next(error);
  }
}

async function loginHandler(req, res, next, requiredRole) {
  try {
    const { email, password } = req.body;
    const user = await User.findOne({ email: email.trim().toLowerCase() }).select('+password');
    const validPassword = user && await bcrypt.compare(password, user.password);
    if (!validPassword || user.role !== requiredRole) {
      return res.status(401).json({ message: 'Email or password is incorrect.' });
    }
    if (!user.isVerified) return res.status(403).json({ message: 'Verify your email before signing in.' });
    const student = user.role === 'student' ? await Student.findOne({ userId: user._id }).select('studentId name registrationStatus') : null;
    return res.json({
      token: tokenFor(user),
      user: { id: user._id, email: user.email, role: user.role, student }
    });
  } catch (error) {
    next(error);
  }
}

export function studentLogin(req, res, next) {
  return loginHandler(req, res, next, 'student');
}

export function adminLogin(req, res, next) {
  return loginHandler(req, res, next, 'admin');
}

export async function verifyEmail(req, res, next) {
  try {
    const tokenHash = hashToken(req.body.token || '');
    const user = await User.findOne({
      verificationTokenHash: tokenHash,
      verificationExpiresAt: { $gt: new Date() }
    }).select('+verificationTokenHash +verificationExpiresAt');
    if (!user) return res.status(400).json({ message: 'This verification link is invalid or has expired.' });
    user.isVerified = true;
    user.verificationTokenHash = undefined;
    user.verificationExpiresAt = undefined;
    await user.save();
    res.json({ message: 'Email verified. You can now sign in.' });
  } catch (error) {
    next(error);
  }
}

export async function forgotPassword(req, res, next) {
  try {
    const user = await User.findOne({ email: req.body.email.trim().toLowerCase() });
    if (user) {
      const reset = createOpaqueToken();
      user.passwordResetTokenHash = reset.hash;
      user.passwordResetExpiresAt = new Date(Date.now() + 60 * 60 * 1000);
      await user.save();
      const link = `${process.env.CLIENT_URL || 'http://localhost:5173'}/reset-password?token=${reset.token}`;
      await sendPortalEmail({ to: user.email, subject: 'Reset your portal password', text: `Reset your password within one hour: ${link}` });
    }
    res.json({ message: 'If an account exists for that email, a password reset link has been sent.' });
  } catch (error) {
    next(error);
  }
}

export async function resetPassword(req, res, next) {
  try {
    const user = await User.findOne({
      passwordResetTokenHash: hashToken(req.body.token || ''),
      passwordResetExpiresAt: { $gt: new Date() }
    }).select('+passwordResetTokenHash +passwordResetExpiresAt +password');
    if (!user) return res.status(400).json({ message: 'This password reset link is invalid or has expired.' });
    user.password = await bcrypt.hash(req.body.password, 12);
    user.passwordResetTokenHash = undefined;
    user.passwordResetExpiresAt = undefined;
    await user.save();
    res.json({ message: 'Password updated. Sign in with your new password.' });
  } catch (error) {
    next(error);
  }
}

export async function me(req, res, next) {
  try {
    const student = req.user.role === 'student' ? await Student.findOne({ userId: req.user._id }) : null;
    res.json({ user: { id: req.user._id, email: req.user.email, role: req.user.role, student } });
  } catch (error) {
    next(error);
  }
}

