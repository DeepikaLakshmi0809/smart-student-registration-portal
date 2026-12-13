import { useEffect, useMemo, useState } from 'react';
import { getApps, initializeApp } from 'firebase/app';
import {
  createUserWithEmailAndPassword,
  deleteUser,
  getAuth,
  sendPasswordResetEmail,
  signOut as signOutSecondary
} from 'firebase/auth';
import {
  collection,
  deleteField,
  doc,
  onSnapshot,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where
} from 'firebase/firestore';
import { httpsCallable } from 'firebase/functions';
import { EmptyState, Loading, Notice, PageTitle, StatusBadge } from '../components/Ui';
import { auth, db, functions } from '../firebase/config';

const blankStudent = {
  name: '', email: '', phone: '', dateOfBirth: '', gender: '', department: '',
  course: '', academicYear: '', semester: '', address: ''
};
const pageSize = 10;

function messageOf(error) {
  return error?.message || 'Something went wrong. Please try again.';
}

function toRows(snapshot) {
  return snapshot.docs.map((item) => ({ id: item.id, ...item.data() }));
}

function timestampValue(value) {
  if (value?.toMillis) return value.toMillis();
  const parsed = value ? new Date(value).getTime() : 0;
  return Number.isNaN(parsed) ? 0 : parsed;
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
      setStudents(toRows(snapshot).sort((a, b) => timestampValue(b.createdAt) - timestampValue(a.createdAt)));
      setError('');
      setLoading(false);
    },
    (snapshotError) => {
      setError(messageOf(snapshotError));
      setLoading(false);
    }
  ), []);

  return { students, error, loading };
}

function useStudentRecords(collectionName, studentUid) {
  const [rows, setRows] = useState([]);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!studentUid) {
      setRows([]);
      setLoading(false);
      return undefined;
    }

    setLoading(true);
    return onSnapshot(
      collection(db, 'users', studentUid, collectionName),
      (snapshot) => {
        setRows(toRows(snapshot).sort((a, b) => timestampValue(b.updatedAt || b.createdAt) - timestampValue(a.updatedAt || a.createdAt)));
        setError('');
        setLoading(false);
      },
      (snapshotError) => {
        setError(messageOf(snapshotError));
        setLoading(false);
      }
    );
  }, [collectionName, studentUid]);

  return { rows, error, loading };
}

function StudentDetailsModal({ student, onClose, onEdit }) {
  const { rows: records, error: recordsError, loading: recordsLoading } = useStudentRecords('academicRecords', student.id);
  const { rows: attendance, error: attendanceError, loading: attendanceLoading } = useStudentRecords('attendance', student.id);

  return <div className="modal-backdrop-custom" onMouseDown={(event) => { if (event.target === event.currentTarget) onClose(); }}>
    <section className="portal-modal student-detail-modal" role="dialog" aria-modal="true" aria-labelledby="student-profile-title">
      <div className="modal-heading">
        <div className="student-detail-person">
          <span className="detail-avatar">{student.name?.slice(0, 1).toUpperCase() || 'S'}</span>
          <div><div className="eyebrow">STUDENT PROFILE</div><h2 id="student-profile-title">{student.name || 'Student'}</h2><p>{student.email || '—'}</p></div>
        </div>
        <button className="btn-close" onClick={onClose} aria-label="Close" />
      </div>
      <div className="detail-list detail-modal-list">
        {[
          ['Student ID', student.studentId],
          ['Phone', student.phone],
          ['Date of birth', displayDate(student.dateOfBirth)],
          ['Gender', student.gender],
          ['Address', student.address],
          ['Department', student.department],
          ['Course', student.course],
          ['Academic year', student.academicYear],
          ['Semester', student.semester ? `Semester ${student.semester}` : '—'],
          ['Registration status', student.registrationStatus],
          ['Registration date', displayDate(student.createdAt)],
          ['Approved date', displayDate(student.approvedAt)],
          ['Rejected date', displayDate(student.rejectedAt)]
        ].map(([label, value]) => <div key={label}><small>{label}</small><strong>{value || '—'}</strong></div>)}
      </div>
      {student.registrationStatus === 'rejected' && student.rejectionReason && <div className="alert alert-danger">Rejection reason: {student.rejectionReason}</div>}
      <div className="student-record-preview">
        <h3>Academic records</h3>
        {(recordsError || attendanceError) && <Notice kind="danger">{recordsError || attendanceError}</Notice>}
        {recordsLoading ? <Loading label="Loading academic records…" /> : records.length ? <div className="table-responsive"><table className="table portal-table"><thead><tr><th>SUBJECT</th><th>SUBJECT CODE</th><th>ASSIGNMENT</th><th>INTERNAL</th><th>EXTERNAL</th><th>TOTAL</th><th>GRADE</th></tr></thead><tbody>{records.map((record) => <tr key={record.id}><td>{record.subject || '—'}</td><td>{record.subjectCode || '—'}</td><td>{record.assignmentMarks ?? '—'}</td><td>{record.internalMarks ?? '—'}</td><td>{record.externalMarks ?? '—'}</td><td>{record.totalMarks ?? '—'}</td><td>{record.grade || '—'}</td></tr>)}</tbody></table></div> : <EmptyState icon="journal-text" title="No academic records" text="Academic records will appear here when available." />}
      </div>
      <div className="student-record-preview">
        <h3>Attendance records</h3>
        {attendanceLoading ? <Loading label="Loading attendance records…" /> : attendance.length ? <div className="table-responsive"><table className="table portal-table"><thead><tr><th>SUBJECT / CLASS</th><th>ATTENDED</th><th>TOTAL CLASSES</th><th>ATTENDANCE</th></tr></thead><tbody>{attendance.map((item) => {
          const percentage = item.totalClasses ? Math.round(Number(item.attendedClasses || 0) / Number(item.totalClasses) * 1000) / 10 : 0;
          return <tr key={item.id}><td>{item.subject || '—'}</td><td>{item.attendedClasses ?? '—'}</td><td>{item.totalClasses ?? '—'}</td><td>{item.attendancePercentage ?? percentage}%</td></tr>;
        })}</tbody></table></div> : <EmptyState icon="calendar2-check" title="No attendance records" text="Attendance details will appear here when available." />}
      </div>
      <div className="modal-actions"><button className="btn btn-outline-secondary" onClick={onClose}>Close</button>{onEdit && <button className="btn btn-outline-primary" onClick={onEdit}>Edit details</button>}</div>
    </section>
  </div>;
}

