import bcrypt from 'bcryptjs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import AcademicRecord from '../models/AcademicRecord.js';
import Notification from '../models/Notification.js';
import Student from '../models/Student.js';
import User from '../models/User.js';

const uploadDirectory = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../uploads');

export async function getProfile(req, res, next) {
  try {
    const student = await Student.findOne({ userId: req.user._id }).populate('userId', 'email');
    if (!student) return res.status(404).json({ message: 'Student profile not found.' });
    res.json({ student });
  } catch (error) { next(error); }
}

export async function updateProfile(req, res, next) {
  try {
    const allowed = ['name', 'phone', 'address'];
    const updates = {};
    for (const key of allowed) {
      if (typeof req.body[key] === 'string') updates[key] = req.body[key].trim();
    }
    const student = await Student.findOneAndUpdate({ userId: req.user._id }, updates, {
      new: true, runValidators: true
    }).populate('userId', 'email');
    if (!student) return res.status(404).json({ message: 'Student profile not found.' });
    await Notification.create({ userId: req.user._id, type: 'profile', message: 'Your profile information was updated.' });
    res.json({ message: 'Profile saved successfully.', student });
  } catch (error) { next(error); }
}

export async function uploadProfilePicture(req, res, next) {
  try {
    if (!req.file) return res.status(400).json({ message: 'Choose an image to upload.' });
    const student = await Student.findOneAndUpdate(
      { userId: req.user._id },
      { profilePicture: req.file.filename },
      { new: true, runValidators: true }
    );
    if (!student) return res.status(404).json({ message: 'Student profile not found.' });
    res.json({ message: 'Profile picture updated.', profilePicture: true });
  } catch (error) { next(error); }
}

export async function getProfilePicture(req, res, next) {
  try {
    const student = await Student.findOne({ userId: req.user._id }).select('profilePicture');
    if (!student?.profilePicture) return res.status(404).json({ message: 'No profile picture has been uploaded.' });
    const filename = path.basename(student.profilePicture);
    if (filename !== student.profilePicture) return res.status(400).json({ message: 'The profile picture reference is invalid.' });
    res.sendFile(path.join(uploadDirectory, filename), (error) => {
      if (error) next(error);
    });
  } catch (error) { next(error); }
}

export async function getAcademicRecords(req, res, next) {
  try {
    const student = await Student.findOne({ userId: req.user._id }).select('_id registrationStatus');
    if (!student) return res.status(404).json({ message: 'Student profile not found.' });
    const records = await AcademicRecord.find({ studentId: student._id, published: true }).sort({ academicYear: -1, semester: -1 });
    res.json({ records });
  } catch (error) { next(error); }
}

export async function getNotifications(req, res, next) {
  try {
    const notifications = await Notification.find({ userId: req.user._id }).sort({ createdAt: -1 }).limit(100);
    res.json({ notifications });
  } catch (error) { next(error); }
}

export async function readNotification(req, res, next) {
  try {
    const notification = await Notification.findOneAndUpdate(
      { _id: req.params.id, userId: req.user._id },
      { readStatus: true },
      { new: true }
    );
    if (!notification) return res.status(404).json({ message: 'Notification not found.' });
    res.json({ notification });
  } catch (error) { next(error); }
}

export async function changeStudentPassword(req, res, next) {
  try {
    const user = await User.findById(req.user._id).select('+password');
    if (!await bcrypt.compare(req.body.currentPassword, user.password)) {
      return res.status(400).json({ message: 'Current password is incorrect.' });
    }
    user.password = await bcrypt.hash(req.body.password, 12);
    await user.save();
    res.json({ message: 'Password changed successfully.' });
  } catch (error) { next(error); }
}
