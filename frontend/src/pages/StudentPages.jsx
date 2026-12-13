import { useEffect, useState } from 'react';
import {
  EmailAuthProvider,
  reauthenticateWithCredential,
  updatePassword
} from 'firebase/auth';
import {
  collection,
  doc,
  onSnapshot,
  query,
  setDoc,
  serverTimestamp,
  updateDoc,
  where
} from 'firebase/firestore';
import { deleteObject, getBlob, ref, uploadBytes } from 'firebase/storage';
import { Link } from 'react-router-dom';
import { jsPDF } from 'jspdf';
import autoTable from 'jspdf-autotable';
import { EmptyState, Loading, Notice, PageTitle, SectionHeading, StatusBadge } from '../components/Ui';
import { useAuth } from '../context/AuthContext';
import { auth, db, firebaseConfig, storage } from '../firebase/config';

function messageOf(error) {
  return error?.message || 'Something went wrong. Please try again.';
}

function reportReadError(collectionName, error, source = '') {
  console.error(`[Student Portal] Failed to read ${collectionName}${source ? ` (${source})` : ''}`, {
    projectId: firebaseConfig.projectId,
    authUid: auth.currentUser?.uid,
    code: error?.code,
    message: error?.message,
    error
  });
  const labels = {
    users: 'your profile',
    academicRecords: 'academic records',
    attendance: 'attendance',
    notifications: 'notifications',
    notificationReads: 'notification status',
    timetable: 'the timetable'
  };
  return `We couldn't load ${labels[collectionName] || 'this information'}. Please refresh or contact student services.`;
}

function reportWriteError(collectionName, error) {
  console.error(`[Student Portal] Failed to update ${collectionName}`, {
    projectId: firebaseConfig.projectId,
    authUid: auth.currentUser?.uid,
    code: error?.code,
    message: error?.message,
    error
  });
  return "We couldn't save that change. Please try again or contact student services.";
}

function rowsFrom(snapshot) {
  return snapshot.docs.map((item) => ({ id: item.id, ...item.data() }));
}

const localSampleNotifications = [
  { id: 'preview-welcome', title: 'Welcome to Student Portal', category: 'general', message: 'Welcome to the SRKR Engineering College Student Portal. You can view your academic records, attendance and important announcements here.' },
  { id: 'preview-exams', title: 'Internal Examinations', category: 'examination', message: 'Students are advised to check their academic preparation and follow the examination schedule announced by the college.' },
  { id: 'preview-attendance', title: 'Attendance Update', category: 'academic', message: 'Please regularly monitor your attendance percentage for all subjects.' },
  { id: 'preview-results', title: 'Academic Records', category: 'results', message: 'Check your academic records section for available subject-wise marks.' }
].map((item, index) => {
  const createdAt = new Date(Date.now() - index * 24 * 60 * 60 * 1000);
  return { ...item, date: createdAt.toISOString().slice(0, 10), createdAt, audience: 'all' };
});

const localSampleAcademicRecords = [
  { id: 'preview-java', subject: 'Java Programming', subjectCode: 'JAVA101', assignmentMarks: 9, assignmentMax: 10, internalMarks: 24, internalMax: 25, externalMarks: 55, externalMax: 65, totalMarks: 88, maxMarks: 100, grade: 'B' },
  { id: 'preview-dbms', subject: 'DBMS', subjectCode: 'DBMS201', assignmentMarks: 8, assignmentMax: 10, internalMarks: 23, internalMax: 25, externalMarks: 52, externalMax: 65, totalMarks: 83, maxMarks: 100, grade: 'B' },
  { id: 'preview-ml', subject: 'Machine Learning', subjectCode: 'ML301', assignmentMarks: 10, assignmentMax: 10, internalMarks: 25, internalMax: 25, externalMarks: 58, externalMax: 65, totalMarks: 93, maxMarks: 100, grade: 'A' },
  { id: 'preview-networks', subject: 'Computer Networks', subjectCode: 'CN202', assignmentMarks: 9, assignmentMax: 10, internalMarks: 22, internalMax: 25, externalMarks: 50, externalMax: 65, totalMarks: 81, maxMarks: 100, grade: 'B' }
];

const localSampleAttendance = [
  { id: 'preview-java', subject: 'Java Programming', subjectCode: 'JAVA101', attendedClasses: 36, totalClasses: 40 },
  { id: 'preview-dbms', subject: 'DBMS', subjectCode: 'DBMS201', attendedClasses: 34, totalClasses: 40 },
  { id: 'preview-ml', subject: 'Machine Learning', subjectCode: 'ML301', attendedClasses: 35, totalClasses: 40 },
  { id: 'preview-networks', subject: 'Computer Networks', subjectCode: 'CN202', attendedClasses: 32, totalClasses: 40 }
];

const localSampleTimetable = [
  ['Monday', '09:00', '10:00', 'Java Programming', 'JAVA101', 'Arjun Rao', 'A101'],
  ['Monday', '10:00', '11:00', 'DBMS', 'DBMS201', 'Maya Reddy', 'A102'],
  ['Tuesday', '09:00', '10:00', 'Machine Learning', 'ML301', 'Kiran Sharma', 'B201'],
  ['Tuesday', '10:00', '11:00', 'Computer Networks', 'CN202', 'Nisha Kumar', 'B202'],
  ['Wednesday', '09:00', '10:00', 'DBMS', 'DBMS201', 'Maya Reddy', 'A102'],
  ['Wednesday', '10:00', '11:00', 'Java Programming', 'JAVA101', 'Arjun Rao', 'A101'],
  ['Thursday', '09:00', '10:00', 'Computer Networks', 'CN202', 'Nisha Kumar', 'B202'],
  ['Thursday', '10:00', '11:00', 'Machine Learning', 'ML301', 'Kiran Sharma', 'B201'],
  ['Friday', '09:00', '10:00', 'Java Programming', 'JAVA101', 'Arjun Rao', 'A101'],
  ['Friday', '10:00', '11:00', 'DBMS', 'DBMS201', 'Maya Reddy', 'A102'],
  ['Saturday', '09:00', '10:00', 'Machine Learning', 'ML301', 'Kiran Sharma', 'B201'],
  ['Saturday', '10:00', '11:00', 'Computer Networks', 'CN202', 'Nisha Kumar', 'B202']
].map(([day, startTime, endTime, subject, subjectCode, faculty, classroom], index) => ({
  id: `preview-timetable-${index}`,
  day,
  startTime,
  endTime,
  subject,
  subjectCode,
  faculty,
  classroom
}));