function getProvisioningAuth() {
  const existing = getApps().find((app) => app.name === 'student-account-provisioning');
  const app = existing || initializeApp(auth.app.options, 'student-account-provisioning');
  return getAuth(app);
}

function makeTemporaryPassword() {
  const bytes = crypto.getRandomValues(new Uint8Array(24));
  return `${Array.from(bytes, (byte) => byte.toString(16).padStart(2, '0')).join('')}aA1!`;
}

function StudentFormFields({ values, update, includeEmail = true }) {
  return <div className="form-grid">
    {[
      ['name', 'Full name', 'text'],
      ...(includeEmail ? [['email', 'Email address', 'email']] : []),
      ['phone', 'Phone number', 'tel'],
      ['dateOfBirth', 'Date of birth', 'date'],
      ['department', 'Department', 'text'],
      ['course', 'Course / program', 'text'],
      ['academicYear', 'Academic year', 'text'],
      ['semester', 'Semester (1–12)', 'number']
    ].map(([key, label, type]) => <div key={key}><label className="form-label">{label} *</label><input className="form-control" type={type} required maxLength={key === 'name' ? 100 : undefined} min={key === 'semester' ? 1 : undefined} max={key === 'dateOfBirth' ? new Date().toISOString().slice(0, 10) : key === 'semester' ? 12 : undefined} value={values[key] || ''} onChange={update(key)} /></div>)}
    <div><label className="form-label">Gender *</label><select className="form-select" required value={values.gender || ''} onChange={update('gender')}><option value="">Choose one</option>{['Female', 'Male', 'Non-binary', 'Prefer not to say'].map((option) => <option key={option}>{option}</option>)}</select></div>
    <div className="field-span-2"><label className="form-label">Address *</label><textarea className="form-control" rows="2" maxLength="500" required value={values.address || ''} onChange={update('address')} /></div>
  </div>;
}

