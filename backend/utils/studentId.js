import crypto from 'node:crypto';

export function generateStudentId() {
  return `STU-${new Date().getFullYear()}-${crypto.randomBytes(6).toString('hex').toUpperCase()}`;
}
