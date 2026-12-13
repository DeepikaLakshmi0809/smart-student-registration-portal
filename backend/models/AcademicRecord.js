import mongoose from 'mongoose';

const academicRecordSchema = new mongoose.Schema({
  studentId: { type: mongoose.Schema.Types.ObjectId, ref: 'Student', required: true, index: true },
  semester: { type: Number, required: true, min: 1, max: 12 },
  academicYear: { type: String, required: true },
  subjects: [{
    name: { type: String, required: true, trim: true },
    marks: { type: Number, required: true, min: 0, max: 100 },
    grade: { type: String, required: true, trim: true }
  }],
  attendance: { type: Number, required: true, min: 0, max: 100 },
  published: { type: Boolean, default: true }
}, { timestamps: true });

academicRecordSchema.index({ studentId: 1, semester: 1, academicYear: 1 }, { unique: true });
export default mongoose.model('AcademicRecord', academicRecordSchema);