const localPreviewRows = {
  academicRecords: localSampleAcademicRecords,
  attendance: localSampleAttendance,
  notifications: localSampleNotifications,
  timetable: localSampleTimetable
};

function rowsWithLocalPreview(name, rows) {
  if (rows.length) return rows;
  return (localPreviewRows[name] || []).map((row) => ({
    ...row,
    isDemo: true,
    isLocalPreview: true
  }));
}

function useStudentProfile() {
  const { user } = useAuth();
  const [student, setStudent] = useState(null);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(true);

  useEffect(() => onSnapshot(doc(db, 'users', user.uid), (snapshot) => {
    if (!snapshot.exists()) {
      setError('Student profile not found.');
      setStudent(null);
    } else {
      setStudent({ id: user.uid, ...snapshot.data() });
      setError('');
    }
    setLoading(false);
  }, (snapshotError) => {
    setError(reportReadError('users', snapshotError));
    setLoading(false);
  }), [user.uid]);

  return { student, setStudent, error, setError, loading };
}

function useStudentRows(name, uid, ordered = false) {
  const [rows, setRows] = useState([]);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const target = collection(db, 'users', uid, name);
    return onSnapshot(target, (snapshot) => {
      const data = rowsFrom(snapshot);
      if (ordered || name !== 'notifications') {
        data.sort((a, b) => (b.createdAt?.toMillis?.() || b.updatedAt?.toMillis?.() || 0)
          - (a.createdAt?.toMillis?.() || a.updatedAt?.toMillis?.() || 0));
      }
      setRows(data);
      setError('');
      setLoading(false);
    }, (snapshotError) => {
      setError(reportReadError(name, snapshotError));
      setLoading(false);
    });
  }, [name, uid, ordered]);

  return { rows, error, loading };
}

function useStudentTimetable(uid) {
  const [rows, setRows] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    setRows([]);
    setLoading(true);
    const target = collection(db, 'timetable');
    const sources = [
      ['broadcast', query(target, where('audience', '==', 'all'))],
      ['student', query(target, where('studentUid', '==', uid))]
    ];
    const snapshotsBySource = new Map();
    const initialized = new Set();
    const weekdays = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'];
    const updateRows = () => {
      const merged = new Map();
      snapshotsBySource.forEach((items) => items.forEach((item) => merged.set(item.id, item)));
      const sorted = [...merged.values()].sort((a, b) => weekdays.indexOf(a.day) - weekdays.indexOf(b.day)
        || String(a.startTime || '').localeCompare(String(b.startTime || '')));
      setRows(sorted);
    };
    const unsubscribe = sources.map(([sourceName, source]) => onSnapshot(
      source,
      (snapshot) => {
        snapshotsBySource.set(sourceName, rowsFrom(snapshot));
        if (!initialized.has(sourceName)) {
          initialized.add(sourceName);
          if (initialized.size === sources.length) setLoading(false);
        }
        updateRows();
      },
      (snapshotError) => {
        reportReadError('timetable', snapshotError, sourceName);
        setLoading(false);
      }
    ));
    return () => unsubscribe.forEach((stop) => stop());
  }, [uid]);

  return { rows, loading };
}

function useStudentNotifications(uid) {
  const [rows, setRows] = useState([]);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const target = collection(db, 'notifications');
    const sources = [
      ['broadcast', query(target, where('audience', '==', 'all'))],
      ['recipient', query(target, where('recipientUid', '==', uid))],
      ['student', query(target, where('studentUid', '==', uid))]
    ];
    const snapshotsBySource = new Map();
    const errorsBySource = new Map();
    const initialized = new Set();
    let pending = sources.length;
    const updateRows = () => {
      const merged = new Map();
      snapshotsBySource.forEach((items) => items.forEach((item) => merged.set(item.id, item)));
      const orderedRows = [...merged.values()].sort((left, right) => {
        const time = (item) => item.createdAt?.toMillis?.()
          || (item.createdAt ? new Date(item.createdAt).getTime() : 0);
        return time(right) - time(left);
      });
      setRows(orderedRows);
    };
    const unsubscribers = sources.map(([sourceName, source]) => onSnapshot(
      source,
      (snapshot) => {
        snapshotsBySource.set(sourceName, rowsFrom(snapshot));
        if (!initialized.has(sourceName)) {
          initialized.add(sourceName);
          pending -= 1;
        }
        updateRows();
        errorsBySource.delete(sourceName);
        setError(errorsBySource.size
          ? "Some notifications couldn't be loaded. Please refresh or contact student services."
          : '');
        setLoading(pending > 0);
      },
      (snapshotError) => {
        reportReadError('notifications', snapshotError, sourceName);
        errorsBySource.set(sourceName, snapshotError);
        setError("Some notifications couldn't be loaded. Please refresh or contact student services.");
        if (!initialized.has(sourceName)) {
          initialized.add(sourceName);
          pending -= 1;
        }
        setLoading(pending > 0);
      }
    ));
    return () => unsubscribers.forEach((unsubscribe) => unsubscribe());
  }, [uid]);

  return { rows, error, loading };
}