export function FirebaseStudentDirectoryPage() {
  const { students, error: loadError, loading } = useStudents();
  const [search, setSearch] = useState('');
  const [department, setDepartment] = useState('');
  const [academicYear, setAcademicYear] = useState('');
  const [status, setStatus] = useState('');
  const [page, setPage] = useState(1);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [showForm, setShowForm] = useState(false);
  const [form, setForm] = useState(blankStudent);
  const [saving, setSaving] = useState(false);
  const [selectedId, setSelectedId] = useState('');
  const [editing, setEditing] = useState(null);
  const [editForm, setEditForm] = useState(null);
  const [updating, setUpdating] = useState(false);

  const departments = useMemo(() => [...new Set(students.map((student) => student.department).filter(Boolean))].sort(), [students]);
  const academicYears = useMemo(() => [...new Set(students.map((student) => student.academicYear).filter(Boolean))].sort(), [students]);
  const filtered = useMemo(() => {
    const term = search.trim().toLowerCase();
    return students.filter((student) => {
      const matchesSearch = !term || student.name?.toLowerCase().includes(term) || student.studentId?.toLowerCase().includes(term);
      return matchesSearch && (!department || student.department === department)
        && (!academicYear || student.academicYear === academicYear)
        && (!status || student.registrationStatus === status);
    });
  }, [students, search, department, academicYear, status]);
  const pageCount = Math.max(1, Math.ceil(filtered.length / pageSize));
  const visibleStudents = filtered.slice((page - 1) * pageSize, page * pageSize);
  const selected = students.find((student) => student.id === selectedId);

  useEffect(() => setPage(1), [search, department, academicYear, status]);
  useEffect(() => {
    if (page > pageCount) setPage(pageCount);
  }, [page, pageCount]);

  const updateForm = (key) => (event) => setForm((current) => ({ ...current, [key]: event.target.value }));
  const updateEditForm = (key) => (event) => setEditForm((current) => ({ ...current, [key]: event.target.value }));

  const createStudent = async (event) => {
    event.preventDefault();
    setSaving(true);
    setError('');
    setNotice('');
    let provisioningAuth = null;
    let account = null;
    let profileSaved = false;
    const email = form.email.trim().toLowerCase();
    try {
      provisioningAuth = getProvisioningAuth();
      const result = await createUserWithEmailAndPassword(provisioningAuth, email, makeTemporaryPassword());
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
      if (provisioningAuth?.currentUser) await signOutSecondary(provisioningAuth);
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
    setSelectedId('');
    setEditing(student);
  };

  const saveStudent = async (event) => {
    event.preventDefault();
    setUpdating(true);
    setError('');
    setNotice('');
    try {
      const studentData = {
        ...editForm,
        name: editForm.name.trim(),
        phone: editForm.phone.trim(),
        address: editForm.address.trim(),
        department: editForm.department.trim(),
        course: editForm.course.trim(),
        academicYear: editForm.academicYear.trim(),
        semester: Number(editForm.semester),
        updatedAt: serverTimestamp()
      };
      await updateDoc(doc(db, 'users', editing.id), studentData);
      setNotice(`${studentData.name}’s profile was updated.`);
      setEditing(null);
    } catch (requestError) {
      setError(messageOf(requestError));
    } finally {
      setUpdating(false);
    }
  };

  const removeStudent = async (student) => {
    if (!window.confirm(`Permanently remove ${student.name}, their Firebase account, and portal records? This cannot be undone.`)) return;
    setError('');
    setNotice('');
    try {
      await httpsCallable(functions, 'removeStudent')({ uid: student.id });
      setNotice(`${student.name} and their student records were removed.`);
    } catch (requestError) {
      setError(messageOf(requestError));
    }
  };

  return <>
    <PageTitle eyebrow="STUDENT SERVICES" title="Student directory" description="Search, view and manage registered student profiles." action={<button className="btn btn-primary" onClick={() => { setForm(blankStudent); setShowForm(true); }}><i className="bi bi-person-plus" /> Add student</button>} />
    <Notice kind="danger">{error || loadError}</Notice><Notice>{notice}</Notice>
    <section className="content-card directory-card">
      <div className="directory-toolbar">
        <div className="search-field"><i className="bi bi-search" /><input value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Search name or student ID…" aria-label="Search by name or student ID" /></div>
        <select className="form-select filter-select" aria-label="Filter by department" value={department} onChange={(event) => setDepartment(event.target.value)}><option value="">All departments</option>{departments.map((item) => <option key={item}>{item}</option>)}</select>
        <select className="form-select filter-select" aria-label="Filter by academic year" value={academicYear} onChange={(event) => setAcademicYear(event.target.value)}><option value="">All academic years</option>{academicYears.map((item) => <option key={item}>{item}</option>)}</select>
        <select className="form-select filter-select" aria-label="Filter by registration status" value={status} onChange={(event) => setStatus(event.target.value)}><option value="">All statuses</option><option value="pending">Pending</option><option value="approved">Approved</option><option value="rejected">Rejected</option></select>
        <span className="result-count">{filtered.length} student{filtered.length === 1 ? '' : 's'}</span>
      </div>
      {loading ? <Loading label="Loading students…" /> : loadError ? <EmptyState icon="exclamation-circle" title="Student list unavailable" text="Check your connection and administrator permissions, then try again." /> : filtered.length === 0 ? <EmptyState icon="people" title="No students found" text="Try a different search or filter, or add a new student record." /> : <div className="table-responsive"><table className="table portal-table directory-table student-directory-table">
        <thead><tr><th>STUDENT ID</th><th>STUDENT NAME</th><th>EMAIL</th><th>PHONE NUMBER</th><th>DEPARTMENT</th><th>COURSE</th><th>ACADEMIC YEAR</th><th>SEMESTER</th><th>STATUS</th><th>REGISTRATION DATE</th><th>ACTIONS</th></tr></thead>
        <tbody>{visibleStudents.map((student) => <tr key={student.id}>
          <td>{student.studentId || '—'}</td>
          <td><strong>{student.name || '—'}</strong></td>
          <td>{student.email || '—'}</td>
          <td>{student.phone || '—'}</td>
          <td>{student.department || '—'}</td>
          <td>{student.course || '—'}</td>
          <td>{student.academicYear || '—'}</td>
          <td>{student.semester ? `Semester ${student.semester}` : '—'}</td>
          <td><StatusBadge status={student.registrationStatus} /></td>
          <td>{displayDate(student.createdAt)}</td>
          <td className="text-nowrap"><button className="btn btn-sm btn-icon-soft" onClick={() => setSelectedId(student.id)} aria-label={`View ${student.name}`} title="View details"><i className="bi bi-eye" /></button> <button className="btn btn-sm btn-outline-primary" onClick={() => beginEdit(student)}>Edit</button> <button className="btn btn-sm btn-icon-danger" onClick={() => removeStudent(student)} aria-label={`Delete ${student.name}`} title="Delete student"><i className="bi bi-trash3" /></button></td>
        </tr>)}</tbody>
      </table></div>}
      {!loading && !loadError && filtered.length > 0 && <div className="d-flex align-items-center justify-content-between gap-2 flex-wrap px-3 pb-3"><span className="result-count">Page {page} of {pageCount}</span><div className="btn-group" role="group" aria-label="Student directory pagination"><button className="btn btn-outline-primary btn-sm" disabled={page <= 1} onClick={() => setPage((current) => Math.max(1, current - 1))}>Previous</button><button className="btn btn-outline-primary btn-sm" disabled={page >= pageCount} onClick={() => setPage((current) => Math.min(pageCount, current + 1))}>Next</button></div></div>}
    </section>

    {showForm && <div className="modal-backdrop-custom" onMouseDown={(event) => { if (event.target === event.currentTarget) setShowForm(false); }}>
      <section className="portal-modal" role="dialog" aria-modal="true" aria-labelledby="create-student-title">
        <div className="modal-heading"><div><div className="eyebrow">NEW STUDENT</div><h2 id="create-student-title">Add a student record</h2><p>A secure password setup link will be sent to their email.</p></div><button className="btn-close" onClick={() => setShowForm(false)} aria-label="Close" /></div>
        <form className="portal-form modal-form" onSubmit={createStudent}><StudentFormFields values={form} update={updateForm} /><div className="modal-actions"><button type="button" className="btn btn-outline-secondary" onClick={() => setShowForm(false)}>Cancel</button><button className="btn btn-primary" disabled={saving}>{saving ? 'Adding…' : 'Add student'}</button></div></form>
      </section>
    </div>}

    {selected && <StudentDetailsModal student={selected} onClose={() => setSelectedId('')} onEdit={() => beginEdit(selected)} />}

    {editing && editForm && <div className="modal-backdrop-custom" onMouseDown={(event) => { if (event.target === event.currentTarget) setEditing(null); }}>
      <section className="portal-modal" role="dialog" aria-modal="true" aria-labelledby="edit-student-title">
        <div className="modal-heading"><div><div className="eyebrow">STUDENT RECORD</div><h2 id="edit-student-title">Edit student details</h2><p>{editing.studentId} · {editing.email}</p></div><button className="btn-close" onClick={() => setEditing(null)} aria-label="Close" /></div>
        <form className="portal-form modal-form" onSubmit={saveStudent}><StudentFormFields values={editForm} update={updateEditForm} includeEmail={false} /><div className="modal-actions"><button type="button" className="btn btn-outline-secondary" onClick={() => setEditing(null)}>Cancel</button><button className="btn btn-primary" disabled={updating}>{updating ? 'Saving…' : 'Save changes'}</button></div></form>
      </section>
    </div>}
  </>;
}

export function FirebaseRegistrationApprovalsPage() {
  const { students, error: loadError, loading } = useStudents();
  const [activeStatus, setActiveStatus] = useState('pending');
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(1);
  const [selectedId, setSelectedId] = useState('');
  const [rejecting, setRejecting] = useState(null);
  const [rejectionReason, setRejectionReason] = useState('');
  const [busyId, setBusyId] = useState('');
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');

  const counts = useMemo(() => ({
    pending: students.filter((student) => student.registrationStatus === 'pending').length,
    approved: students.filter((student) => student.registrationStatus === 'approved').length,
    rejected: students.filter((student) => student.registrationStatus === 'rejected').length
  }), [students]);
  const filtered = useMemo(() => {
    const term = search.trim().toLowerCase();
    return students.filter((student) => student.registrationStatus === activeStatus
      && (!term || student.name?.toLowerCase().includes(term) || student.studentId?.toLowerCase().includes(term)));
  }, [students, activeStatus, search]);
  const pageCount = Math.max(1, Math.ceil(filtered.length / pageSize));
  const visibleStudents = filtered.slice((page - 1) * pageSize, page * pageSize);
  const selected = students.find((student) => student.id === selectedId);

  useEffect(() => setPage(1), [activeStatus, search]);
  useEffect(() => {
    if (page > pageCount) setPage(pageCount);
  }, [page, pageCount]);

  const updateStatus = async (student, registrationStatus, reason = '') => {
    setBusyId(student.id);
    setError('');
    setNotice('');
    const statusFields = registrationStatus === 'approved'
      ? { approvedAt: serverTimestamp(), rejectedAt: deleteField(), rejectionReason: deleteField() }
      : { rejectedAt: serverTimestamp(), approvedAt: deleteField(), rejectionReason: reason.trim() };
    try {
      await updateDoc(doc(db, 'users', student.id), {
        registrationStatus,
        updatedAt: serverTimestamp(),
        ...statusFields
      });
      setNotice(registrationStatus === 'approved'
        ? `${student.name}’s registration was approved.`
        : `${student.name}’s registration was rejected.`);
      setRejecting(null);
      setRejectionReason('');
    } catch (requestError) {
      setError(messageOf(requestError));
    } finally {
      setBusyId('');
    }
  };

  const approve = (student) => {
    if (!window.confirm(`Approve ${student.name}’s registration?`)) return;
    updateStatus(student, 'approved');
  };

  const submitRejection = (event) => {
    event.preventDefault();
    if (!rejecting || !rejectionReason.trim()) {
      setError('Enter a reason before rejecting this registration.');
      return;
    }
    updateStatus(rejecting, 'rejected', rejectionReason);
  };

  return <>
    <PageTitle eyebrow="REGISTRATION REVIEW" title="Registration approvals" description="Review student applications and track approval decisions." />
    <Notice kind="danger">{error || loadError}</Notice><Notice>{notice}</Notice>
    <section className="content-card directory-card">
      <div className="registration-tabs" role="tablist" aria-label="Registration status">
        {['pending', 'approved', 'rejected'].map((statusName) => <button key={statusName} type="button" role="tab" aria-selected={activeStatus === statusName} className={`registration-tab ${activeStatus === statusName ? 'active' : ''}`} onClick={() => setActiveStatus(statusName)}>{statusName[0].toUpperCase() + statusName.slice(1)} <span>{counts[statusName]}</span></button>)}
      </div>
      <div className="directory-toolbar"><div className="search-field"><i className="bi bi-search" /><input value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Search name or student ID…" aria-label="Search applications by name or student ID" /></div><span className="result-count">{filtered.length} {activeStatus} application{filtered.length === 1 ? '' : 's'}</span></div>
      {loading ? <Loading label="Loading registrations…" /> : loadError ? <EmptyState icon="exclamation-circle" title="Applications unavailable" text="Check your connection and administrator permissions, then try again." /> : filtered.length === 0 ? <EmptyState icon="person-check" title={`No ${activeStatus} registrations`} text={activeStatus === 'pending' ? 'You’re all caught up. New registration requests will appear here.' : `There are no ${activeStatus} applications to show.`} /> : <div className="table-responsive"><table className="table portal-table directory-table">
        <thead>{activeStatus === 'pending'
          ? <tr><th>STUDENT ID</th><th>STUDENT NAME</th><th>EMAIL</th><th>DEPARTMENT</th><th>COURSE</th><th>REGISTRATION DATE</th><th>ACTIONS</th></tr>
          : activeStatus === 'approved'
            ? <tr><th>STUDENT ID</th><th>STUDENT NAME</th><th>DEPARTMENT</th><th>COURSE</th><th>APPROVAL DATE</th><th>STATUS</th><th>ACTIONS</th></tr>
            : <tr><th>STUDENT ID</th><th>STUDENT NAME</th><th>DEPARTMENT</th><th>REJECTION REASON</th><th>REJECTION DATE</th><th>STATUS</th><th>ACTIONS</th></tr>}
        </thead>
        <tbody>{visibleStudents.map((student) => <tr key={student.id}>
          <td>{student.studentId || '—'}</td>
          <td><strong>{student.name || '—'}</strong></td>
          {activeStatus === 'pending' ? <>
            <td>{student.email || '—'}</td><td>{student.department || '—'}</td><td>{student.course || '—'}</td><td>{displayDate(student.createdAt)}</td>
            <td className="text-nowrap"><button className="btn btn-sm btn-outline-primary" onClick={() => setSelectedId(student.id)}>View details</button> <button className="btn btn-sm btn-success-soft" disabled={busyId === student.id} onClick={() => approve(student)}>{busyId === student.id ? 'Saving…' : 'Approve'}</button> <button className="btn btn-sm btn-reject-soft" disabled={busyId === student.id} onClick={() => { setRejecting(student); setRejectionReason(''); }}>Reject</button></td>
          </> : activeStatus === 'approved' ? <>
            <td>{student.department || '—'}</td><td>{student.course || '—'}</td><td>{displayDate(student.approvedAt)}</td><td><StatusBadge status={student.registrationStatus} /></td>
            <td><button className="btn btn-sm btn-outline-primary" onClick={() => setSelectedId(student.id)}>View details</button></td>
          </> : <>
            <td>{student.department || '—'}</td><td>{student.rejectionReason || '—'}</td><td>{displayDate(student.rejectedAt)}</td><td><StatusBadge status={student.registrationStatus} /></td>
            <td><button className="btn btn-sm btn-outline-primary" onClick={() => setSelectedId(student.id)}>Review details</button></td>
          </>}
        </tr>)}</tbody>
      </table></div>}
      {!loading && !loadError && filtered.length > 0 && <div className="d-flex align-items-center justify-content-between gap-2 flex-wrap px-3 pb-3"><span className="result-count">Page {page} of {pageCount}</span><div className="btn-group" role="group" aria-label="Registration pagination"><button className="btn btn-outline-primary btn-sm" disabled={page <= 1} onClick={() => setPage((current) => Math.max(1, current - 1))}>Previous</button><button className="btn btn-outline-primary btn-sm" disabled={page >= pageCount} onClick={() => setPage((current) => Math.min(pageCount, current + 1))}>Next</button></div></div>}
    </section>
    {selected && <StudentDetailsModal student={selected} onClose={() => setSelectedId('')} />}
    {rejecting && <div className="modal-backdrop-custom" onMouseDown={(event) => { if (event.target === event.currentTarget) setRejecting(null); }}>
      <section className="portal-modal" role="dialog" aria-modal="true" aria-labelledby="reject-registration-title">
        <div className="modal-heading"><div><div className="eyebrow">REGISTRATION DECISION</div><h2 id="reject-registration-title">Reject {rejecting.name}?</h2><p>This reason will be visible to the student with their registration status.</p></div><button className="btn-close" onClick={() => setRejecting(null)} aria-label="Close" /></div>
        <form className="portal-form modal-form" onSubmit={submitRejection}><label className="form-label" htmlFor="rejection-reason">Reason for rejection *</label><textarea id="rejection-reason" className="form-control" rows="4" maxLength="500" required value={rejectionReason} onChange={(event) => setRejectionReason(event.target.value)} placeholder="Explain what needs to be corrected or completed." /><div className="modal-actions"><button type="button" className="btn btn-outline-secondary" onClick={() => setRejecting(null)}>Cancel</button><button className="btn btn-danger" disabled={busyId === rejecting.id}>{busyId === rejecting.id ? 'Saving…' : 'Confirm rejection'}</button></div></form>
      </section>
    </div>}
  </>;
}
