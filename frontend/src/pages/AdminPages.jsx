import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { getApps, initializeApp } from 'firebase/app';
import {
  createUserWithEmailAndPassword,
  deleteUser,
  getAuth,
  sendPasswordResetEmail,
  signOut as signOutSecondary
} from 'firebase/auth';
import {
  addDoc,
  collection,
  deleteField,
  deleteDoc,
  doc,
  getDoc,
  onSnapshot,
  orderBy,
  query,
  runTransaction,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  writeBatch
} from 'firebase/firestore';
import { httpsCallable } from 'firebase/functions';
import { jsPDF } from 'jspdf';
import autoTable from 'jspdf-autotable';
import { EmptyState, Loading, Notice, PageTitle, SectionHeading, StatusBadge } from '../components/Ui';
import { auth, db, functions } from '../firebase/config';
import { useDemoAdmin } from '../context/DemoAdminContext';
import { useAuth } from '../context/AuthContext';
import {
  DemoAcademicManagementPage,
  DemoAdminDashboardPage,
  DemoApprovalsPage,
  DemoReportsPage,
  DemoStudentsPage
} from './DemoAdminPages';
import {
  FirebaseRegistrationApprovalsPage,
  FirebaseStudentDirectoryPage
} from './AdminStudentPages';

const blankStudent = {
  name: '', email: '', phone: '', dateOfBirth: '', gender: '', department: '',
  course: '', academicYear: '', semester: '', address: ''
};
const blankTimetable = {
  day: 'Monday', subject: '', faculty: '', startTime: '', endTime: '',
  classroom: '', department: '', course: '', academicYear: '', semester: '', studentUid: ''
};
const blankRecordForm = {
  subject: '', subjectCode: '', assignmentMarks: '', assignmentMax: 100,
  internalMarks: '', internalMax: 100, externalMarks: '', externalMax: 100, semester: '1'
};
const defaultGrades = { A: 90, B: 80, C: 70, D: 60 };
const defaultSubjects = [
  { subject: 'Java Programming', subjectCode: 'JAVA101' },
  { subject: 'Database Management Systems', subjectCode: 'DBMS201' },
  { subject: 'DBMS', subjectCode: 'DBMS201' },
  { subject: 'Machine Learning', subjectCode: 'ML301' },
  { subject: 'Computer Networks', subjectCode: 'CN202' }
];
const demonstrationSubjects = [
  { subject: 'Java Programming', subjectCode: 'JAVA101', assignmentMarks: 9, assignmentMax: 10, internalMarks: 24, internalMax: 25, externalMarks: 55, externalMax: 65, attendedClasses: 36, totalClasses: 40 },
  { subject: 'DBMS', subjectCode: 'DBMS201', assignmentMarks: 8, assignmentMax: 10, internalMarks: 23, internalMax: 25, externalMarks: 52, externalMax: 65, attendedClasses: 34, totalClasses: 40 },
  { subject: 'Machine Learning', subjectCode: 'ML301', assignmentMarks: 10, assignmentMax: 10, internalMarks: 25, internalMax: 25, externalMarks: 58, externalMax: 65, attendedClasses: 35, totalClasses: 40 },
  { subject: 'Computer Networks', subjectCode: 'CN202', assignmentMarks: 9, assignmentMax: 10, internalMarks: 22, internalMax: 25, externalMarks: 50, externalMax: 65, attendedClasses: 32, totalClasses: 40 }
];
const demonstrationAnnouncements = [
  { id: 'welcome', title: 'Welcome to Student Portal', category: 'general', message: 'Welcome to the SRKR Engineering College Student Portal. You can view your academic records, attendance and important announcements here.' },
  { id: 'internal-examinations', title: 'Internal Examinations', category: 'examination', message: 'Students are advised to check their academic preparation and follow the examination schedule announced by the college.' },
  { id: 'attendance-update', title: 'Attendance Update', category: 'academic', message: 'Please regularly monitor your attendance percentage for all subjects.' },
  { id: 'academic-records', title: 'Academic Records', category: 'results', message: 'Check your academic records section for available subject-wise marks.' }
];
const demonstrationTimetable = [
  ['Monday', '09:00', '10:00', 'JAVA101', 'Arjun Rao', 'A101'],
  ['Monday', '10:00', '11:00', 'DBMS201', 'Maya Reddy', 'A102'],
  ['Tuesday', '09:00', '10:00', 'ML301', 'Kiran Sharma', 'B201'],
  ['Tuesday', '10:00', '11:00', 'CN202', 'Nisha Kumar', 'B202'],
  ['Wednesday', '09:00', '10:00', 'DBMS201', 'Maya Reddy', 'A102'],
  ['Wednesday', '10:00', '11:00', 'JAVA101', 'Arjun Rao', 'A101'],
  ['Thursday', '09:00', '10:00', 'CN202', 'Nisha Kumar', 'B202'],
  ['Thursday', '10:00', '11:00', 'ML301', 'Kiran Sharma', 'B201'],
  ['Friday', '09:00', '10:00', 'JAVA101', 'Arjun Rao', 'A101'],
  ['Friday', '10:00', '11:00', 'DBMS201', 'Maya Reddy', 'A102'],
  ['Saturday', '09:00', '10:00', 'ML301', 'Kiran Sharma', 'B201'],
  ['Saturday', '10:00', '11:00', 'CN202', 'Nisha Kumar', 'B202']
];

function messageOf(error) {
  return error?.message || 'Something went wrong. Please try again.';
}

function toRows(snapshot) {
  return snapshot.docs.map((item) => ({ id: item.id, ...item.data() }));
}

function matchesSubject(record, subject) {
  const normalize = (value) => String(value || '').trim().toLowerCase();
  const recordCode = normalize(record.subjectCode);
  const subjectCode = normalize(subject.subjectCode);
  const recordName = normalize(record.subject);
  const subjectName = normalize(subject.subject);
  return Boolean((recordCode && subjectCode && recordCode === subjectCode)
    || (recordName && subjectName && recordName === subjectName));
}

function displayDate(value) {
  const date = value?.toDate ? value.toDate() : value ? new Date(value) : null;
  return date && !Number.isNaN(date.getTime()) ? date.toLocaleDateString() : '—';
}

function useStudents() {
  const [students, setStudents] = useState([]);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(true);

  useEffect(() => onSnapshot(
    query(collection(db, 'users'), where('role', '==', 'student')),
    (snapshot) => {
      setStudents(toRows(snapshot).sort((a, b) => {
        const left = a.createdAt?.toMillis?.() || 0;
        const right = b.createdAt?.toMillis?.() || 0;
        return right - left;
      }));
      setError('');
      setLoading(false);
    },
    (snapshotError) => {
      setError(messageOf(snapshotError));
      setLoading(false);
    }
  ), []);

  return { students, error, setError, loading };
}

function downloadBlob(blob, filename) {
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = filename;
  anchor.click();
  URL.revokeObjectURL(url);
}

function csvCell(value) {
  return `"${String(value ?? '').replaceAll('"', '""')}"`;
}

function makeTemporaryPassword() {
  const bytes = crypto.getRandomValues(new Uint8Array(24));
  return `${Array.from(bytes, (byte) => byte.toString(16).padStart(2, '0')).join('')}aA1!`;
}

function getProvisioningAuth() {
  const existing = getApps().find((app) => app.name === 'student-account-provisioning');
  const app = existing || initializeApp(auth.app.options, 'student-account-provisioning');
  return getAuth(app);
}

function FirebaseAdminDashboardPage() {
  const { students, error, loading } = useStudents();
  const stats = useMemo(() => {
    const result = { total: students.length, approved: 0, pending: 0, rejected: 0 };
    const departments = new Map();
    students.forEach((student) => {
      if (student.registrationStatus in result) result[student.registrationStatus] += 1;
      const department = student.department || 'Unassigned';
      departments.set(department, (departments.get(department) || 0) + 1);
    });
    return {
      ...result,
      departments: [...departments].map(([_id, count]) => ({ _id, count }))
        .sort((a, b) => b.count - a.count),
      recent: students.slice(0, 5)
    };
  }, [students]);
  const maxDepartment = Math.max(1, ...stats.departments.map((item) => item.count));

  if (loading) return <Loading label="Loading administration overview…" />;
  return <><Notice kind="danger">{error}</Notice><PageTitle eyebrow="ADMINISTRATION" title="Good morning, admin." description="Here’s what’s happening across your student community today." action={<Link className="btn btn-primary" to="/admin/students"><i className="bi bi-person-plus" /> Manage students</Link>} />
    <div className="metric-grid admin-metrics">
      {[
        ['ALL STUDENTS', stats.total, 'Registered accounts', 'people', 'metric-blue'],
        ['APPROVED', stats.approved, 'Active registrations', 'person-check', 'metric-green'],
        ['NEEDS REVIEW', stats.pending, 'Pending applications', 'hourglass-split', 'metric-gold'],
        ['NOT APPROVED', stats.rejected, 'Rejected registrations', 'person-x', 'metric-red']
      ].map(([caption, count, label, icon, color]) => <article className="metric-card" key={caption}><div className="metric-top"><span className={`metric-icon ${color}`}><i className={`bi bi-${icon}`} /></span><span className="metric-caption">{caption}</span></div><strong className="metric-value">{count}</strong><span className="metric-label">{label}</span>{caption === 'NEEDS REVIEW' && <Link className="metric-link" to="/admin/approvals">Review applications <i className="bi bi-arrow-up-right" /></Link>}</article>)}
    </div>
    <div className="dashboard-lower admin-dashboard-lower"><section className="content-card"><SectionHeading title="Students by department" link="Directory" to="/admin/students" />{stats.departments.length ? <div className="department-chart">{stats.departments.map((item) => <div className="department-bar-row" key={item._id}><div className="department-bar-label"><span>{item._id}</span><strong>{item.count}</strong></div><div className="department-bar-track"><span style={{ width: `${Math.max(4, item.count / maxDepartment * 100)}%` }} /></div></div>)}</div> : <EmptyState icon="bar-chart" title="No student data yet" text="Department counts will appear as students register." />}</section>
      <section className="content-card"><SectionHeading title="Recently registered" link="View directory" to="/admin/students" />{stats.recent.length ? <div className="simple-list">{stats.recent.map((student) => <div className="simple-list-row" key={student.id}><span className="student-mini-avatar">{student.name?.slice(0, 1).toUpperCase() || 'S'}</span><div><strong>{student.name}</strong><small>{student.studentId} · {student.department}</small></div><StatusBadge status={student.registrationStatus} /></div>)}</div> : <EmptyState icon="people" title="No students yet" text="New registrations will show up here." />}</section></div>
  </>;
}