function useNotificationReads(uid) {
  const [readIds, setReadIds] = useState([]);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(true);

  useEffect(() => onSnapshot(
    collection(db, 'users', uid, 'notificationReads'),
    (snapshot) => {
      setReadIds(snapshot.docs.map((item) => item.id));
      setError('');
      setLoading(false);
    },
    (snapshotError) => {
      setError(reportReadError('notificationReads', snapshotError));
      setLoading(false);
    }
  ), [uid]);

  return { readIds, error, loading };
}

function attendanceAverage(records) {
  const total = records.reduce((sum, item) => sum + Number(item.totalClasses || 0), 0);
  const attended = records.reduce((sum, item) => sum + Number(item.attendedClasses || 0), 0);
  return total ? Math.round(attended / total * 1000) / 10 : null;
}

function attendancePercentage(record) {
  const total = Number(record.totalClasses || 0);
  const attended = Number(record.attendedClasses || 0);
  return total > 0 && Number.isFinite(attended)
    ? Math.round(attended / total * 1000) / 10
    : null;
}

function academicAverage(records) {
  const validRecords = records.filter((record) => Number.isFinite(Number(record.totalMarks))
    && Number(record.maxMarks || 300) > 0);
  if (!validRecords.length) return null;
  const total = validRecords.reduce((sum, record) => sum + Number(record.totalMarks), 0);
  const possible = validRecords.reduce((sum, record) => sum + Number(record.maxMarks || 300), 0);
  return Math.round(total / possible * 10000) / 100;
}

function sumMarks(records) {
  return records.reduce((sum, record) => sum + Number(record.totalMarks || 0), 0);
}

function sumPossibleMarks(records) {
  return records.reduce((sum, record) => sum + Number(record.maxMarks || 300), 0);
}

function formatDate(value) {
  const date = value?.toDate ? value.toDate() : value ? new Date(value) : null;
  return date && !Number.isNaN(date.getTime()) ? date.toLocaleDateString() : '—';
}

function formatTime(value) {
  const match = /^([01]?\d|2[0-3]):([0-5]\d)$/.exec(String(value || ''));
  if (!match) return value || '—';
  const date = new Date();
  date.setHours(Number(match[1]), Number(match[2]), 0, 0);
  return date.toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' });
}

function notificationCategory(category) {
  const labels = {
    general: 'General Announcement',
    'general-announcement': 'General Announcement',
    examination: 'Examination',
    exam: 'Examination',
    exams: 'Examination Updates',
    results: 'Results',
    academic: 'Academic Update',
    'academic-update': 'Academic Update',
    important: 'Important Notices',
    registration: 'Important Notices',
    events: 'General Announcements'
  };
  return labels[category] || category || 'General Announcements';
}

function isForStudent(notification, student) {
  const directRecipient = notification.recipientUid || notification.studentUid;
  const audienceMatches = notification.audience === 'student'
    ? directRecipient === student.uid
    : !notification.audience || notification.audience === 'all'
      || notification.audience === student.department
      || notification.audience === student.course;
  return (!directRecipient || directRecipient === student.uid) && audienceMatches;
}

