import mongoose from 'mongoose';

const studentSchema = new mongoose.Schema({
  studentId: { type: String, unique: true, required: true, index: true },
  userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', unique: true, required: true },
  name: { type: String, required: true, trim: true, maxlength: 100 },
  phone: { type: String, required: true, trim: true },
  dateOfBirth: { type: Date, required: true },
  gender: { type: String, enum: ['Female', 'Male', 'Non-binary', 'Prefer not to say'], required: true },
  department: { type: String, required: true, trim: true },
  course: { type: String, required: true, trim: true },
  academicYear: { type: String, required: true, trim: true },
  semester: { type: Number, required: true, min: 1, max: 12 },
  address: { type: String, required: true, trim: true, maxlength: 500 },
  profilePicture: { type: String, default: '' },
  registrationStatus: { type: String, enum: ['pending', 'approved', 'rejected'], default: 'pending', index: true },
  statusNote: { type: String, default: '' }
}, { timestamps: true });

export default mongoose.model('Student', studentSchema);