function FirebaseStudentsPage({ pendingOnly = false }) {
  const { students, error: loadError, loading } = useStudents();
  const [search, setSearch] = useState('');
  const [department, setDepartment] = useState('');
  const [status, setStatus] = useState(pendingOnly ? 'pending' : '');
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [showForm, setShowForm] = useState(false);
  const [form, setForm] = useState(blankStudent);
  const [saving, setSaving] = useState(false);
  const [selected, setSelected] = useState(null);
  const [editing, setEditing] = useState(null);
  const [editForm, setEditForm] = useState(null);
  const [updating, setUpdating] = useState(false);
  const departments = useMemo(
    () => [...new Set(students.map((student) => student.department).filter(Boolean))].sort(),
    [students]
  );
  const filtered = useMemo(() => {
    const term = search.trim().toLowerCase();
    return students.filter((student) => {
      const matchesSearch = !term || student.name?.toLowerCase().includes(term)
        || student.studentId?.toLowerCase().includes(term);
      return matchesSearch && (!department || student.department === department)
        && (!status || student.registrationStatus === status);
    });
  }, [students, search, department, status]);

  useEffect(() => {
    if (loadError) setError(loadError);
  }, [loadError]);

  const updateStatus = async (student, registrationStatus) => {
    setError('');
    setNotice('');
    try {
      await updateDoc(doc(db, 'users', student.id), {
        registrationStatus,
        updatedAt: serverTimestamp()
      });
      setNotice(`${student.name}’s registration was ${registrationStatus}.`);
    } catch (requestError) {
      setError(messageOf(requestError));
    }
  };

  const removeStudent = async (student) => {
    if (!window.confirm(`Permanently remove ${student.name}, their Firebase account, and portal records? This cannot be undone.`)) return;
    setError('');
    setNotice('');
    try {
      const removeStudentAccount = httpsCallable(functions, 'removeStudent');
      await removeStudentAccount({ uid: student.id });
      setNotice(`${student.name} and their student records were removed.`);
    } catch (requestError) {
      setError(messageOf(requestError));
    }
  };

  const createStudent = async (event) => {
    event.preventDefault();
    setSaving(true);
    setError('');
    setNotice('');
    const provisioningAuth = getProvisioningAuth();
    let account = null;
    let profileSaved = false;
    const email = form.email.trim().toLowerCase();
    try {
      const result = await createUserWithEmailAndPassword(
        provisioningAuth,
        email,
        makeTemporaryPassword()
      );
      account = result.user;
      const studentData = {
        ...form,
        name: form.name.trim(),
        email,
        phone: form.phone.trim(),
        address: form.address.trim(),
        department: form.department.trim(),
        course: form.course.trim(),
        academicYear: form.academicYear.trim(),
        semester: Number(form.semester),
        studentId: `STU-${account.uid.slice(0, 8).toUpperCase()}`,
        role: 'student',
        registrationStatus: 'pending',
        createdAt: serverTimestamp()
      };
      await setDoc(doc(db, 'users', account.uid), studentData);
      profileSaved = true;
      setForm(blankStudent);
      setShowForm(false);
      try {
        await sendPasswordResetEmail(provisioningAuth, email);
        setNotice(`Student record created. A password setup email was sent to ${email}.`);
      } catch (emailError) {
        setError(`Student record created, but the password setup email failed: ${messageOf(emailError)}`);
      }
    } catch (requestError) {
      if (account && !profileSaved) await deleteUser(account);
      setError(messageOf(requestError));
    } finally {
      if (provisioningAuth.currentUser) await signOutSecondary(provisioningAuth);
      setSaving(false);
    }
  };

  const beginEdit = (student) => {
    setEditForm({
      name: student.name || '',
      phone: student.phone || '',
      dateOfBirth: student.dateOfBirth || '',
      gender: student.gender || '',
      department: student.department || '',
      course: student.course || '',
      academicYear: student.academicYear || '',
      semester: String(student.semester || ''),
      address: student.address || ''
    });
    setEditing(student);
    setSelected(null);
  };

  const saveStudent = async (event) => {
    event.preventDefault();
    setUpdating(true);
    setError('');
    setNotice('');
    try {
      await updateDoc(doc(db, 'users', editing.id), {
        ...editForm,
        semester: Number(editForm.semester),
        updatedAt: serverTimestamp()
      });
      setNotice(`${editForm.name}’s profile was updated.`);
      setEditing(null);
    } catch (requestError) {
      setError(messageOf(requestError));
    } finally {
      setUpdating(false);
    }
  };

  const updateForm = (key) => (event) => setForm({ ...form, [key]: event.target.value });
  const updateEditForm = (key) => (event) => setEditForm({ ...editForm, [key]: event.target.value });

  return <><PageTitle eyebrow={pendingOnly ? 'REGISTRATION REVIEW' : 'STUDENT SERVICES'} title={pendingOnly ? 'Registration approvals' : 'Student directory'} description={pendingOnly ? 'Review new applications and keep students informed of your decision.' : 'Find and manage student profiles, registration status and academic details.'} action={!pendingOnly && <button className="btn btn-primary" onClick={() => setShowForm(true)}><i className="bi bi-person-plus" /> Add student</button>} /><Notice kind="danger">{error}</Notice><Notice>{notice}</Notice>
    <section className="content-card directory-card"><div className="directory-toolbar"><div className="search-field"><i className="bi bi-search" /><input value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Search name or student ID…" aria-label="Search students" /></div><select className="form-select filter-select" value={department} onChange={(event) => setDepartment(event.target.value)}><option value="">All departments</option>{departments.map((item) => <option key={item}>{item}</option>)}</select><select className="form-select filter-select" value={status} onChange={(event) => setStatus(event.target.value)}><option value="">All statuses</option><option value="pending">Pending</option><option value="approved">Approved</option><option value="rejected">Rejected</option></select><span className="result-count">{filtered.length} student{filtered.length === 1 ? '' : 's'}</span></div>
      {loading ? <Loading label="Loading students…" /> : filtered.length === 0 ? <EmptyState icon={pendingOnly ? 'person-check' : 'people'} title={pendingOnly ? 'No pending registrations' : 'No students found'} text={pendingOnly ? 'You’re all caught up. New registration requests will appear here.' : 'Try a different search or add a new student record.'} /> : <div className="table-responsive"><table className="table portal-table directory-table"><thead><tr><th>STUDENT</th><th>STUDENT ID</th><th>PHONE</th><th>DEPARTMENT / COURSE</th><th>YEAR</th><th>STATUS</th><th className="text-end">ACTIONS</th></tr></thead><tbody>{filtered.map((student) => <tr key={student.id}><td><button className="student-name-button" onClick={() => setSelected(student)}><span className="student-mini-avatar">{student.name?.slice(0, 1).toUpperCase() || 'S'}</span><span><strong>{student.name}</strong><small>{student.email}</small></span></button></td><td>{student.studentId}</td><td>{student.phone || '—'}</td><td><strong>{student.department}</strong><small className="table-subtext">{student.course}</small></td><td>{student.academicYear}</td><td><StatusBadge status={student.registrationStatus} /></td><td className="text-end action-cell">{student.registrationStatus !== 'approved' && <button className="btn btn-sm btn-success-soft" onClick={() => updateStatus(student, 'approved')} title="Approve" aria-label="Approve"><i className="bi bi-check-lg" /></button>}{student.registrationStatus !== 'rejected' && <button className="btn btn-sm btn-reject-soft" onClick={() => updateStatus(student, 'rejected')} title="Reject" aria-label="Reject"><i className="bi bi-x-lg" /></button>}<button className="btn btn-sm btn-icon-soft" onClick={() => setSelected(student)} title="View profile" aria-label="View profile"><i className="bi bi-eye" /></button><button className="btn btn-sm btn-icon-danger" onClick={() => removeStudent(student)} title="Delete student" aria-label="Delete student"><i className="bi bi-trash3" /></button></td></tr>)}</tbody></table></div>}
    </section>
    {showForm && <div className="modal-backdrop-custom" role="presentation" onMouseDown={(event) => { if (event.target === event.currentTarget) setShowForm(false); }}><section className="portal-modal" role="dialog" aria-modal="true" aria-labelledby="create-student-title"><div className="modal-heading"><div><div className="eyebrow">NEW STUDENT</div><h2 id="create-student-title">Add a student record</h2><p>A secure password setup link will be sent to their email.</p></div><button className="btn-close" onClick={() => setShowForm(false)} aria-label="Close" /></div><form className="portal-form modal-form" onSubmit={createStudent}><div className="form-grid">{[['name', 'Full name', 'text'], ['email', 'Email address', 'email'], ['phone', 'Phone number', 'tel'], ['dateOfBirth', 'Date of birth', 'date'], ['department', 'Department', 'text'], ['course', 'Course / program', 'text'], ['academicYear', 'Academic year', 'text'], ['semester', 'Semester (1–12)', 'number']].map(([key, label, type]) => <div key={key}><label className="form-label">{label} *</label><input className="form-control" type={type} required maxLength={key === 'name' ? 100 : undefined} min={key === 'semester' ? 1 : undefined} max={key === 'dateOfBirth' ? new Date().toISOString().slice(0, 10) : key === 'semester' ? 12 : undefined} value={form[key]} onChange={updateForm(key)} /></div>)}<div><label className="form-label">Gender *</label><select className="form-select" required value={form.gender} onChange={updateForm('gender')}><option value="">Choose one</option>{['Female', 'Male', 'Non-binary', 'Prefer not to say'].map((option) => <option key={option}>{option}</option>)}</select></div><div className="field-span-2"><label className="form-label">Address *</label><textarea className="form-control" rows="2" maxLength="500" required value={form.address} onChange={updateForm('address')} /></div></div><div className="modal-actions"><button type="button" className="btn btn-outline-secondary" onClick={() => setShowForm(false)}>Cancel</button><button className="btn btn-primary" disabled={saving}>{saving ? 'Adding…' : 'Add student'}</button></div></form></section></div>}
    {selected && <div className="modal-backdrop-custom" onMouseDown={(event) => { if (event.target === event.currentTarget) setSelected(null); }}><section className="portal-modal student-detail-modal" role="dialog" aria-modal="true" aria-labelledby="student-profile-title"><div className="modal-heading"><div className="student-detail-person"><span className="detail-avatar">{selected.name?.slice(0, 1).toUpperCase() || 'S'}</span><div><div className="eyebrow">STUDENT PROFILE</div><h2 id="student-profile-title">{selected.name}</h2><p>{selected.email}</p></div></div><button className="btn-close" onClick={() => setSelected(null)} aria-label="Close" /></div><div className="detail-list detail-modal-list">{[['Student ID', selected.studentId], ['Phone', selected.phone], ['Date of birth', displayDate(selected.dateOfBirth)], ['Department', selected.department], ['Course', selected.course], ['Academic year', selected.academicYear], ['Semester', `Semester ${selected.semester || '—'}`], ['Status', selected.registrationStatus]].map(([label, value]) => <div key={label}><small>{label}</small><strong>{value || '—'}</strong></div>)}</div><div className="modal-actions"><button className="btn btn-outline-secondary" onClick={() => setSelected(null)}>Close</button><button className="btn btn-outline-primary" onClick={() => beginEdit(selected)}>Edit details</button>{selected.registrationStatus !== 'approved' && <button className="btn btn-primary" onClick={() => { updateStatus(selected, 'approved'); setSelected(null); }}>Approve registration</button>}</div></section></div>}
    {editing && editForm && <div className="modal-backdrop-custom" onMouseDown={(event) => { if (event.target === event.currentTarget) setEditing(null); }}><section className="portal-modal" role="dialog" aria-modal="true" aria-labelledby="edit-student-title"><div className="modal-heading"><div><div className="eyebrow">STUDENT RECORD</div><h2 id="edit-student-title">Edit student details</h2><p>{editing.studentId} · {editing.email}</p></div><button className="btn-close" onClick={() => setEditing(null)} aria-label="Close" /></div><form className="portal-form modal-form" onSubmit={saveStudent}><div className="form-grid">{[['name', 'Full name', 'text'], ['phone', 'Phone number', 'tel'], ['dateOfBirth', 'Date of birth', 'date'], ['department', 'Department', 'text'], ['course', 'Course / program', 'text'], ['academicYear', 'Academic year', 'text'], ['semester', 'Semester (1–12)', 'number']].map(([key, label, type]) => <div key={key}><label className="form-label">{label} *</label><input className="form-control" type={type} required min={key === 'semester' ? 1 : undefined} max={key === 'dateOfBirth' ? new Date().toISOString().slice(0, 10) : key === 'semester' ? 12 : undefined} maxLength={key === 'name' ? 100 : undefined} value={editForm[key]} onChange={updateEditForm(key)} /></div>)}<div><label className="form-label">Gender *</label><select className="form-select" required value={editForm.gender} onChange={updateEditForm('gender')}><option value="">Choose one</option>{['Female', 'Male', 'Non-binary', 'Prefer not to say'].map((option) => <option key={option}>{option}</option>)}</select></div><div className="field-span-2"><label className="form-label">Address *</label><textarea className="form-control" rows="2" maxLength="500" required value={editForm.address} onChange={updateEditForm('address')} /></div></div><div className="modal-actions"><button type="button" className="btn btn-outline-secondary" onClick={() => setEditing(null)}>Cancel</button><button className="btn btn-primary" disabled={updating}>{updating ? 'Saving…' : 'Save changes'}</button></div></form></section></div>}
  </>;
}