export function StudentDashboardPage() {
  const { user } = useAuth();
  const { student, error, loading } = useStudentProfile();
  const { rows: storedRecords, loading: recordsLoading } = useStudentRows('academicRecords', user.uid, true);
  const { rows: storedAttendance, loading: attendanceLoading } = useStudentRows('attendance', user.uid);
  const { rows: allNotifications, loading: notificationsLoading } = useStudentNotifications(user.uid);
  const { readIds, loading: readsLoading } = useNotificationReads(user.uid);
  const records = rowsWithLocalPreview('academicRecords', storedRecords);
  const attendance = rowsWithLocalPreview('attendance', storedAttendance);
  const average = attendanceAverage(attendance);
  const notifications = rowsWithLocalPreview('notifications', student
    ? allNotifications.filter((item) => isForStudent(item, { ...student, uid: user.uid }))
    : []);
  const unreadCount = notifications.filter((item) => !readIds.includes(item.id)).length;
  const scoreAverage = academicAverage(records);
  const latestRecord = records[0];

  if (loading) return <Loading />;
  return <div className="dashboard-page"><Notice kind="danger">{error}</Notice>
    <div className="welcome-banner"><div className="welcome-copy"><span className="welcome-label"><i className="bi bi-sun" /> YOUR CAMPUS, CONNECTED</span><div className="student-welcome-heading"><span className="student-welcome-avatar">{student?.name?.slice(0, 1).toUpperCase() || 'S'}</span><h1>Good to see you, {student?.name?.split(' ')[0] || 'student'}.</h1></div><p>Welcome to SRKR Engineering College. Here's your latest overview.</p><div className="welcome-meta"><span><i className="bi bi-calendar3" /> {student?.academicYear || 'Academic year not set'}</span><span><i className="bi bi-book" /> Semester {student?.semester || '—'}</span></div></div><div className="welcome-art"><div className="art-circle circle-back" /><div className="art-circle circle-front"><i className="bi bi-mortarboard-fill" /></div><span className="art-star">✦</span><span className="art-dots">· · ·</span></div></div>
    <div className="student-id-strip"><div className="id-icon"><i className="bi bi-person-badge" /></div><div><small>YOUR STUDENT ID</small><strong>{student?.studentId || '—'}</strong></div><div className="id-separator" /><div><small>DEPARTMENT</small><strong>{student?.department || 'Not set'}</strong></div><div><small>PROGRAM</small><strong>{student?.course || 'Not set'}</strong></div><div className="id-status"><StatusBadge status={student?.registrationStatus} /></div><div className="college-label"><small>COLLEGE</small><strong>SRKR Engineering College</strong></div></div>
    {student?.registrationStatus && <div className={`alert alert-${student.registrationStatus === 'approved' ? 'success' : student.registrationStatus === 'rejected' ? 'danger' : 'info'} registration-status-message`} role="status">
      <strong>{student.registrationStatus === 'approved' ? 'Your registration has been approved.' : student.registrationStatus === 'rejected' ? 'Your registration was rejected.' : 'Your registration is awaiting approval.'}</strong>
      {student.registrationStatus === 'rejected' && <p className="mb-0 mt-1">Reason: {student.rejectionReason || 'Please contact student services for more information.'}</p>}
    </div>}
    <div className="metric-grid student-dashboard-metrics">
      <article className="metric-card"><div className="metric-top"><span className="metric-icon metric-blue"><i className="bi bi-person-check" /></span><span className="metric-caption">REGISTRATION</span></div><strong className="metric-value metric-status-value">{student?.registrationStatus ? student.registrationStatus[0].toUpperCase() + student.registrationStatus.slice(1) : '—'}</strong><span className="metric-label">Current registration status</span><Link to="/registration-status" className="metric-link">View status <i className="bi bi-arrow-up-right" /></Link></article>
      <article className="metric-card"><div className="metric-top"><span className="metric-icon metric-green"><i className="bi bi-calendar2-check" /></span><span className="metric-caption">ATTENDANCE</span></div><strong className="metric-value">{attendanceLoading ? '—' : average === null ? '—' : `${average}%`}</strong><span className="metric-label">Average attendance</span><Link to="/attendance" className="metric-link">View attendance <i className="bi bi-arrow-up-right" /></Link></article>
      <article className="metric-card"><div className="metric-top"><span className="metric-icon metric-violet"><i className="bi bi-journal-check" /></span><span className="metric-caption">ACADEMIC PERFORMANCE</span></div><strong className="metric-value">{recordsLoading ? '—' : scoreAverage === null ? '—' : `${scoreAverage}%`}</strong><span className="metric-label">Overall average</span><span className="metric-subtext">{recordsLoading ? 'Loading results…' : latestRecord ? `Latest: ${latestRecord.subject} · ${latestRecord.grade || `${latestRecord.totalMarks}/${latestRecord.maxMarks || 300}`}` : 'No results published yet'}</span><Link to="/records" className="metric-link">View records <i className="bi bi-arrow-up-right" /></Link></article>
      <article className="metric-card"><div className="metric-top"><span className="metric-icon metric-gold"><i className="bi bi-bell" /></span><span className="metric-caption">NOTIFICATIONS</span></div><strong className="metric-value">{notificationsLoading || readsLoading ? '—' : unreadCount}</strong><span className="metric-label">Unread notifications</span><Link to="/notifications" className="metric-link">View updates <i className="bi bi-arrow-up-right" /></Link></article>
    </div>
    <div className="dashboard-lower"><section className="content-card records-preview"><SectionHeading title="Academic records" link="All records" to="/records" />{recordsLoading ? <Loading /> : records.length ? <div className="simple-list">{records.slice(0, 3).map((record) => <div className="simple-list-row" key={record.id}><span className="list-icon"><i className="bi bi-journal-text" /></span><div><strong>{record.subject}</strong><small>{record.subjectCode} · {record.totalMarks}/{record.maxMarks || 300} total marks{record.isDemo && !record.isLocalPreview ? ' · Demonstration' : ''}</small></div><span className="list-trailing"><span className="grade-pill">{record.grade}</span></span></div>)}</div> : <EmptyState icon="journal-text" title="No academic records yet" text="Published subject results will appear here." />}</section>
      <section className="content-card notifications-preview"><SectionHeading title="Recent updates" link="View all" to="/notifications" />{notificationsLoading || readsLoading ? <Loading /> : notifications.length ? <div className="simple-list">{notifications.slice(0, 4).map((item) => <div className="simple-list-row notification-row" key={item.id}><span className="list-icon notif-announcement"><i className="bi bi-bell" /></span><div><strong>{item.title}</strong><small>{notificationCategory(item.category)} · {item.date || formatDate(item.createdAt)}</small></div>{!readIds.includes(item.id) && <span className="unread-label">Unread</span>}</div>)}</div> : <EmptyState icon="bell" title="No notifications yet" text="Important campus updates will appear here." />}</section></div>
    <section className="content-card student-attendance-card"><div className="section-heading"><h2>Subject-wise attendance</h2><strong>{attendanceLoading ? 'Loading…' : average === null ? 'No attendance' : `Average ${average}%`}</strong></div>{attendanceLoading ? <Loading /> : attendance.length ? <div className="table-responsive"><table className="table portal-table"><thead><tr><th>SUBJECT / CLASS</th><th>ATTENDED</th><th>TOTAL CLASSES</th><th>ATTENDANCE</th></tr></thead><tbody>{attendance.map((item) => <tr key={item.id}><td><strong>{item.subject}</strong>{item.isDemo && !item.isLocalPreview && <small className="demo-record-label">Demonstration data</small>}</td><td>{item.attendedClasses}</td><td>{item.totalClasses}</td><td>{attendancePercentage(item) ?? '—'}%</td></tr>)}</tbody></table></div> : <EmptyState icon="calendar2-check" title="No attendance records" text="Your attendance details will appear here when published." />}</section>
  </div>;
}

function PasswordSecurityCard() {
  const [password, setPassword] = useState({ currentPassword: '', password: '', confirm: '' });
  const [error, setError] = useState('');
  const [passwordMessage, setPasswordMessage] = useState('');

  const changePassword = async (event) => {
    event.preventDefault();
    setError('');
    setPasswordMessage('');
    if (password.password !== password.confirm) {
      setError('Your new passwords do not match.');
      return;
    }
    if (!auth.currentUser?.email) {
      setError('Your signed-in account does not have an email address.');
      return;
    }
    try {
      const credential = EmailAuthProvider.credential(auth.currentUser.email, password.currentPassword);
      await reauthenticateWithCredential(auth.currentUser, credential);
      await updatePassword(auth.currentUser, password.password);
      setPasswordMessage('Your password has been updated.');
      setPassword({ currentPassword: '', password: '', confirm: '' });
    } catch (passwordError) {
      setError(messageOf(passwordError));
    }
  };

  return <section className="content-card password-card"><div className="profile-card-heading"><span className="card-heading-icon"><i className="bi bi-shield-lock" /></span><div><h2>Password & security</h2><p>Choose a strong password that you don't use elsewhere.</p></div></div><Notice kind="danger">{error}</Notice><Notice>{passwordMessage}</Notice><form onSubmit={changePassword} className="portal-form"><div className="form-grid"><div><label className="form-label">Current password</label><input className="form-control" type="password" autoComplete="current-password" required value={password.currentPassword} onChange={(event) => setPassword({ ...password, currentPassword: event.target.value })} /></div><div><label className="form-label">New password</label><input className="form-control" type="password" autoComplete="new-password" minLength="8" required value={password.password} onChange={(event) => setPassword({ ...password, password: event.target.value })} /></div><div><label className="form-label">Confirm new password</label><input className="form-control" type="password" autoComplete="new-password" minLength="8" required value={password.confirm} onChange={(event) => setPassword({ ...password, confirm: event.target.value })} /></div></div><div className="form-action-row"><span>At least 8 characters</span><button className="btn btn-outline-primary">Update password</button></div></form></section>;
}

export function ProfilePage() {
  const { user, setUser } = useAuth();
  const { student, setStudent, error, setError, loading } = useStudentProfile();
  const [notice, setNotice] = useState('');
  const [photo, setPhoto] = useState('');
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    let objectUrl;
    if (!student?.profilePicturePath) {
      setPhoto('');
      return undefined;
    }
    getBlob(ref(storage, student.profilePicturePath))
      .then((blob) => {
        objectUrl = URL.createObjectURL(blob);
        setPhoto(objectUrl);
      })
      .catch((photoError) => setError(messageOf(photoError)));
    return () => {
      if (objectUrl) URL.revokeObjectURL(objectUrl);
    };
  }, [student?.profilePicturePath, setError]);

  const update = (key) => (event) => setStudent({ ...student, [key]: event.target.value });

  const submitProfile = async (event) => {
    event.preventDefault();
    setSaving(true);
    setError('');
    setNotice('');
    try {
      const values = {
        name: student.name.trim(),
        phone: student.phone.trim(),
        address: student.address.trim(),
        updatedAt: serverTimestamp()
      };
      await updateDoc(doc(db, 'users', user.uid), values);
      setUser((current) => ({ ...current, ...values }));
      setNotice('Your profile was updated.');
    } catch (saveError) {
      setError(messageOf(saveError));
    } finally {
      setSaving(false);
    }
  };

  const uploadPicture = async (event) => {
    const file = event.target.files?.[0];
    if (!file) return;
    event.target.value = '';
    if (!['image/jpeg', 'image/png', 'image/webp'].includes(file.type) || file.size >= 3 * 1024 * 1024) {
      setError('Choose a JPG, PNG or WebP image smaller than 3 MB.');
      return;
    }
    setError('');
    setNotice('');
    const previousPath = student.profilePicturePath;
    const extension = file.type.split('/')[1].replace('jpeg', 'jpg');
    const path = `studentProfiles/${user.uid}/profile-${Date.now()}.${extension}`;
    try {
      await uploadBytes(ref(storage, path), file, { contentType: file.type });
      await updateDoc(doc(db, 'users', user.uid), {
        profilePicturePath: path,
        updatedAt: serverTimestamp()
      });
      setNotice('Your profile photo was updated.');
      if (previousPath) {
        try {
          await deleteObject(ref(storage, previousPath));
        } catch (cleanupError) {
          setError(`Photo updated, but the previous photo could not be removed: ${messageOf(cleanupError)}`);
        }
      }
    } catch (uploadError) {
      setError(messageOf(uploadError));
    }
  };

  if (loading || !student) return <><Notice kind="danger">{error}</Notice>{loading && <Loading />}</>;
  return <><PageTitle eyebrow="YOUR ACCOUNT" title="My profile" description="Your personal and academic information, all in one place." action={<StatusBadge status={student.registrationStatus} />} /><Notice kind="danger">{error}</Notice><Notice>{notice}</Notice><div className="profile-layout"><div className="profile-main-column"><section className="content-card profile-card"><div className="profile-card-heading"><span className="card-heading-icon"><i className="bi bi-person-vcard" /></span><div><h2>Personal information</h2><p>Update your contact details and profile photo.</p></div></div><div className="profile-avatar-row"><div className="profile-avatar">{photo ? <img src={photo} alt="Your profile" /> : <span>{student.name?.slice(0, 1).toUpperCase() || 'S'}</span>}</div><div><strong>Your profile photo</strong><small>JPG, PNG or WebP. Maximum file size 3 MB.</small><label className="btn btn-outline-primary btn-sm upload-trigger"><i className="bi bi-camera" /> Choose photo<input type="file" accept="image/jpeg,image/png,image/webp" onChange={uploadPicture} /></label></div></div><form onSubmit={submitProfile} className="portal-form profile-form"><div className="form-grid"><div><label className="form-label">Full name</label><input className="form-control" maxLength="100" required value={student.name || ''} onChange={update('name')} /></div><div><label className="form-label">Email address</label><input className="form-control" disabled value={student.email || user.email || ''} /><small className="form-hint">Email address cannot be changed here.</small></div><div><label className="form-label">Phone number</label><input className="form-control" type="tel" required value={student.phone || ''} onChange={update('phone')} /></div><div><label className="form-label">Date of birth</label><input className="form-control" disabled value={student.dateOfBirth || ''} /></div><div><label className="form-label">Gender</label><input className="form-control" disabled value={student.gender || ''} /></div><div className="field-span-2"><label className="form-label">Home address</label><textarea className="form-control" rows="3" maxLength="500" required value={student.address || ''} onChange={update('address')} /></div></div><div className="form-action-row"><span><i className="bi bi-info-circle" /> Academic details are managed by student services.</span><button className="btn btn-primary" disabled={saving}>{saving ? 'Saving…' : 'Save changes'} <i className="bi bi-check2" /></button></div></form></section>
      <PasswordSecurityCard /></div>
      <aside className="profile-side-column"><section className="content-card profile-academic"><div className="eyebrow">ACADEMIC DETAILS</div><h2>Your studies</h2><div className="detail-list">{[['College', 'SRKR Engineering College'], ['Student ID', student.studentId], ['Department', student.department], ['Course', student.course], ['Academic year', student.academicYear], ['Current semester', `Semester ${student.semester || '—'}`], ['Registration date', formatDate(student.registrationDate || student.createdAt)]].map(([label, value]) => <div key={label}><small>{label}</small><strong>{value || 'Not provided'}</strong></div>)}</div></section><div className="profile-tip"><i className="bi bi-lightbulb" /><div><strong>Keep it up to date</strong><p>Accurate contact information helps us send important campus updates your way.</p></div></div></aside></div></>;
}