function useAdminCollection(name, sortField = 'updatedAt') {
  const [rows, setRows] = useState([]);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(true);

  useEffect(() => onSnapshot(collection(db, name), (snapshot) => {
    const items = toRows(snapshot);
    items.sort((a, b) => (b[sortField]?.toMillis?.() || 0) - (a[sortField]?.toMillis?.() || 0));
    setRows(items);
    setLoading(false);
    setError('');
  }, (snapshotError) => {
    setError(messageOf(snapshotError));
    setLoading(false);
  }), [name, sortField]);

  return { rows, setRows, error, setError, loading };
}

function useAdminStudentCollection(name, uid) {
  const [rows, setRows] = useState([]);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (!uid) {
      setRows([]);
      setError('');
      setLoading(false);
      return undefined;
    }

    setRows([]);
    setError('');
    setLoading(true);
    return onSnapshot(collection(db, 'users', uid, name), (snapshot) => {
      const items = toRows(snapshot);
      items.sort((a, b) => (b.updatedAt?.toMillis?.() || b.createdAt?.toMillis?.() || 0)
        - (a.updatedAt?.toMillis?.() || a.createdAt?.toMillis?.() || 0));
      setRows(items);
      setError('');
      setLoading(false);
    }, (snapshotError) => {
      setError(messageOf(snapshotError));
      setLoading(false);
    });
  }, [name, uid]);

  return { rows, error, loading };
}

function FirebaseTimetableManagementPage() {
  const { rows, error: loadError, loading } = useAdminCollection('timetable');
  const { students, error: studentsError, loading: studentsLoading } = useStudents();
  const [form, setForm] = useState(blankTimetable);
  const [selectedStudentUid, setSelectedStudentUid] = useState('');
  const [editingId, setEditingId] = useState('');
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [saving, setSaving] = useState(false);
  const [seeding, setSeeding] = useState(false);
  const selectedStudent = students.find((student) => student.id === selectedStudentUid);
  const weekdays = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'];
  const sortedRows = [...rows].sort((left, right) => weekdays.indexOf(left.day) - weekdays.indexOf(right.day)
    || String(left.startTime || '').localeCompare(String(right.startTime || '')));

  useEffect(() => {
    if (loadError || studentsError) setError(loadError || studentsError);
  }, [loadError, studentsError]);

  const clearForm = () => {
    setForm(blankTimetable);
    setEditingId('');
  };

  const seedDemonstrationTimetable = async () => {
    if (!selectedStudent) return;
    if (!window.confirm(`Add the 12-entry demonstration timetable for ${selectedStudent.name}? Existing verified timetable entries will not be overwritten.`)) return;
    if (loading || studentsLoading || loadError || studentsError) {
      setError('Wait for the student list and timetable to load before adding demonstration entries.');
      return;
    }
    setError('');
    setNotice('');
    setSeeding(true);
    const entries = demonstrationTimetable.filter(([day, startTime, , subjectCode]) => !rows.some((item) => !item.isDemo
      && item.day === day
      && item.startTime === startTime
      && item.subjectCode === subjectCode
      && (!item.course || item.course === selectedStudent.course)))
      .map(([day, startTime, endTime, subjectCode, faculty, classroom]) => {
      const subject = demonstrationSubjects.find((item) => item.subjectCode === subjectCode);
      return {
        id: `demo_${selectedStudent.id}_${day.toLowerCase()}_${subjectCode}`,
        data: {
          day,
          startTime,
          endTime,
          subject: subject.subject,
          subjectCode,
          faculty,
          classroom,
          audience: 'student',
          studentUid: selectedStudent.id,
          department: selectedStudent.department || '',
          course: selectedStudent.course || '',
          academicYear: selectedStudent.academicYear || '',
          semester: selectedStudent.semester ? Number(selectedStudent.semester) : null,
          isDemo: true,
          demoLabel: 'Demonstration schedule',
          createdBy: auth.currentUser.uid,
          updatedAt: serverTimestamp(),
          createdAt: serverTimestamp()
        }
      };
    });
    const refs = entries.map((entry) => doc(db, 'timetable', entry.id));
    try {
      if (entries.length === 0) {
        setNotice('The demonstration schedule would duplicate verified entries; nothing was added.');
        return;
      }
      await runTransaction(db, async (transaction) => {
        const snapshots = await Promise.all(refs.map((ref) => transaction.get(ref)));
        const conflict = snapshots.find((snapshot) => snapshot.exists() && snapshot.data().isDemo !== true);
        if (conflict) throw new Error('A verified timetable entry uses a demonstration record ID. No entries were changed.');
        entries.forEach((entry, index) => transaction.set(refs[index], entry.data));
      });
      setNotice(`${entries.length} demonstration timetable entries added for ${selectedStudent.name}. Existing verified entries were left unchanged.`);
    } catch (seedError) {
      console.error('[Admin Portal] Failed to seed demonstration timetable', seedError);
      setError(seedError.message || 'Could not add the demonstration timetable.');
    } finally {
      setSeeding(false);
    }
  };

  const saveTimetable = async (event) => {
    event.preventDefault();
    setError('');
    setNotice('');
    if (form.startTime >= form.endTime) {
      setError('End time must be later than start time.');
      return;
    }

    setSaving(true);
    const subject = form.subject.trim();
    const subjectConfig = demonstrationSubjects.find((item) => item.subject.toLowerCase() === subject.toLowerCase());
    const timetableData = {
      day: form.day,
      subject,
      ...(subjectConfig ? { subjectCode: subjectConfig.subjectCode } : {}),
      faculty: form.faculty.trim(),
      startTime: form.startTime,
      endTime: form.endTime,
      classroom: form.classroom.trim(),
      audience: form.studentUid ? 'student' : 'all',
      department: form.department.trim(),
      course: form.course.trim(),
      academicYear: form.academicYear.trim(),
      semester: form.semester ? Number(form.semester) : null,
      updatedAt: serverTimestamp()
    };
    if (form.studentUid) timetableData.studentUid = form.studentUid;
    else if (editingId) timetableData.studentUid = deleteField();
    try {
      if (editingId) {
        await updateDoc(doc(db, 'timetable', editingId), timetableData);
        setNotice('Timetable entry updated.');
      } else {
        await addDoc(collection(db, 'timetable'), {
          ...timetableData,
          createdAt: serverTimestamp(),
          createdBy: auth.currentUser.uid
        });
        setNotice('Timetable entry added.');
      }
      clearForm();
    } catch (saveError) {
      setError(messageOf(saveError));
    } finally {
      setSaving(false);
    }
  };

  const deleteTimetableEntry = async (item) => {
    if (!window.confirm(`Delete the ${item.subject} timetable entry for ${item.day}?`)) return;
    setError('');
    setNotice('');
    try {
      await deleteDoc(doc(db, 'timetable', item.id));
      setNotice('Timetable entry deleted.');
      if (editingId === item.id) clearForm();
    } catch (deleteError) {
      setError(messageOf(deleteError));
    }
  };

  const publishLegacyTimetable = async () => {
    const legacyEntries = rows.filter((item) => !item.audience && !item.studentUid);
    if (!legacyEntries.length) {
      setNotice('There are no unaddressed timetable entries to update.');
      return;
    }
    if (!window.confirm(`Make ${legacyEntries.length} existing timetable entries visible to all students? UID-targeted entries will not be changed.`)) return;
    setSaving(true);
    setError('');
    setNotice('');
    try {
      for (let offset = 0; offset < legacyEntries.length; offset += 450) {
        const batch = writeBatch(db);
        legacyEntries.slice(offset, offset + 450).forEach((item) => {
          batch.update(doc(db, 'timetable', item.id), {
            audience: 'all',
            updatedAt: serverTimestamp()
          });
        });
        await batch.commit();
      }
      setNotice(`${legacyEntries.length} existing timetable entries are now visible to all students.`);
    } catch (migrationError) {
      console.error('[Admin Portal] Failed to update legacy timetable entries', migrationError);
      setError(messageOf(migrationError));
    } finally {
      setSaving(false);
    }
  };

  return <><PageTitle eyebrow="ACADEMIC SERVICES" title="Timetable management" description="Publish and maintain class schedules for students." /><Notice kind="danger">{error}</Notice><Notice>{notice}</Notice>
    <section className="content-card student-selector-card demo-seed-card"><div><strong>Demonstration schedule</strong><p>Creates 12 clearly labeled entries for the four AI &amp; DS subjects, targeted to the selected student's UID.</p></div><div className="demo-seed-controls"><select className="form-select" aria-label="Select student for demonstration timetable" value={selectedStudentUid} onChange={(event) => setSelectedStudentUid(event.target.value)}><option value="">Select a student</option>{students.map((student) => <option key={student.id} value={student.id}>{student.name} · {student.studentId}</option>)}</select><button className="btn btn-outline-primary" type="button" disabled={!selectedStudent || studentsLoading || loading || seeding || Boolean(loadError || studentsError)} onClick={seedDemonstrationTimetable}>{seeding ? 'Adding schedule…' : 'Add demonstration timetable'}</button></div>{(studentsLoading || loading) && <Loading label="Loading students and timetable…" />}</section>
    <div className="admin-management-grid timetable-management-grid"><section className="content-card academic-entry-card"><div className="profile-card-heading"><span className="card-heading-icon"><i className="bi bi-calendar-plus" /></span><div><h2>{editingId ? 'Edit timetable entry' : 'Add timetable entry'}</h2><p>Optionally target entries to one student, department, course, year or semester.</p></div></div><form className="portal-form" onSubmit={saveTimetable}><div className="form-grid"><div><label className="form-label">Day *</label><select className="form-select" required value={form.day} onChange={(event) => setForm({ ...form, day: event.target.value })}>{weekdays.map((day) => <option key={day}>{day}</option>)}</select></div><div><label className="form-label">Subject *</label><input className="form-control" list="timetable-subject-options" required maxLength="100" value={form.subject} onChange={(event) => setForm({ ...form, subject: event.target.value })} /><datalist id="timetable-subject-options">{demonstrationSubjects.map((subject) => <option key={subject.subjectCode} value={subject.subject} />)}</datalist></div><div><label className="form-label">Faculty name *</label><input className="form-control" required maxLength="100" value={form.faculty} onChange={(event) => setForm({ ...form, faculty: event.target.value })} /></div><div><label className="form-label">Classroom *</label><input className="form-control" required maxLength="40" value={form.classroom} onChange={(event) => setForm({ ...form, classroom: event.target.value })} /></div><div><label className="form-label">Start time *</label><input className="form-control" type="time" required value={form.startTime} onChange={(event) => setForm({ ...form, startTime: event.target.value })} /></div><div><label className="form-label">End time *</label><input className="form-control" type="time" required value={form.endTime} onChange={(event) => setForm({ ...form, endTime: event.target.value })} /></div><div><label className="form-label">For specific student (optional)</label><select className="form-select" value={form.studentUid} onChange={(event) => setForm({ ...form, studentUid: event.target.value })}><option value="">All matching students</option>{students.map((item) => <option key={item.id} value={item.id}>{item.name} · {item.studentId}</option>)}</select></div><div><label className="form-label">Department (optional)</label><input className="form-control" maxLength="100" value={form.department} onChange={(event) => setForm({ ...form, department: event.target.value })} /></div><div><label className="form-label">Course (optional)</label><input className="form-control" maxLength="100" value={form.course} onChange={(event) => setForm({ ...form, course: event.target.value })} /></div><div><label className="form-label">Academic year (optional)</label><input className="form-control" maxLength="30" value={form.academicYear} onChange={(event) => setForm({ ...form, academicYear: event.target.value })} /></div><div><label className="form-label">Semester (optional)</label><input className="form-control" type="number" min="1" max="12" value={form.semester} onChange={(event) => setForm({ ...form, semester: event.target.value })} /></div></div><div className="modal-actions">{editingId && <button type="button" className="btn btn-outline-secondary" onClick={clearForm}>Cancel edit</button>}<button className="btn btn-primary" disabled={saving}>{saving ? 'Saving…' : editingId ? 'Save changes' : 'Add timetable entry'}</button></div></form></section>
      <section className="content-card academic-record-table-card"><SectionHeading title="Published timetable" />{rows.some((item) => !item.audience && !item.studentUid) && <button className="btn btn-outline-secondary btn-sm demo-seed-announcements" disabled={saving || loading} onClick={publishLegacyTimetable}>Make existing unaddressed entries visible to all students</button>}{loading ? <Loading /> : sortedRows.length === 0 ? <EmptyState icon="calendar-week" title="No timetable entries yet" text="Add a class schedule to make it visible to eligible students." /> : <div className="table-responsive"><table className="table portal-table"><thead><tr><th>DAY</th><th>TIME</th><th>SUBJECT</th><th>FACULTY</th><th>CLASSROOM</th><th>APPLIES TO</th><th>ACTIONS</th></tr></thead><tbody>{sortedRows.map((item) => <tr key={item.id}><td><strong>{item.day}</strong></td><td>{item.startTime}–{item.endTime}</td><td>{item.subject}</td><td>{item.faculty}</td><td>{item.classroom}</td><td>{[item.studentUid && students.find((student) => student.id === item.studentUid)?.name, item.department, item.course, item.academicYear, item.semester && `Semester ${item.semester}`].filter(Boolean).join(' · ') || 'All students'}</td><td className="action-cell"><button className="btn btn-sm btn-icon-soft" aria-label={`Edit ${item.subject}`} onClick={() => { setEditingId(item.id); setForm({ ...blankTimetable, ...item, studentUid: item.studentUid || '', semester: item.semester ? String(item.semester) : '' }); window.scrollTo({ top: 0, behavior: 'smooth' }); }}><i className="bi bi-pencil" /></button><button className="btn btn-sm btn-icon-danger" aria-label={`Delete ${item.subject}`} onClick={() => deleteTimetableEntry(item)}><i className="bi bi-trash3" /></button></td></tr>)}</tbody></table></div>}</section></div>
  </>;
}