export function RecordsPage() {
  const { user } = useAuth();
  const { student, error: profileError, loading: profileLoading } = useStudentProfile();
  const { rows: storedRecords, loading } = useStudentRows('academicRecords', user.uid, true);
  const records = rowsWithLocalPreview('academicRecords', storedRecords);
  const groupedRecords = records.reduce((groups, record) => {
    const semester = record.semester || student?.semester;
    const label = semester ? `Semester ${semester}` : 'Semester not specified';
    groups[label] = [...(groups[label] || []), record];
    return groups;
  }, {});
  const semesterGroups = Object.entries(groupedRecords).sort((left, right) => {
    const leftNumber = Number(left[0].replace(/\D/g, '')) || 0;
    const rightNumber = Number(right[0].replace(/\D/g, '')) || 0;
    return leftNumber - rightNumber;
  });
  const overallAverage = academicAverage(records);
  const marksTotal = sumMarks(records);
  const possibleMarksTotal = sumPossibleMarks(records);

  const downloadReport = () => {
    const document = new jsPDF();
    document.setFontSize(18);
    document.text('SRKR Engineering College — Academic Report', 14, 18);
    document.setFontSize(10);
    document.text(`Generated ${new Date().toLocaleDateString()}`, 14, 25);
    if (records.some((record) => record.isLocalPreview)) {
      document.text('SAMPLE DATA — NOT OFFICIAL RESULTS', 14, 31);
    }
    autoTable(document, {
      startY: records.some((record) => record.isLocalPreview) ? 38 : 32,
      head: [['Semester', 'Subject', 'Subject Code', 'Assignment', 'Internal', 'External', 'Total', 'Grade']],
      body: records.map((record) => [
        record.semester ? `Semester ${record.semester}` : `Semester ${student?.semester || '—'}`,
        record.subject, record.subjectCode, record.assignmentMarks, record.internalMarks,
        record.externalMarks, `${record.totalMarks}/${record.maxMarks || 300}`, record.grade
      ]),
      styles: { fontSize: 8 },
      headStyles: { fillColor: [20, 45, 78] }
    });
    document.save('academic-progress-report.pdf');
  };

  if (loading || profileLoading) return <Loading />;
  return <><PageTitle eyebrow="YOUR PROGRESS" title="Academic records" description="Your subject-wise results published by SRKR Engineering College." action={records.length > 0 && <button className="btn btn-outline-primary" onClick={downloadReport}><i className="bi bi-download" /> Download PDF</button>} /><Notice kind="danger">{profileError}</Notice>
    {records.length === 0 ? !profileError && <section className="content-card"><EmptyState icon="journal-bookmark" title="No records published yet" text="Your academic results will appear here once they have been published by student services." /></section> : <>{records.some((record) => record.isDemo && !record.isLocalPreview) && <div className="demo-data-banner"><i className="bi bi-info-circle" /><span><strong>Demonstration results</strong> — these marks are not official and are for demonstration only.</span></div>}<div className="academic-result-summary"><article className="content-card"><small>TOTAL MARKS</small><strong>{marksTotal} / {possibleMarksTotal}</strong></article><article className="content-card"><small>AVERAGE MARKS</small><strong>{overallAverage === null ? '—' : `${overallAverage}%`}</strong></article><article className="content-card"><small>SUBJECTS RECORDED</small><strong>{records.length}</strong></article></div>{semesterGroups.map(([semester, semesterRecords]) => <section className="content-card semester-card" key={semester}><SectionHeading title={semester} /><div className="table-responsive"><table className="table portal-table"><thead><tr><th>SUBJECT</th><th>SUBJECT CODE</th><th>ASSIGNMENT</th><th>INTERNAL</th><th>EXTERNAL</th><th>TOTAL</th><th>GRADE</th></tr></thead><tbody>{semesterRecords.map((record) => <tr key={record.id}><td><strong>{record.subject}</strong>{record.isDemo && !record.isLocalPreview && <small className="demo-record-label">Demonstration data</small>}</td><td>{record.subjectCode}</td><td>{record.assignmentMarks} / {record.assignmentMax ?? 100}</td><td>{record.internalMarks} / {record.internalMax ?? 100}</td><td>{record.externalMarks} / {record.externalMax ?? 100}</td><td>{record.totalMarks} / {record.maxMarks || 300}</td><td><span className="grade-pill">{record.grade || '—'}</span></td></tr>)}</tbody></table></div></section>)}</>}
  </>;
}

export function AttendancePage() {
  const { user } = useAuth();
  const { rows: storedAttendance, loading } = useStudentRows('attendance', user.uid);
  const attendance = rowsWithLocalPreview('attendance', storedAttendance);
  const attended = attendance.reduce((sum, record) => sum + Number(record.attendedClasses || 0), 0);
  const total = attendance.reduce((sum, record) => sum + Number(record.totalClasses || 0), 0);
  const average = attendanceAverage(attendance);

  return <>
    <PageTitle eyebrow="YOUR PROGRESS" title="Attendance" description="Review your overall and subject-wise attendance records." />
    {loading ? <Loading /> : attendance.length === 0
      ? <section className="content-card"><EmptyState icon="calendar2-check" title="No attendance records yet" text="Attendance details will appear here when published by student services." /></section>
      : <>
        {attendance.some((record) => record.isDemo && !record.isLocalPreview) && <div className="demo-data-banner"><i className="bi bi-info-circle" /><span><strong>Demonstration attendance</strong> — these records are examples, not official attendance.</span></div>}
        <div className="metric-grid attendance-summary-grid">
          <article className="metric-card"><span className="metric-caption">OVERALL ATTENDANCE</span><strong className="metric-value">{average}%</strong><span className="metric-label">Weighted by classes conducted</span></article>
          <article className="metric-card"><span className="metric-caption">CLASSES ATTENDED</span><strong className="metric-value">{attended}</strong><span className="metric-label">Across all recorded subjects</span></article>
          <article className="metric-card"><span className="metric-caption">TOTAL CLASSES</span><strong className="metric-value">{total}</strong><span className="metric-label">Across all recorded subjects</span></article>
        </div>
        <section className="content-card attendance-records-card">
          <SectionHeading title="Subject-wise attendance" />
          <div className="table-responsive">
            <table className="table portal-table">
              <thead><tr><th>SUBJECT / CLASS</th><th>TOTAL CLASSES</th><th>ATTENDED</th><th>ATTENDANCE</th><th>STATUS</th></tr></thead>
              <tbody>{attendance.map((record) => {
                const percentage = attendancePercentage(record);
                return <tr key={record.id}>
                  <td><strong>{record.subject}</strong>{record.isDemo && !record.isLocalPreview && <small className="demo-record-label">Demonstration data</small>}</td>
                  <td>{record.totalClasses}</td>
                  <td>{record.attendedClasses}</td>
                  <td><div className="attendance-value">{percentage === null ? '—' : `${percentage}%`}<div className="attendance-progress" role="progressbar" aria-label={`${record.subject} attendance`} aria-valuenow={percentage ?? 0} aria-valuemin="0" aria-valuemax="100"><span style={{ width: `${Math.min(100, percentage || 0)}%` }} /></div></div></td>
                  <td><span className={`attendance-status ${percentage !== null && percentage >= 75 ? 'attendance-good' : 'attendance-low'}`}>{percentage !== null && percentage >= 75 ? 'On track' : 'Below 75%'}</span></td>
                </tr>;
              })}</tbody>
            </table>
          </div>
        </section>
      </>
    }
  </>;
}

export function RegistrationStatusPage() {
  const { student, error, loading } = useStudentProfile();
  const status = student?.registrationStatus || 'pending';
  const messages = {
    pending: 'Your registration is waiting for admin approval.',
    approved: 'Your registration has been approved.',
    rejected: 'Your registration was rejected.'
  };

  if (loading) return <Loading />;
  if (!student) return <><PageTitle eyebrow="YOUR ACCOUNT" title="Registration status" /><Notice kind="danger">{error || 'Your registration profile could not be loaded.'}</Notice></>;

  return <><PageTitle eyebrow="YOUR ACCOUNT" title="Registration status" description="Track the latest status of your student registration." action={<StatusBadge status={status} />} /><Notice kind="danger">{error}</Notice><section className="content-card registration-status-card"><span className={`registration-status-icon status-${status}`}><i className={`bi bi-${status === 'approved' ? 'check2-circle' : status === 'rejected' ? 'x-circle' : 'hourglass-split'}`} /></span><div className="registration-status-copy"><span className="eyebrow">CURRENT STATUS</span><h2>{status[0].toUpperCase() + status.slice(1)}</h2><p>{messages[status] || messages.pending}</p>{status === 'rejected' && student.rejectionReason && <div className="rejection-reason"><strong>Admin remarks</strong><p>{student.rejectionReason}</p></div>}</div><div className="registration-details"><div><small>Student ID</small><strong>{student.studentId || '—'}</strong></div><div><small>Registration date</small><strong>{formatDate(student.registrationDate || student.createdAt)}</strong></div><div><small>Department</small><strong>{student.department || '—'}</strong></div><div><small>Course</small><strong>{student.course || '—'}</strong></div></div></section></>;
}