function calculateGrade(totalMarks, rules, possibleMarks = 300) {
  const percentage = possibleMarks > 0 ? totalMarks / possibleMarks * 100 : 0;
  for (const grade of ['A', 'B', 'C', 'D']) {
    if (percentage >= Number(rules[grade])) return grade;
  }
  return 'F';
}

function validSemester(value) {
  const semester = Number(value);
  return Number.isInteger(semester) && semester >= 1 && semester <= 12 ? semester : 1;
}

function averageAttendance(rows) {
  const totalClasses = rows.reduce((sum, item) => sum + Number(item.totalClasses || 0), 0);
  const attendedClasses = rows.reduce((sum, item) => sum + Number(item.attendedClasses || 0), 0);
  return totalClasses ? Math.round(attendedClasses / totalClasses * 1000) / 10 : null;
}

function FirebaseAcademicManagementPage() {
  const { students, error: studentError, loading: studentsLoading } = useStudents();
  const [studentUid, setStudentUid] = useState('');
  const [studentSearch, setStudentSearch] = useState('');
  const { rows: records, error: studentRecordsError, loading: studentRecordsLoading } = useAdminStudentCollection('academicRecords', studentUid);
  const { rows: attendance, error: studentAttendanceError, loading: studentAttendanceLoading } = useAdminStudentCollection('attendance', studentUid);
  const { rows: legacyRecords, error: legacyRecordsError, loading: legacyRecordsLoading } = useAdminCollection('academicRecords');
  const { rows: legacyAttendance, error: legacyAttendanceError, loading: legacyAttendanceLoading } = useAdminCollection('attendance');
  const [recordId, setRecordId] = useState('');
  const [editingDemoRecord, setEditingDemoRecord] = useState(false);
  const [verifyDemoRecord, setVerifyDemoRecord] = useState(false);
  const [recordForm, setRecordForm] = useState(blankRecordForm);
  const [attendanceId, setAttendanceId] = useState('');
  const [editingDemoAttendance, setEditingDemoAttendance] = useState(false);
  const [verifyDemoAttendance, setVerifyDemoAttendance] = useState(false);
  const [attendanceForm, setAttendanceForm] = useState({ subject: '', totalClasses: '', attendedClasses: '' });
  const [gradingRules, setGradingRules] = useState(defaultGrades);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [saving, setSaving] = useState(false);
  const student = students.find((item) => item.id === studentUid);
  const recordsError = studentRecordsError || legacyRecordsError;
  const attendanceError = studentAttendanceError || legacyAttendanceError;
  const recordsLoading = studentRecordsLoading || legacyRecordsLoading;
  const attendanceLoading = studentAttendanceLoading || legacyAttendanceLoading;
  const matchingStudents = useMemo(() => {
    const term = studentSearch.trim().toLowerCase();
    return students.filter((item) => !term
      || item.name?.toLowerCase().includes(term)
      || item.studentId?.toLowerCase().includes(term));
  }, [students, studentSearch]);
  const studentOptions = student && !matchingStudents.some((item) => item.id === student.id)
    ? [student, ...matchingStudents]
    : matchingStudents;
  const selectedRecords = records;
  const selectedAttendance = attendance;
  const legacyStudentRecords = student ? [
    ...legacyRecords.filter((item) => item.studentUid === student.id
      || (!item.studentUid && item.studentId === student.studentId))
      .map((item) => ({ ...item, collection: 'academicRecords' })),
    ...legacyAttendance.filter((item) => item.studentUid === student.id
      || (!item.studentUid && item.studentId === student.studentId))
      .map((item) => ({ ...item, collection: 'attendance' }))
  ] : [];
  const conflictingLegacyRecords = student ? [
    ...legacyRecords.filter((item) => item.studentId === student.studentId
      && item.studentUid && item.studentUid !== student.id),
    ...legacyAttendance.filter((item) => item.studentId === student.studentId
      && item.studentUid && item.studentUid !== student.id)
  ] : [];
  const migrationHasDuplicates = legacyStudentRecords.some((item) => {
    const destinations = item.collection === 'academicRecords' ? selectedRecords : selectedAttendance;
    return destinations.some((record) => matchesSubject(record, item)
      && (item.collection !== 'academicRecords'
        || Number(record.semester || student?.semester || 1) === Number(item.semester || student?.semester || 1)));
  });
  const totalMarks = ['assignmentMarks', 'internalMarks', 'externalMarks']
    .reduce((sum, field) => sum + Number(recordForm[field] || 0), 0);
  const totalPossibleMarks = ['assignmentMax', 'internalMax', 'externalMax']
    .reduce((sum, field) => sum + Number(recordForm[field] || 0), 0);
  const grade = calculateGrade(totalMarks, gradingRules, totalPossibleMarks);
  const average = averageAttendance(selectedAttendance);

  useEffect(() => {
    getDoc(doc(db, 'settings', 'gradingRules')).then((snapshot) => {
      if (snapshot.exists()) setGradingRules({ ...defaultGrades, ...snapshot.data() });
    }).catch((loadError) => setError(messageOf(loadError)));
  }, []);

  useEffect(() => {
    if (studentError || recordsError || attendanceError) {
      setError(studentError || recordsError || attendanceError);
    }
  }, [studentError, recordsError, attendanceError]);

  const clearRecord = (semester = student?.semester) => {
    setRecordId('');
    setEditingDemoRecord(false);
    setVerifyDemoRecord(false);
    setRecordForm({ ...blankRecordForm, semester: String(validSemester(semester)) });
  };
  const clearAttendance = () => {
    setAttendanceId('');
    setEditingDemoAttendance(false);
    setVerifyDemoAttendance(false);
    setAttendanceForm({ subject: '', totalClasses: '', attendedClasses: '' });
  };

  const saveRecord = async (event) => {
    event.preventDefault();
    if (!student) return setError('Select a student first.');
    setSaving(true);
    setError('');
    setNotice('');
    const marks = {
      assignmentMarks: Number(recordForm.assignmentMarks),
      internalMarks: Number(recordForm.internalMarks),
      externalMarks: Number(recordForm.externalMarks),
      assignmentMax: Number(recordForm.assignmentMax),
      internalMax: Number(recordForm.internalMax),
      externalMax: Number(recordForm.externalMax)
    };
    const markParts = [
      [marks.assignmentMarks, marks.assignmentMax],
      [marks.internalMarks, marks.internalMax],
      [marks.externalMarks, marks.externalMax]
    ];
    if (markParts.some(([value, maximum]) => !Number.isFinite(value) || !Number.isFinite(maximum)
      || maximum <= 0 || value < 0 || value > maximum)) {
      setSaving(false);
      setError('Each mark must be between zero and its configured maximum.');
      return;
    }
    const semester = Number(recordForm.semester);
    if (!Number.isInteger(semester) || semester < 1 || semester > 12) {
      setSaving(false);
      setError('Select a semester from 1 to 12.');
      return;
    }
    const subjectIdentity = {
      subject: recordForm.subject.trim(),
      subjectCode: recordForm.subjectCode.trim()
    };
    const duplicateRecord = selectedRecords.some((item) => item.id !== recordId
      && Number(item.semester || student.semester || 1) === semester
      && matchesSubject(item, subjectIdentity));
    if (duplicateRecord) {
      setSaving(false);
      setError('A record for this subject already exists in this semester. Edit the existing record instead.');
      return;
    }
    const calculatedTotal = markParts.reduce((sum, [value]) => sum + value, 0);
    const calculatedMaximum = markParts.reduce((sum, [, maximum]) => sum + maximum, 0);
    try {
      const data = {
        isDemo: editingDemoRecord && !verifyDemoRecord,
        assignmentMarks: marks.assignmentMarks,
        internalMarks: marks.internalMarks,
        externalMarks: marks.externalMarks,
        assignmentMax: marks.assignmentMax,
        internalMax: marks.internalMax,
        externalMax: marks.externalMax,
        maxMarks: calculatedMaximum,
        studentUid: student.id,
        studentId: student.studentId,
        subject: subjectIdentity.subject,
        subjectCode: subjectIdentity.subjectCode,
        semester,
        totalMarks: calculatedTotal,
        grade: calculateGrade(calculatedTotal, gradingRules, calculatedMaximum),
        updatedAt: serverTimestamp(),
        updatedBy: auth.currentUser.uid
      };
      if (recordId && editingDemoRecord && verifyDemoRecord) data.demoLabel = deleteField();
      if (recordId) await updateDoc(doc(db, 'users', student.id, 'academicRecords', recordId), data);
      else await addDoc(collection(db, 'users', student.id, 'academicRecords'), { ...data, createdAt: serverTimestamp() });
      setNotice('Academic record saved.');
      clearRecord();
    } catch (saveError) {
      setError(messageOf(saveError));
    } finally {
      setSaving(false);
    }
  };

  const seedDemonstrationStudentData = async () => {
    if (!student) return;
    if (legacyStudentRecords.length) {
      setError('Move the existing legacy records into the student subcollections before adding demonstration data.');
      return;
    }
    if (conflictingLegacyRecords.length) {
      setError('Legacy records have a conflicting student UID. Review them before adding demonstration data.');
      return;
    }
    if (!window.confirm(`Add four demonstration results and attendance records for ${student.name}? Verified records will not be overwritten.`)) return;
    if (recordsLoading || attendanceLoading) {
      setError('Wait for this student’s current records to finish loading before adding demonstration data.');
      return;
    }
    if (recordsError || attendanceError) {
      setError('Could not verify existing records. Resolve the loading error before adding demonstration data.');
      return;
    }
    setSaving(true);
    setError('');
    setNotice('');
    const recordsToSeed = demonstrationSubjects.filter((subject) => !selectedRecords.some((record) => matchesSubject(record, subject)))
      .map((subject) => {
      const totalMarks = subject.assignmentMarks + subject.internalMarks + subject.externalMarks;
      const maxMarks = subject.assignmentMax + subject.internalMax + subject.externalMax;
      return {
        id: `demo_${student.id}_${subject.subjectCode}`,
        data: {
          studentUid: student.id,
          studentId: student.studentId,
          subject: subject.subject,
          subjectCode: subject.subjectCode,
          assignmentMarks: subject.assignmentMarks,
          assignmentMax: subject.assignmentMax,
          internalMarks: subject.internalMarks,
          internalMax: subject.internalMax,
          externalMarks: subject.externalMarks,
          externalMax: subject.externalMax,
          totalMarks,
          maxMarks,
          grade: calculateGrade(totalMarks, gradingRules, maxMarks),
          semester: Number(student.semester || 1),
          isDemo: true,
          demoLabel: 'Demonstration marks — not official results',
          createdBy: auth.currentUser.uid,
          updatedBy: auth.currentUser.uid,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp()
        }
      };
    });
    const attendanceToSeed = demonstrationSubjects.filter((subject) => !selectedAttendance.some((record) => matchesSubject(record, subject)))
      .map((subject) => ({
      id: `demo_${student.id}_${subject.subjectCode}`,
      data: {
        studentUid: student.id,
        studentId: student.studentId,
        subject: subject.subject,
        subjectCode: subject.subjectCode,
        totalClasses: subject.totalClasses,
        attendedClasses: subject.attendedClasses,
        attendancePercentage: Math.round(subject.attendedClasses / subject.totalClasses * 1000) / 10,
        isDemo: true,
        demoLabel: 'Demonstration attendance',
        createdBy: auth.currentUser.uid,
        updatedBy: auth.currentUser.uid,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp()
      }
    }));
    const refs = [
      ...recordsToSeed.map((record) => doc(db, 'users', student.id, 'academicRecords', record.id)),
      ...attendanceToSeed.map((record) => doc(db, 'users', student.id, 'attendance', record.id))
    ];
    const entries = [...recordsToSeed, ...attendanceToSeed];
    try {
      if (entries.length === 0) {
        setNotice('All four subjects already have records. No duplicate demonstration data was added.');
        return;
      }
      await runTransaction(db, async (transaction) => {
        const snapshots = await Promise.all(refs.map((ref) => transaction.get(ref)));
        const conflict = snapshots.find((snapshot) => snapshot.exists() && snapshot.data().isDemo !== true);
        if (conflict) throw new Error('A verified record uses a demonstration record ID. No records were changed.');
        entries.forEach((entry, index) => transaction.set(refs[index], entry.data));
      });
      setNotice(`${recordsToSeed.length} demonstration academic records and ${attendanceToSeed.length} attendance records were saved for ${student.name}. Existing subject entries were left unchanged.`);
    } catch (seedError) {
      console.error('[Admin Portal] Failed to seed demonstration student records', seedError);
      setError(seedError.message || 'Could not add demonstration records.');
    } finally {
      setSaving(false);
    }
  };

  const migrateLegacyStudentRecords = async () => {
    if (!student || !legacyStudentRecords.length) return;
    if (conflictingLegacyRecords.length) {
      setError('Some legacy records use a different student UID. Review those records before migrating; they were not reassigned.');
      return;
    }
    if (migrationHasDuplicates) {
      setError('A matching subject already exists in the student subcollection. Resolve the duplicate before migrating legacy records.');
      return;
    }
    if (recordsError || attendanceError || recordsLoading || attendanceLoading) {
      setError('Wait until the existing records finish loading before migration.');
      return;
    }
    if (!window.confirm(`Move ${legacyStudentRecords.length} existing record(s) to ${student.name}'s UID-based subcollections? Marks and attendance values will be preserved, and the legacy source documents will be removed.`)) return;
    setSaving(true);
    setError('');
    setNotice('');
    try {
      const sourceRefs = legacyStudentRecords.map((item) => doc(db, item.collection, item.id));
      const destinationRefs = legacyStudentRecords.map((item) => doc(db, 'users', student.id, item.collection, item.id));
      await runTransaction(db, async (transaction) => {
        const sourceSnapshots = await Promise.all(sourceRefs.map((reference) => transaction.get(reference)));
        const destinationSnapshots = await Promise.all(destinationRefs.map((reference) => transaction.get(reference)));
        sourceSnapshots.forEach((snapshot, index) => {
          if (!snapshot.exists()) throw new Error('A legacy record changed before migration. Reload the page and try again.');
          const data = snapshot.data();
          const belongsToStudent = data.studentUid === student.id
            || (!data.studentUid && data.studentId === student.studentId);
          if (!belongsToStudent) throw new Error('A legacy record no longer matches this student. No records were migrated.');
          if (destinationSnapshots[index].exists()) {
            throw new Error('A destination record already exists. No legacy records were removed; review the duplicate first.');
          }
        });
        sourceSnapshots.forEach((snapshot, index) => {
          transaction.set(destinationRefs[index], {
            ...snapshot.data(),
            studentUid: student.id,
            studentId: student.studentId,
            updatedAt: serverTimestamp(),
            updatedBy: auth.currentUser.uid
          });
          transaction.delete(sourceRefs[index]);
        });
      });
      setNotice(`${legacyStudentRecords.length} record(s) moved to ${student.studentId}'s academic and attendance subcollections.`);
    } catch (migrationError) {
      console.error('[Admin Portal] Failed to migrate legacy student records', migrationError);
      setError(messageOf(migrationError));
    } finally {
      setSaving(false);
    }
  };

  const saveAttendance = async (event) => {
    event.preventDefault();
    if (!student) return setError('Select a student first.');
    const totalClasses = Number(attendanceForm.totalClasses);
    const attendedClasses = Number(attendanceForm.attendedClasses);
    if (!Number.isInteger(totalClasses) || totalClasses <= 0 || !Number.isInteger(attendedClasses)
      || attendedClasses < 0 || attendedClasses > totalClasses) {
      setError('Attended classes must be a whole number between zero and total classes.');
      return;
    }
    const subjectName = attendanceForm.subject.trim();
    const relatedRecord = selectedRecords.find((item) => matchesSubject(item, {
      subject: subjectName,
      subjectCode: subjectName
    }));
    const subjectCode = relatedRecord?.subjectCode
      || defaultSubjects.find((item) => item.subject.toLowerCase() === subjectName.toLowerCase()
        || item.subjectCode.toLowerCase() === subjectName.toLowerCase())?.subjectCode;
    const duplicateAttendance = selectedAttendance.some((item) => item.id !== attendanceId
      && (subjectCode
        ? item.subjectCode === subjectCode
        : item.subject?.trim().toLowerCase() === subjectName.toLowerCase()));
    if (duplicateAttendance) {
      setError('Attendance for this subject already exists. Edit the existing attendance record instead.');
      return;
    }
    setSaving(true);
    setError('');
    setNotice('');
    try {
      const data = {
        isDemo: editingDemoAttendance && !verifyDemoAttendance,
        studentUid: student.id,
        studentId: student.studentId,
        ...(subjectCode ? { subjectCode } : {}),
        subject: subjectName,
        totalClasses,
        attendedClasses,
        attendancePercentage: Math.round(attendedClasses / totalClasses * 1000) / 10,
        updatedAt: serverTimestamp(),
        updatedBy: auth.currentUser.uid
      };
      if (attendanceId && editingDemoAttendance && verifyDemoAttendance) data.demoLabel = deleteField();
      if (attendanceId) await updateDoc(doc(db, 'users', student.id, 'attendance', attendanceId), data);
      else await addDoc(collection(db, 'users', student.id, 'attendance'), { ...data, createdAt: serverTimestamp() });
      setNotice('Attendance saved.');
      clearAttendance();
    } catch (saveError) {
      setError(messageOf(saveError));
    } finally {
      setSaving(false);
    }
  };

  const saveGrades = async (event) => {
    event.preventDefault();
    const thresholds = ['A', 'B', 'C', 'D'].map((key) => Number(gradingRules[key]));
    if (thresholds.some((value) => !Number.isFinite(value) || value < 0 || value > 100)
      || thresholds.some((value, index) => index > 0 && value > thresholds[index - 1])) {
      setError('Grade thresholds must be between 0 and 100 and descend from A through D.');
      return;
    }
    setError('');
    try {
      await setDoc(doc(db, 'settings', 'gradingRules'), {
        ...Object.fromEntries(['A', 'B', 'C', 'D'].map((key) => [key, Number(gradingRules[key])])),
        updatedAt: serverTimestamp()
      });
      setNotice('Grading rules updated. Existing academic records keep their saved grades until edited.');
    } catch (saveError) {
      setError(messageOf(saveError));
    }
  };

  const removeRecord = async (item) => {
    if (!window.confirm(`Delete the ${item.subject} academic record for ${student?.name}?`)) return;
    try {
      await deleteDoc(doc(db, 'users', student.id, 'academicRecords', item.id));
      setNotice('Academic record deleted.');
      if (recordId === item.id) clearRecord();
    } catch (deleteError) {
      setError(messageOf(deleteError));
    }
  };
  const removeAttendance = async (item) => {
    if (!window.confirm(`Delete attendance for ${item.subject} for ${student?.name}?`)) return;
    try {
      await deleteDoc(doc(db, 'users', student.id, 'attendance', item.id));
      setNotice('Attendance record deleted.');
      if (attendanceId === item.id) clearAttendance();
    } catch (deleteError) {
      setError(messageOf(deleteError));
    }
  };

  return <><PageTitle eyebrow="ACADEMIC SERVICES" title="Academic records & attendance" description="Manage subject results, class attendance and configurable grading rules." /><Notice kind="danger">{error}</Notice><Notice>{notice}</Notice>
    <section className="content-card academic-entry-card student-selector-card">
      <div className="form-grid">
        <div>
          <label className="form-label" htmlFor="academic-student-search">Search by name or student ID</label>
          <input id="academic-student-search" className="form-control" type="search" value={studentSearch} onChange={(event) => setStudentSearch(event.target.value)} placeholder="Enter a name or student ID" />
        </div>
        <div>
          <label className="form-label" htmlFor="academic-student">Select registered student</label>
          <select id="academic-student" className="form-select" value={studentUid} onChange={(event) => {
            const nextStudent = students.find((item) => item.id === event.target.value);
            setStudentUid(event.target.value);
            clearRecord(nextStudent?.semester);
            clearAttendance();
          }}>
            <option value="">Choose a student</option>{studentOptions.map((item) => <option key={item.id} value={item.id}>{item.name} · {item.studentId}</option>)}
          </select>
        </div>
      </div>
      {studentsLoading && <Loading label="Loading students…" />}
      {student && <div className="detail-list detail-modal-list">
        {[['Student UID', student.id], ['Student ID', student.studentId], ['Name', student.name], ['Email', student.email], ['Department', student.department], ['Semester', student.semester ? `Semester ${student.semester}` : '—']].map(([label, value]) => <div key={label}><small>{label}</small><strong>{value || '—'}</strong></div>)}
      </div>}
      {student && legacyStudentRecords.length > 0 && <div className="demo-seed-controls"><p>{legacyStudentRecords.length} legacy record(s) match this student's UID or unassigned student ID. Moving them preserves the original marks and attendance values.</p><button className="btn btn-outline-secondary" type="button" disabled={saving || recordsLoading || attendanceLoading || migrationHasDuplicates || conflictingLegacyRecords.length > 0 || Boolean(recordsError || attendanceError)} onClick={migrateLegacyStudentRecords}>Move legacy records to student subcollections</button></div>}
      {student && conflictingLegacyRecords.length > 0 && <div className="demo-seed-controls"><p>{conflictingLegacyRecords.length} legacy record(s) have this student ID but a different non-empty UID. They were not reassigned; review them manually to avoid linking another student's data.</p></div>}
      {student && migrationHasDuplicates && <div className="demo-seed-controls"><p>A subject already exists in both the legacy collection and this student's subcollection. Resolve the duplicate before migration.</p></div>}
      {student && <div className="demo-seed-controls"><p>Create Firestore records for this student if they are not already present. The same UID subcollection records appear in the student portal.</p><button className="btn btn-outline-primary" type="button" disabled={saving || recordsLoading || attendanceLoading || legacyStudentRecords.length > 0 || conflictingLegacyRecords.length > 0 || Boolean(recordsError || attendanceError)} onClick={seedDemonstrationStudentData}>{saving ? 'Adding records…' : 'Add demonstration academic data'}</button></div>}
    </section>
    {studentUid && student && <><div className="admin-management-grid">
      <section className="content-card academic-entry-card">
        <div className="profile-card-heading"><span className="card-heading-icon"><i className="bi bi-journal-plus" /></span><div><h2>{recordId ? 'Edit academic record' : 'Add academic record'}</h2><p>{student.name} · {student.studentId}</p></div></div>
        <form onSubmit={saveRecord} className="portal-form">
          <div className="form-grid">
            <div><label className="form-label" htmlFor="academic-subject">Subject name *</label><input id="academic-subject" className="form-control" list="academic-subject-options" required maxLength="100" value={recordForm.subject} onChange={(event) => {
              const subject = event.target.value;
              const match = defaultSubjects.find((item) => item.subject.toLowerCase() === subject.trim().toLowerCase()
                || item.subjectCode.toLowerCase() === subject.trim().toLowerCase());
              setRecordForm({ ...recordForm, subject, ...(match ? { subjectCode: match.subjectCode } : {}) });
            }} /><datalist id="academic-subject-options">{defaultSubjects.map((item) => <option key={`${item.subject}-${item.subjectCode}`} value={item.subject} />)}</datalist></div>
            <div><label className="form-label" htmlFor="academic-subject-code">Subject code *</label><input id="academic-subject-code" className="form-control" list="academic-subject-code-options" required maxLength="30" value={recordForm.subjectCode} onChange={(event) => setRecordForm({ ...recordForm, subjectCode: event.target.value })} /><datalist id="academic-subject-code-options">{defaultSubjects.map((item) => <option key={`${item.subject}-${item.subjectCode}`} value={item.subjectCode} />)}</datalist></div>
            <div><label className="form-label" htmlFor="academic-semester">Semester *</label><select id="academic-semester" className="form-select" required value={recordForm.semester} onChange={(event) => setRecordForm({ ...recordForm, semester: event.target.value })}>{Array.from({ length: 12 }, (_, index) => String(index + 1)).map((semester) => <option key={semester} value={semester}>Semester {semester}</option>)}</select></div>
            {[['assignmentMarks', 'Assignment', 'assignmentMax'], ['internalMarks', 'Internal', 'internalMax'], ['externalMarks', 'External', 'externalMax']].map(([field, label, maxField]) => <div key={field}><label className="form-label">{label} marks *</label><div className="mark-scale-inputs"><input className="form-control" type="number" min="0" max={recordForm[maxField]} step="0.01" required value={recordForm[field]} onChange={(event) => setRecordForm({ ...recordForm, [field]: event.target.value })} /><span>out of</span><input className="form-control" aria-label={`${label} maximum marks`} type="number" min="1" step="0.01" required value={recordForm[maxField]} onChange={(event) => setRecordForm({ ...recordForm, [maxField]: event.target.value })} /></div></div>)}
          </div>
          <div className="academic-calculation"><span>Total marks (out of {totalPossibleMarks})<strong>{totalMarks.toFixed(2)} / {totalPossibleMarks}</strong></span><span>Calculated grade<strong>{grade}</strong></span></div>
          <div className="modal-actions"><button type="button" className="btn btn-outline-secondary" onClick={() => clearRecord()}>Clear</button><button className="btn btn-primary" disabled={saving}>{saving ? 'Saving…' : recordId ? 'Save changes' : 'Save record'}</button></div>
        </form>
      </section>
      <section className="content-card academic-entry-card">
        <div className="profile-card-heading"><span className="card-heading-icon"><i className="bi bi-calendar2-check" /></span><div><h2>{attendanceId ? 'Edit attendance' : 'Record attendance'}</h2><p>Average: {average === null ? 'No attendance yet' : `${average}%`}</p></div></div>
        <form onSubmit={saveAttendance} className="portal-form">
          <label className="form-label" htmlFor="attendance-subject">Subject or class *</label><input id="attendance-subject" className="form-control" list="attendance-subject-options" required maxLength="100" value={attendanceForm.subject} onChange={(event) => setAttendanceForm({ ...attendanceForm, subject: event.target.value })} /><datalist id="attendance-subject-options">{defaultSubjects.map((item) => <option key={`${item.subject}-${item.subjectCode}`} value={item.subject} />)}</datalist>
          <div className="form-grid"><div><label className="form-label">Total classes *</label><input className="form-control" type="number" min="1" step="1" required value={attendanceForm.totalClasses} onChange={(event) => setAttendanceForm({ ...attendanceForm, totalClasses: event.target.value })} /></div><div><label className="form-label">Attended classes *</label><input className="form-control" type="number" min="0" max={attendanceForm.totalClasses || undefined} step="1" required value={attendanceForm.attendedClasses} onChange={(event) => setAttendanceForm({ ...attendanceForm, attendedClasses: event.target.value })} /></div></div>
          {editingDemoAttendance && <label className="verify-demo-check"><input type="checkbox" checked={verifyDemoAttendance} onChange={(event) => setVerifyDemoAttendance(event.target.checked)} /> I verified these attendance figures as official data.</label>}
          <div className="academic-calculation"><span>Attendance percentage<strong>{attendanceForm.totalClasses > 0 && attendanceForm.attendedClasses !== '' ? `${(Number(attendanceForm.attendedClasses) / Number(attendanceForm.totalClasses) * 100).toFixed(1)}%` : '—'}</strong></span></div>
          <div className="modal-actions"><button type="button" className="btn btn-outline-secondary" onClick={clearAttendance}>Clear</button><button className="btn btn-primary" disabled={saving}>{saving ? 'Saving…' : attendanceId ? 'Save changes' : 'Save attendance'}</button></div>
        </form>
      </section></div>
      {(editingDemoRecord || editingDemoAttendance) && <section className="content-card verify-demo-card">{editingDemoRecord && <label className="verify-demo-check"><input type="checkbox" checked={verifyDemoRecord} onChange={(event) => setVerifyDemoRecord(event.target.checked)} /> I verified these marks as official academic results.</label>}{editingDemoAttendance && <p>Verify the attendance figures in its edit form before marking them official.</p>}</section>}
      <section className="content-card grading-settings-card"><SectionHeading title="Grade thresholds" /><p>Thresholds are calculated against each record’s configured maximum marks.</p><form onSubmit={saveGrades} className="grading-rules-form">{['A', 'B', 'C', 'D'].map((key) => <label key={key}>{key} and above (%)<input className="form-control" type="number" min="0" max="100" required value={gradingRules[key]} onChange={(event) => setGradingRules({ ...gradingRules, [key]: event.target.value })} /></label>)}<button className="btn btn-outline-primary" type="submit">Save grading rules</button></form></section>
      <section className="content-card academic-record-table-card"><SectionHeading title={`Academic records · ${student.name}`} />{recordsLoading ? <Loading /> : selectedRecords.length === 0 ? <EmptyState icon="journal-text" title="No academic records yet" text="Add a subject result to publish it to this student's dashboard." /> : <div className="table-responsive"><table className="table portal-table"><thead><tr><th>SUBJECT</th><th>SUBJECT CODE</th><th>SEMESTER</th><th>ASSIGNMENT</th><th>INTERNAL</th><th>EXTERNAL</th><th>TOTAL</th><th>GRADE</th><th>ACTIONS</th></tr></thead><tbody>{selectedRecords.map((item) => <tr key={item.id}><td><strong>{item.subject}</strong>{item.isDemo && <small className="demo-record-label">Demonstration data</small>}</td><td>{item.subjectCode}</td><td>{item.semester ? `Semester ${item.semester}` : '—'}</td><td>{item.assignmentMarks} / {item.assignmentMax ?? 100}</td><td>{item.internalMarks} / {item.internalMax ?? 100}</td><td>{item.externalMarks} / {item.externalMax ?? 100}</td><td>{item.totalMarks} / {item.maxMarks ?? 300}</td><td><span className="grade-pill">{item.grade}</span></td><td className="action-cell"><button className="btn btn-sm btn-icon-soft" aria-label="Edit record" onClick={() => { setRecordId(item.id); setEditingDemoRecord(item.isDemo === true); setVerifyDemoRecord(false); setRecordForm({ subject: item.subject, subjectCode: item.subjectCode, assignmentMarks: String(item.assignmentMarks), assignmentMax: Number(item.assignmentMax ?? 100), internalMarks: String(item.internalMarks), internalMax: Number(item.internalMax ?? 100), externalMarks: String(item.externalMarks), externalMax: Number(item.externalMax ?? 100), semester: String(validSemester(item.semester || student.semester)) }); }}><i className="bi bi-pencil" /></button><button className="btn btn-sm btn-icon-danger" aria-label="Delete record" onClick={() => removeRecord(item)}><i className="bi bi-trash3" /></button></td></tr>)}</tbody></table></div>}</section>
      <section className="content-card academic-record-table-card"><SectionHeading title={`Attendance · ${student.name}`} />{attendanceLoading ? <Loading /> : selectedAttendance.length === 0 ? <EmptyState icon="calendar2-check" title="No attendance yet" text="Add classes attended and total classes to calculate the student's average." /> : <div className="table-responsive"><table className="table portal-table"><thead><tr><th>SUBJECT / CLASS</th><th>ATTENDED</th><th>TOTAL CLASSES</th><th>ATTENDANCE</th><th>ACTIONS</th></tr></thead><tbody>{selectedAttendance.map((item) => <tr key={item.id}><td><strong>{item.subject}</strong>{item.isDemo && <small className="demo-record-label">Demonstration data</small>}</td><td>{item.attendedClasses}</td><td>{item.totalClasses}</td><td>{item.attendancePercentage}%</td><td className="action-cell"><button className="btn btn-sm btn-icon-soft" aria-label="Edit attendance" onClick={() => { setAttendanceId(item.id); setEditingDemoAttendance(item.isDemo === true); setVerifyDemoAttendance(false); setAttendanceForm({ subject: item.subject, totalClasses: String(item.totalClasses), attendedClasses: String(item.attendedClasses) }); }}><i className="bi bi-pencil" /></button><button className="btn btn-sm btn-icon-danger" aria-label="Delete attendance" onClick={() => removeAttendance(item)}><i className="bi bi-trash3" /></button></td></tr>)}</tbody></table></div>}</section></>}
  </>;
}

function FirebaseReportsPage() {
  const { students, error: studentsError, loading: studentsLoading } = useStudents();
  const { rows: notifications, error: notificationsError, loading: notificationsLoading } = useAdminCollection('notifications', 'createdAt');
  const [form, setForm] = useState({ title: '', message: '', date: new Date().toISOString().slice(0, 10), category: 'general', recipientUid: '' });
  const [editingId, setEditingId] = useState('');
  const [editingDemo, setEditingDemo] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (studentsError || notificationsError) setError(studentsError || notificationsError);
  }, [studentsError, notificationsError]);

  const downloadCsv = () => {
    const rows = [
      ['Student ID', 'Name', 'Email', 'Phone', 'Department', 'Course', 'Academic year', 'Status'],
      ...students.map((student) => [
        student.studentId, student.name, student.email, student.phone, student.department,
        student.course, student.academicYear, student.registrationStatus
      ])
    ];
    downloadBlob(new Blob([rows.map((row) => row.map(csvCell).join(',')).join('\r\n')], {
      type: 'text/csv;charset=utf-8'
    }), 'student-report.csv');
  };

  const downloadPdf = () => {
    const document = new jsPDF();
    document.setFontSize(18);
    document.text('SRKR Engineering College — Student Directory', 14, 18);
    document.setFontSize(10);
    document.text(`Generated ${new Date().toLocaleDateString()} · ${students.length} students`, 14, 25);
    autoTable(document, {
      startY: 32,
      head: [['Student ID', 'Name', 'Email', 'Phone', 'Department', 'Course', 'Year', 'Status']],
      body: students.map((student) => [
        student.studentId, student.name, student.email, student.phone, student.department,
        student.course, student.academicYear, student.registrationStatus
      ]),
      styles: { fontSize: 7 }, headStyles: { fillColor: [20, 45, 78] }
    });
    document.save('student-directory-report.pdf');
  };

  const saveNotification = async (event) => {
    event.preventDefault();
    setBusy(true);
    setError('');
    setNotice('');
    const data = {
      title: form.title.trim(),
      message: form.message.trim(),
      date: form.date,
      category: form.category,
      audience: form.recipientUid ? 'student' : 'all',
      ...(form.recipientUid ? { recipientUid: form.recipientUid } : {}),
      isDemo: editingDemo,
      createdBy: auth.currentUser.uid,
      updatedAt: serverTimestamp()
    };
    try {
      if (editingId) {
        data.studentUid = deleteField();
        if (!form.recipientUid) data.recipientUid = deleteField();
        await updateDoc(doc(db, 'notifications', editingId), data);
      }
      else await addDoc(collection(db, 'notifications'), { ...data, createdAt: serverTimestamp() });
      setNotice(editingId ? 'Notification updated.' : 'Notification published.');
      setEditingId('');
      setEditingDemo(false);
      setForm({ title: '', message: '', date: new Date().toISOString().slice(0, 10), category: 'general', recipientUid: '' });
    } catch (saveError) {
      setError(messageOf(saveError));
    } finally {
      setBusy(false);
    }
  };

  const removeNotification = async (item) => {
    if (!window.confirm(`Delete the notification “${item.title}”?`)) return;
    try {
      await deleteDoc(doc(db, 'notifications', item.id));
      setNotice('Notification deleted.');
      if (editingId === item.id) setEditingId('');
    } catch (deleteError) {
      setError(messageOf(deleteError));
    }
  };

  const seedDemoAnnouncements = async () => {
    if (!window.confirm('Publish four clearly marked demonstration announcements to all signed-in students?')) return;
    if (notificationsLoading || notificationsError) {
      setError('Wait for published announcements to load before adding demonstration notices.');
      return;
    }
    setBusy(true);
    setError('');
    setNotice('');
    const date = new Date().toISOString().slice(0, 10);
    const entries = demonstrationAnnouncements.filter((announcement) => !notifications.some((item) => !item.isDemo
      && item.title?.trim().toLowerCase() === announcement.title.toLowerCase()))
      .map((item) => ({
      id: `demo_${item.id}`,
      data: {
        title: item.title,
        message: item.message,
        category: item.category,
        date,
        audience: 'all',
        isDemo: true,
        demoLabel: 'Demonstration announcement — not an official college notice',
        createdBy: auth.currentUser.uid,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp()
      }
    }));
    const refs = entries.map((item) => doc(db, 'notifications', item.id));
    try {
      if (entries.length === 0) {
        setNotice('All four announcements already have verified versions. No duplicate demonstration notices were added.');
        return;
      }
      await runTransaction(db, async (transaction) => {
        const snapshots = await Promise.all(refs.map((ref) => transaction.get(ref)));
        const conflict = snapshots.find((snapshot) => snapshot.exists() && snapshot.data().isDemo !== true);
        if (conflict) throw new Error('A verified notification uses a demonstration record ID. No announcements were changed.');
        entries.forEach((entry, index) => transaction.set(refs[index], entry.data));
      });
      setNotice(`${entries.length} demonstration announcements were published. Verified announcements were left unchanged.`);
    } catch (seedError) {
      console.error('[Admin Portal] Failed to seed demonstration notifications', seedError);
      setError(seedError.message || 'Could not publish the demonstration announcements.');
    } finally {
      setBusy(false);
    }
  };

  const publishLegacyBroadcasts = async () => {
    const legacyBroadcasts = notifications.filter((item) => !item.audience
      && !item.recipientUid
      && !item.studentUid);
    if (!legacyBroadcasts.length) {
      setNotice('There are no unclassified broadcast notifications to update.');
      return;
    }
    if (!window.confirm(`Mark ${legacyBroadcasts.length} existing notifications with no recipient as visible to all students? Targeted notifications will not be changed.`)) return;
    setBusy(true);
    setError('');
    setNotice('');
    try {
      for (let offset = 0; offset < legacyBroadcasts.length; offset += 450) {
        const batch = writeBatch(db);
        legacyBroadcasts.slice(offset, offset + 450).forEach((item) => {
          batch.update(doc(db, 'notifications', item.id), {
            audience: 'all',
            updatedAt: serverTimestamp()
          });
        });
        await batch.commit();
      }
      setNotice(`${legacyBroadcasts.length} existing broadcast notifications are now visible to students.`);
    } catch (migrationError) {
      console.error('[Admin Portal] Failed to update legacy broadcast notifications', migrationError);
      setError(messageOf(migrationError));
    } finally {
      setBusy(false);
    }
  };

  return <><PageTitle eyebrow="INSIGHTS & COMMUNICATION" title="Reports & notifications" description="Export live student records and publish updates to the student portal." /><Notice kind="danger">{error}</Notice><Notice>{notice}</Notice><div className="report-summary-grid"><div className="report-summary"><span className="metric-icon metric-blue"><i className="bi bi-people" /></span><div><small>TOTAL STUDENTS</small><strong>{students.length}</strong></div></div><div className="report-summary"><span className="metric-icon metric-green"><i className="bi bi-person-check" /></span><div><small>APPROVED</small><strong>{students.filter((item) => item.registrationStatus === 'approved').length}</strong></div></div><div className="report-summary"><span className="metric-icon metric-gold"><i className="bi bi-hourglass-split" /></span><div><small>PENDING REVIEW</small><strong>{students.filter((item) => item.registrationStatus === 'pending').length}</strong></div></div></div>
    <div className="reports-layout"><section className="content-card"><div className="profile-card-heading"><span className="card-heading-icon"><i className="bi bi-file-earmark-arrow-down" /></span><div><h2>Export student reports</h2><p>Download a current snapshot of all student records.</p></div></div>{studentsLoading ? <Loading /> : <div className="export-options"><div><span className="export-file-icon csv-icon"><i className="bi bi-filetype-csv" /></span><span><strong>Spreadsheet report</strong><small>CSV · Opens in Excel and Sheets</small></span><button className="btn btn-outline-primary btn-sm" onClick={downloadCsv}>Download <i className="bi bi-download" /></button></div><div><span className="export-file-icon pdf-icon"><i className="bi bi-filetype-pdf" /></span><span><strong>Printable report</strong><small>PDF · Student directory summary</small></span><button className="btn btn-outline-primary btn-sm" onClick={downloadPdf}>Download <i className="bi bi-download" /></button></div></div>}</section>
      <section className="content-card announcement-card">
        <div className="profile-card-heading"><span className="card-heading-icon"><i className="bi bi-megaphone" /></span><div><h2>{editingId ? 'Edit notification' : 'Create notification'}</h2><p>Publish to all students or one registered student.</p></div></div>
        <form onSubmit={saveNotification} className="portal-form">
          <label className="form-label">Title *</label><input className="form-control" maxLength="120" required value={form.title} onChange={(event) => setForm({ ...form, title: event.target.value })} />
          <label className="form-label">Message *</label><textarea className="form-control" rows="4" maxLength="2000" required value={form.message} onChange={(event) => setForm({ ...form, message: event.target.value })} />
          <div className="form-grid">
            <div><label className="form-label">Date *</label><input className="form-control" type="date" required value={form.date} onChange={(event) => setForm({ ...form, date: event.target.value })} /></div>
            <div><label className="form-label">Category *</label><select className="form-select" required value={form.category} onChange={(event) => setForm({ ...form, category: event.target.value })}>{[['general', 'General Announcements'], ['examination', 'Examination Updates'], ['results', 'Results'], ['academic', 'Academic Updates'], ['important', 'Important Notices']].map(([value, label]) => <option key={value} value={value}>{label}</option>)}</select></div>
            <div><label className="form-label">Audience *</label><select className="form-select" required value={form.recipientUid} onChange={(event) => setForm({ ...form, recipientUid: event.target.value })}><option value="">All students</option>{students.map((student) => <option key={student.id} value={student.id}>{student.name} · {student.studentId}</option>)}</select></div>
          </div>
          <div className="announcement-form-footer"><small>{form.message.length}/2000 characters</small><div className="d-flex gap-2"><button type="button" className="btn btn-outline-secondary" onClick={() => { setEditingId(''); setEditingDemo(false); setForm({ title: '', message: '', date: new Date().toISOString().slice(0, 10), category: 'general', recipientUid: '' }); }}>Clear</button><button className="btn btn-primary" disabled={busy || studentsLoading}>{busy ? 'Saving…' : editingId ? 'Save notification' : 'Publish notification'} <i className="bi bi-send" /></button></div></div>
        </form>
        <button className="btn btn-outline-primary btn-sm demo-seed-announcements" disabled={busy || notificationsLoading || Boolean(notificationsError)} onClick={seedDemoAnnouncements}>{busy ? 'Publishing…' : 'Publish four demonstration announcements'}</button>
        {notifications.some((item) => !item.audience && !item.recipientUid && !item.studentUid) && <button className="btn btn-outline-secondary btn-sm demo-seed-announcements" disabled={busy || notificationsLoading || Boolean(notificationsError)} onClick={publishLegacyBroadcasts}>Make existing unaddressed announcements visible to students</button>}
      </section></div>
    <section className="content-card notification-admin-list"><SectionHeading title="Published notifications" />{notificationsLoading ? <Loading /> : notifications.length === 0 ? <EmptyState icon="bell" title="No notifications published" text="Create a notification to share updates with students." /> : <div className="notification-list">{notifications.map((item) => {
      const target = item.recipientUid || item.studentUid;
      const targetStudent = students.find((student) => student.id === target);
      return <article className="notification-item" key={item.id}><span className="notification-type-icon"><i className="bi bi-bell" /></span><div className="notification-copy"><strong>{item.title}</strong>{item.isDemo && <small className="demo-record-label">Demonstration announcement</small>}<p>{item.message}</p><small>{item.category} · {item.date || displayDate(item.createdAt)} · {target ? `To ${targetStudent?.name || 'selected student'}` : 'All students'}</small></div><button className="btn btn-sm btn-icon-soft" aria-label="Edit notification" onClick={() => { setEditingId(item.id); setEditingDemo(item.isDemo === true); setForm({ title: item.title || '', message: item.message || '', date: item.date || new Date().toISOString().slice(0, 10), category: item.category === 'registration' ? 'important' : item.category === 'events' ? 'general' : item.category || 'general', recipientUid: target || '' }); window.scrollTo({ top: 0, behavior: 'smooth' }); }}><i className="bi bi-pencil" /></button><button className="btn btn-sm btn-icon-danger" aria-label="Delete notification" onClick={() => removeNotification(item)}><i className="bi bi-trash3" /></button></article>;
    })}</div>}</section>
  </>;
}

export function AdminDashboardPage() {
  const { user } = useAuth();
  const { demoAdmin, isDemoAdmin } = useDemoAdmin();
  const admin = isDemoAdmin ? demoAdmin : user;
  const adminName = typeof admin?.name === 'string' && admin.name.trim() ? admin.name : 'Administrator';
  const adminRole = admin?.role === 'admin' ? 'Administrator' : admin?.role || 'Administrator';
  const adminEmail = isDemoAdmin ? demoAdmin?.email : auth.currentUser?.email || user?.email;
  return <>
    <section className="content-card admin-profile-strip" aria-label="Administrator details">
      <span className="admin-profile-avatar">{adminName.slice(0, 1).toUpperCase()}</span>
      <div className="admin-profile-copy"><small>ADMINISTRATOR DETAILS</small><strong>{adminName}</strong><span>{adminEmail || 'Email unavailable'}</span></div>
      <span className="admin-profile-role"><i className="bi bi-shield-check" /> {adminRole}</span>
    </section>
    {isDemoAdmin ? <DemoAdminDashboardPage /> : <FirebaseAdminDashboardPage />}
  </>;
}

export function StudentsPage() {
  const { isDemoAdmin } = useDemoAdmin();
  return isDemoAdmin ? <DemoStudentsPage /> : <FirebaseStudentDirectoryPage />;
}

export function ApprovalsPage() {
  const { isDemoAdmin } = useDemoAdmin();
  return isDemoAdmin ? <DemoApprovalsPage /> : <FirebaseRegistrationApprovalsPage />;
}

export function AcademicManagementPage() {
  const { isDemoAdmin } = useDemoAdmin();
  return isDemoAdmin ? <DemoAcademicManagementPage /> : <FirebaseAcademicManagementPage />;
}

export function ReportsPage() {
  const { isDemoAdmin } = useDemoAdmin();
  return isDemoAdmin ? <DemoReportsPage /> : <FirebaseReportsPage />;
}