export function NotificationsPage() {
  const { user } = useAuth();
  const { student, error: profileError, loading: profileLoading } = useStudentProfile();
  const { rows: allNotifications, loading } = useStudentNotifications(user.uid);
  const { readIds, loading: readsLoading } = useNotificationReads(user.uid);
  const [savingId, setSavingId] = useState('');
  const [actionError, setActionError] = useState('');
  const notifications = rowsWithLocalPreview('notifications', student
    ? allNotifications.filter((item) => isForStudent(item, { ...student, uid: user.uid }))
    : []);

  const markRead = async (item) => {
    if (item.isLocalPreview) return;
    setSavingId(item.id);
    setActionError('');
    try {
      await setDoc(doc(db, 'users', user.uid, 'notificationReads', item.id), { readAt: serverTimestamp() });
    } catch (writeError) {
      setActionError(reportWriteError('notificationReads', writeError));
    } finally {
      setSavingId('');
    }
  };

  return <><PageTitle eyebrow="CAMPUS UPDATES" title="Notifications" description="Announcements and important updates from SRKR Engineering College." /><Notice kind="danger">{profileError || actionError}</Notice>{loading || readsLoading || profileLoading ? <Loading /> : notifications.length === 0 ? !profileError && <section className="content-card"><EmptyState icon="bell" title="No notifications yet" text="Registration updates and campus announcements will appear here." /></section> : <>{notifications.some((item) => item.isDemo && !item.isLocalPreview) && <div className="demo-data-banner"><i className="bi bi-info-circle" /><span><strong>Demonstration announcements</strong> — these are example messages, not official college notices.</span></div>}<section className="content-card notification-card"><div className="notification-toolbar"><span>{notifications.length} updates</span><span>{notifications.filter((item) => !readIds.includes(item.id)).length} unread</span></div><div className="notification-list">{notifications.map((item) => {
    const isRead = readIds.includes(item.id);
    return <article key={item.id} className={`notification-item ${isRead ? 'is-read' : 'is-unread'}`}><span className={`notification-type-icon notif-${item.category || 'general'}`}><i className="bi bi-bell" /></span><div className="notification-copy"><strong>{item.title}</strong>{item.isDemo && !item.isLocalPreview && <small className="demo-record-label">Demonstration announcement</small>}<p>{item.message}</p><small>{notificationCategory(item.category)} · {item.date || formatDate(item.createdAt)}</small></div><div className="notification-actions">{!isRead && !item.isLocalPreview && <span className="unread-label">Unread</span>}{!isRead && !item.isLocalPreview && <button className="btn btn-outline-primary btn-sm" disabled={savingId === item.id} onClick={() => markRead(item)}>{savingId === item.id ? 'Saving…' : 'Mark as read'}</button>}</div></article>;
  })}</div></section></>}</>;
}

export function SettingsPage() {
  const { user } = useAuth();
  const { student, error, loading } = useStudentProfile();

  if (loading) return <Loading />;
  return <><PageTitle eyebrow="YOUR ACCOUNT" title="Settings" description="Manage your account security and review your account information." /><Notice kind="danger">{error}</Notice><div className="settings-layout"><section className="content-card settings-account-card"><div className="profile-card-heading"><span className="card-heading-icon"><i className="bi bi-person-gear" /></span><div><h2>Account information</h2><p>Your student account details and access.</p></div></div><div className="detail-list">{[['Account email', student?.email || user.email], ['Student ID', student?.studentId], ['Account type', 'Student'], ['College', 'SRKR Engineering College']].map(([label, value]) => <div key={label}><small>{label}</small><strong>{value || '—'}</strong></div>)}</div><Link className="btn btn-outline-primary" to="/profile"><i className="bi bi-pencil-square" /> Edit permitted profile details</Link></section><PasswordSecurityCard /></div></>;
}

export function TimetablePage() {
  const { user } = useAuth();
  const { student, error: profileError, loading: profileLoading } = useStudentProfile();
  const { rows, loading } = useStudentTimetable(user.uid);
  const weekdays = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'];
  const matchingRows = rows.filter((item) => (!item.studentUid || item.studentUid === user.uid)
    && (!item.semester || !student?.semester || String(item.semester) === String(student.semester))
    && (!item.department || item.department === student?.department)
    && (!item.course || item.course === student?.course)
    && (!item.academicYear || item.academicYear === student?.academicYear));
  const timetable = rowsWithLocalPreview('timetable', matchingRows)
    .sort((left, right) => weekdays.indexOf(left.day) - weekdays.indexOf(right.day)
      || String(left.startTime || '').localeCompare(String(right.startTime || '')));

  return <><PageTitle eyebrow="YOUR STUDIES" title="Timetable" description="Your weekly class schedule published by student services." /><Notice kind="danger">{profileError}</Notice>{profileLoading || loading ? <Loading /> : timetable.length === 0 ? <section className="content-card"><EmptyState icon="calendar-week" title="Timetable is not available yet" text="Your weekly class schedule will appear here when it has been published." /></section> : <>{timetable.some((item) => item.isDemo && !item.isLocalPreview) && <div className="demo-data-banner"><i className="bi bi-info-circle" /><span><strong>Demonstration timetable</strong> — the faculty and classroom details below are examples.</span></div>}<section className="content-card timetable-card"><div className="table-responsive"><table className="table portal-table"><thead><tr><th>DAY</th><th>SUBJECT</th><th>FACULTY</th><th>CLASS TIME</th><th>CLASSROOM</th></tr></thead><tbody>{timetable.map((item) => <tr key={item.id}><td><strong>{weekdays.includes(item.day) ? item.day : item.day || '—'}</strong></td><td>{item.subject || '—'}</td><td>{item.faculty || '—'}</td><td>{formatTime(item.startTime)}–{formatTime(item.endTime)}</td><td>{item.classroom || '—'}</td></tr>)}</tbody></table></div></section></>}</>;
}
