import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { EmptyState, PageTitle, SectionHeading, StatusBadge } from '../components/Ui';

const demoStudents = [
  { id: 'student-1', studentId: 'SRKR-2026-001', name: 'Ananya Reddy', email: 'ananya.reddy@example.test', phone: '+91 90000 00001', department: 'Computer Science', course: 'B.Tech CSE', academicYear: '2026–2027', semester: 2, registrationStatus: 'approved', createdAt: '2026-07-12', approvedAt: '2026-07-14' },
  { id: 'student-2', studentId: 'SRKR-2026-002', name: 'Rahul Varma', email: 'rahul.varma@example.test', phone: '+91 90000 00002', department: 'Electronics', course: 'B.Tech ECE', academicYear: '2026–2027', semester: 2, registrationStatus: 'pending', createdAt: '2026-07-16' },
  { id: 'student-3', studentId: 'SRKR-2025-003', name: 'Keerthi Rao', email: 'keerthi.rao@example.test', phone: '+91 90000 00003', department: 'Computer Science', course: 'B.Tech CSE', academicYear: '2025–2026', semester: 4, registrationStatus: 'rejected', createdAt: '2026-07-10', rejectedAt: '2026-07-11', rejectionReason: 'Please upload the missing academic transcript.' },
  { id: 'student-4', studentId: 'SRKR-2026-004', name: 'Sai Kiran', email: 'sai.kiran@example.test', phone: '+91 90000 00004', department: 'Mechanical', course: 'B.Tech ME', academicYear: '2026–2027', semester: 2, registrationStatus: 'pending', createdAt: '2026-07-18' }
];

const demoRecords = [
  { id: 'result-1', studentId: 'SRKR-2026-001', subject: 'Mathematics I', subjectCode: 'MA101', assignmentMarks: 85, internalMarks: 80, externalMarks: 82, totalMarks: 247, grade: 'B' },
  { id: 'result-2', studentId: 'SRKR-2026-001', subject: 'Programming Fundamentals', subjectCode: 'CS102', assignmentMarks: 95, internalMarks: 95, externalMarks: 91, totalMarks: 281, grade: 'A' },
  { id: 'result-3', studentId: 'SRKR-2026-001', subject: 'Data Structures', subjectCode: 'CS203', assignmentMarks: 75, internalMarks: 78, externalMarks: 70, totalMarks: 223, grade: 'C' },
  { id: 'result-4', studentId: 'SRKR-2026-001', subject: 'Digital Logic', subjectCode: 'EC202', assignmentMarks: 87, internalMarks: 86, externalMarks: 84, totalMarks: 257, grade: 'B' },
  { id: 'result-5', studentId: 'SRKR-2026-002', subject: 'Mathematics I', subjectCode: 'MA101', assignmentMarks: 74, internalMarks: 76, externalMarks: 70, totalMarks: 220, grade: 'C' },
  { id: 'result-6', studentId: 'SRKR-2026-002', subject: 'Programming Fundamentals', subjectCode: 'CS102', assignmentMarks: 82, internalMarks: 80, externalMarks: 79, totalMarks: 241, grade: 'B' },
  { id: 'result-7', studentId: 'SRKR-2026-002', subject: 'Circuit Theory', subjectCode: 'EC203', assignmentMarks: 68, internalMarks: 73, externalMarks: 70, totalMarks: 211, grade: 'C' },
  { id: 'result-8', studentId: 'SRKR-2026-002', subject: 'Digital Electronics', subjectCode: 'EC201', assignmentMarks: 80, internalMarks: 80, externalMarks: 72, totalMarks: 232, grade: 'C' },
  { id: 'result-9', studentId: 'SRKR-2025-003', subject: 'Mathematics II', subjectCode: 'MA202', assignmentMarks: 95, internalMarks: 88, externalMarks: 90, totalMarks: 273, grade: 'A' },
  { id: 'result-10', studentId: 'SRKR-2025-003', subject: 'Database Systems', subjectCode: 'CS301', assignmentMarks: 83, internalMarks: 79, externalMarks: 81, totalMarks: 243, grade: 'B' },
  { id: 'result-11', studentId: 'SRKR-2025-003', subject: 'Operating Systems', subjectCode: 'CS302', assignmentMarks: 78, internalMarks: 74, externalMarks: 73, totalMarks: 225, grade: 'C' },
  { id: 'result-12', studentId: 'SRKR-2025-003', subject: 'Data Structures', subjectCode: 'CS203', assignmentMarks: 75, internalMarks: 78, externalMarks: 70, totalMarks: 223, grade: 'C' },
  { id: 'result-13', studentId: 'SRKR-2026-004', subject: 'Mathematics I', subjectCode: 'MA101', assignmentMarks: 83, internalMarks: 81, externalMarks: 82, totalMarks: 246, grade: 'B' },
  { id: 'result-14', studentId: 'SRKR-2026-004', subject: 'Engineering Physics', subjectCode: 'PH102', assignmentMarks: 71, internalMarks: 74, externalMarks: 73, totalMarks: 218, grade: 'C' },
  { id: 'result-15', studentId: 'SRKR-2026-004', subject: 'Manufacturing Processes', subjectCode: 'ME202', assignmentMarks: 87, internalMarks: 85, externalMarks: 83, totalMarks: 255, grade: 'B' },
  { id: 'result-16', studentId: 'SRKR-2026-004', subject: 'Engineering Mechanics', subjectCode: 'ME101', assignmentMarks: 66, internalMarks: 68, externalMarks: 70, totalMarks: 204, grade: 'D' }
];

const demoAttendance = [
  { id: 'attendance-1', studentId: 'SRKR-2026-001', subject: 'Mathematics I', attendedClasses: 36, totalClasses: 40, attendancePercentage: 90 },
  { id: 'attendance-2', studentId: 'SRKR-2026-001', subject: 'Programming Fundamentals', attendedClasses: 32, totalClasses: 40, attendancePercentage: 80 },
  { id: 'attendance-3', studentId: 'SRKR-2026-001', subject: 'Data Structures', attendedClasses: 34, totalClasses: 40, attendancePercentage: 85 },
  { id: 'attendance-4', studentId: 'SRKR-2026-001', subject: 'Digital Logic', attendedClasses: 36, totalClasses: 40, attendancePercentage: 90 },
  { id: 'attendance-5', studentId: 'SRKR-2026-002', subject: 'Mathematics I', attendedClasses: 32, totalClasses: 40, attendancePercentage: 80 },
  { id: 'attendance-6', studentId: 'SRKR-2026-002', subject: 'Programming Fundamentals', attendedClasses: 34, totalClasses: 40, attendancePercentage: 85 },
  { id: 'attendance-7', studentId: 'SRKR-2026-002', subject: 'Circuit Theory', attendedClasses: 29, totalClasses: 40, attendancePercentage: 72.5 },
  { id: 'attendance-8', studentId: 'SRKR-2026-002', subject: 'Digital Electronics', attendedClasses: 28, totalClasses: 40, attendancePercentage: 70 },
  { id: 'attendance-9', studentId: 'SRKR-2025-003', subject: 'Mathematics II', attendedClasses: 37, totalClasses: 40, attendancePercentage: 92.5 },
  { id: 'attendance-10', studentId: 'SRKR-2025-003', subject: 'Database Systems', attendedClasses: 36, totalClasses: 40, attendancePercentage: 90 },
  { id: 'attendance-11', studentId: 'SRKR-2025-003', subject: 'Operating Systems', attendedClasses: 34, totalClasses: 40, attendancePercentage: 85 },
  { id: 'attendance-12', studentId: 'SRKR-2025-003', subject: 'Data Structures', attendedClasses: 38, totalClasses: 42, attendancePercentage: 90.5 },
  { id: 'attendance-13', studentId: 'SRKR-2026-004', subject: 'Mathematics I', attendedClasses: 35, totalClasses: 40, attendancePercentage: 87.5 },
  { id: 'attendance-14', studentId: 'SRKR-2026-004', subject: 'Engineering Physics', attendedClasses: 32, totalClasses: 40, attendancePercentage: 80 },
  { id: 'attendance-15', studentId: 'SRKR-2026-004', subject: 'Manufacturing Processes', attendedClasses: 34, totalClasses: 40, attendancePercentage: 85 },
  { id: 'attendance-16', studentId: 'SRKR-2026-004', subject: 'Engineering Mechanics', attendedClasses: 31, totalClasses: 40, attendancePercentage: 77.5 }
];

const demoNotifications = [
  { id: 'notice-1', title: 'Campus announcement', message: 'Student services updates will be available through the portal.', category: 'general', date: '2026-12-10' },
  { id: 'notice-2', title: 'Registration reminder', message: 'Please review your registration details in the student portal.', category: 'registration', date: '2026-12-08' }
];

export function DemoAdminDashboardPage() {
  const departmentCounts = [...new Set(demoStudents.map((student) => student.department))]
    .map((department) => ({
      _id: department,
      count: demoStudents.filter((student) => student.department === department).length
    }));
  const maxDepartment = Math.max(1, ...departmentCounts.map((item) => item.count));
  const counts = {
    approved: demoStudents.filter((student) => student.registrationStatus === 'approved').length,
    pending: demoStudents.filter((student) => student.registrationStatus === 'pending').length,
    rejected: demoStudents.filter((student) => student.registrationStatus === 'rejected').length
  };

  return <><PageTitle eyebrow="ADMINISTRATION" title="Admin dashboard" description="Overview of student registrations and academic activity." action={<Link className="btn btn-primary" to="/admin/students">View students</Link>} />
    <div className="metric-grid admin-metrics">
      {[
        ['ALL STUDENTS', demoStudents.length, 'Registered accounts', 'people', 'metric-blue'],
        ['APPROVED', counts.approved, 'Active registrations', 'person-check', 'metric-green'],
        ['NEEDS REVIEW', counts.pending, 'Pending applications', 'hourglass-split', 'metric-gold'],
        ['NOT APPROVED', counts.rejected, 'Rejected registrations', 'person-x', 'metric-red']
      ].map(([caption, count, label, icon, color]) => <article className="metric-card" key={caption}><div className="metric-top"><span className={`metric-icon ${color}`}><i className={`bi bi-${icon}`} /></span><span className="metric-caption">{caption}</span></div><strong className="metric-value">{count}</strong><span className="metric-label">{label}</span>{caption === 'NEEDS REVIEW' && <Link className="metric-link" to="/admin/approvals">Review applications <i className="bi bi-arrow-up-right" /></Link>}</article>)}
    </div>
    <div className="dashboard-lower admin-dashboard-lower"><section className="content-card"><SectionHeading title="Students by department" link="Directory" to="/admin/students" /><div className="department-chart">{departmentCounts.map((item) => <div className="department-bar-row" key={item._id}><div className="department-bar-label"><span>{item._id}</span><strong>{item.count}</strong></div><div className="department-bar-track"><span style={{ width: `${Math.max(4, item.count / maxDepartment * 100)}%` }} /></div></div>)}</div></section>
      <section className="content-card"><SectionHeading title="Recently registered" link="View directory" to="/admin/students" /><div className="simple-list">{demoStudents.slice(0, 4).map((student) => <div className="simple-list-row" key={student.id}><span className="student-mini-avatar">{student.name.slice(0, 1)}</span><div><strong>{student.name}</strong><small>{student.studentId} · {student.department}</small></div><StatusBadge status={student.registrationStatus} /></div>)}</div></section></div>
  </>;
}

function formatDemoDate(value) {
  const date = value ? new Date(value) : null;
  return date && !Number.isNaN(date.getTime()) ? date.toLocaleDateString() : '—';
}

function DemoStudentDetailsModal({ student, onClose }) {
  const records = demoRecords.filter((record) => record.studentId === student.studentId);
  const attendance = demoAttendance.filter((record) => record.studentId === student.studentId);
  return <div className="modal-backdrop-custom" onMouseDown={(event) => { if (event.target === event.currentTarget) onClose(); }}>
    <section className="portal-modal student-detail-modal" role="dialog" aria-modal="true" aria-labelledby="student-profile-title">
      <div className="modal-heading"><div className="student-detail-person"><span className="detail-avatar">{student.name.slice(0, 1)}</span><div><div className="eyebrow">STUDENT PROFILE</div><h2 id="student-profile-title">{student.name}</h2><p>{student.email}</p></div></div><button className="btn-close" onClick={onClose} aria-label="Close" /></div>
      <div className="detail-list detail-modal-list">{[['Student ID', student.studentId], ['Phone', student.phone], ['Department', student.department], ['Course', student.course], ['Academic year', student.academicYear], ['Semester', `Semester ${student.semester || '—'}`], ['Status', student.registrationStatus], ['Registration date', formatDemoDate(student.createdAt)], ['Address', '—']].map(([label, value]) => <div key={label}><small>{label}</small><strong>{value || '—'}</strong></div>)}</div>
      <div className="student-record-preview"><h3>Academic records</h3>{records.length ? <div className="table-responsive"><table className="table portal-table"><thead><tr><th>SUBJECT</th><th>SUBJECT CODE</th><th>ASSIGNMENT</th><th>INTERNAL</th><th>EXTERNAL</th><th>TOTAL</th><th>GRADE</th></tr></thead><tbody>{records.map((record) => <tr key={record.id}><td>{record.subject}</td><td>{record.subjectCode}</td><td>{record.assignmentMarks}</td><td>{record.internalMarks}</td><td>{record.externalMarks}</td><td>{record.totalMarks}</td><td>{record.grade}</td></tr>)}</tbody></table></div> : <EmptyState icon="journal-text" title="No academic records" text="Academic records will appear here when available." />}</div>
      <div className="student-record-preview"><h3>Attendance records</h3>{attendance.length ? <div className="table-responsive"><table className="table portal-table"><thead><tr><th>SUBJECT</th><th>ATTENDED</th><th>TOTAL CLASSES</th><th>ATTENDANCE</th></tr></thead><tbody>{attendance.map((record) => <tr key={record.id}><td>{record.subject}</td><td>{record.attendedClasses}</td><td>{record.totalClasses}</td><td>{record.attendancePercentage}%</td></tr>)}</tbody></table></div> : <EmptyState icon="calendar2-check" title="No attendance records" text="Attendance details will appear here when available." />}</div>
      <div className="modal-actions"><button className="btn btn-outline-secondary" onClick={onClose}>Close</button></div>
    </section>
  </div>;
}

export function DemoStudentsPage() {
  const [search, setSearch] = useState('');
  const [department, setDepartment] = useState('');
  const [academicYear, setAcademicYear] = useState('');
  const [status, setStatus] = useState('');
  const [selected, setSelected] = useState(null);
  const departments = [...new Set(demoStudents.map((student) => student.department))].sort();
  const academicYears = [...new Set(demoStudents.map((student) => student.academicYear))].sort();
  const students = useMemo(() => demoStudents.filter((student) => {
    const term = search.trim().toLowerCase();
    return (!term || student.name.toLowerCase().includes(term) || student.studentId.toLowerCase().includes(term))
      && (!department || student.department === department)
      && (!academicYear || student.academicYear === academicYear)
      && (!status || student.registrationStatus === status);
  }), [search, department, academicYear, status]);

  return <><PageTitle eyebrow="STUDENT SERVICES" title="Student directory" description="Search and filter student profiles." />
    <section className="content-card directory-card"><div className="directory-toolbar"><div className="search-field"><i className="bi bi-search" /><input value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Search name or student ID…" aria-label="Search students" /></div><select className="form-select filter-select" aria-label="Filter by department" value={department} onChange={(event) => setDepartment(event.target.value)}><option value="">All departments</option>{departments.map((item) => <option key={item}>{item}</option>)}</select><select className="form-select filter-select" aria-label="Filter by academic year" value={academicYear} onChange={(event) => setAcademicYear(event.target.value)}><option value="">All academic years</option>{academicYears.map((item) => <option key={item}>{item}</option>)}</select><select className="form-select filter-select" aria-label="Filter by status" value={status} onChange={(event) => setStatus(event.target.value)}><option value="">All statuses</option><option value="pending">Pending</option><option value="approved">Approved</option><option value="rejected">Rejected</option></select><span className="result-count">{students.length} student{students.length === 1 ? '' : 's'}</span></div>
      {students.length === 0 ? <EmptyState icon="people" title="No students found" text="Try a different search or filter." /> : <div className="table-responsive"><table className="table portal-table directory-table student-directory-table"><thead><tr><th>STUDENT ID</th><th>STUDENT NAME</th><th>EMAIL</th><th>PHONE NUMBER</th><th>DEPARTMENT</th><th>COURSE</th><th>ACADEMIC YEAR</th><th>SEMESTER</th><th>STATUS</th><th>REGISTRATION DATE</th><th>ACTIONS</th></tr></thead><tbody>{students.map((student) => <tr key={student.id}><td>{student.studentId}</td><td><strong>{student.name}</strong></td><td>{student.email}</td><td>{student.phone}</td><td>{student.department}</td><td>{student.course}</td><td>{student.academicYear}</td><td>Semester {student.semester}</td><td><StatusBadge status={student.registrationStatus} /></td><td>{formatDemoDate(student.createdAt)}</td><td><button className="btn btn-sm btn-outline-primary" onClick={() => setSelected(student)}>View details</button></td></tr>)}</tbody></table></div>}
    </section>
    {selected && <DemoStudentDetailsModal student={selected} onClose={() => setSelected(null)} />}
  </>;
}

export function DemoApprovalsPage() {
  const [activeStatus, setActiveStatus] = useState('pending');
  const [selected, setSelected] = useState(null);
  const students = demoStudents.filter((student) => student.registrationStatus === activeStatus);
  const counts = {
    pending: demoStudents.filter((student) => student.registrationStatus === 'pending').length,
    approved: demoStudents.filter((student) => student.registrationStatus === 'approved').length,
    rejected: demoStudents.filter((student) => student.registrationStatus === 'rejected').length
  };

  return <><PageTitle eyebrow="REGISTRATION REVIEW" title="Registration approvals" description="Review student applications and their current decisions." />
    <section className="content-card directory-card">
      <div className="registration-tabs" role="tablist" aria-label="Registration status">{['pending', 'approved', 'rejected'].map((status) => <button key={status} type="button" role="tab" aria-selected={activeStatus === status} className={`registration-tab ${activeStatus === status ? 'active' : ''}`} onClick={() => setActiveStatus(status)}>{status[0].toUpperCase() + status.slice(1)} <span>{counts[status]}</span></button>)}</div>
      {students.length === 0 ? <EmptyState icon="person-check" title={`No ${activeStatus} registrations`} text={`There are no ${activeStatus} applications to show.`} /> : <div className="table-responsive"><table className="table portal-table directory-table"><thead>{activeStatus === 'pending' ? <tr><th>STUDENT ID</th><th>STUDENT NAME</th><th>EMAIL</th><th>DEPARTMENT</th><th>COURSE</th><th>REGISTRATION DATE</th><th>ACTIONS</th></tr> : activeStatus === 'approved' ? <tr><th>STUDENT ID</th><th>STUDENT NAME</th><th>DEPARTMENT</th><th>COURSE</th><th>APPROVAL DATE</th><th>STATUS</th><th>ACTIONS</th></tr> : <tr><th>STUDENT ID</th><th>STUDENT NAME</th><th>DEPARTMENT</th><th>REJECTION REASON</th><th>REJECTION DATE</th><th>STATUS</th><th>ACTIONS</th></tr>}</thead><tbody>{students.map((student) => <tr key={student.id}><td>{student.studentId}</td><td><strong>{student.name}</strong></td>{activeStatus === 'pending' ? <><td>{student.email}</td><td>{student.department}</td><td>{student.course}</td><td>{formatDemoDate(student.createdAt)}</td></> : activeStatus === 'approved' ? <><td>{student.department}</td><td>{student.course}</td><td>{formatDemoDate(student.approvedAt)}</td><td><StatusBadge status={student.registrationStatus} /></td></> : <><td>{student.department}</td><td>{student.rejectionReason}</td><td>{formatDemoDate(student.rejectedAt)}</td><td><StatusBadge status={student.registrationStatus} /></td></>}<td><button className="btn btn-sm btn-outline-primary" onClick={() => setSelected(student)}>View details</button></td></tr>)}</tbody></table></div>}
    </section>
    {selected && <DemoStudentDetailsModal student={selected} onClose={() => setSelected(null)} />}
  </>;
}

export function DemoAcademicManagementPage() {
  const [studentId, setStudentId] = useState('');
  const students = demoStudents.filter((student) => !studentId || student.studentId === studentId);
  const visibleIds = new Set(students.map((student) => student.studentId));
  const records = demoRecords.filter((record) => visibleIds.has(record.studentId));
  const attendance = demoAttendance.filter((record) => visibleIds.has(record.studentId));

  return <><PageTitle eyebrow="ACADEMIC SERVICES" title="Academic records & attendance" description="Review sample results and attendance in the administrator workspace." />
    <section className="content-card student-selector-card"><label className="form-label" htmlFor="student-filter">Select student</label><select id="student-filter" className="form-select" value={studentId} onChange={(event) => setStudentId(event.target.value)}><option value="">All students</option>{demoStudents.map((student) => <option key={student.id} value={student.studentId}>{student.name} · {student.studentId}</option>)}</select></section>
    <section className="content-card academic-record-table-card"><SectionHeading title="Academic records" />{records.length ? <div className="table-responsive"><table className="table portal-table"><thead><tr><th>STUDENT</th><th>SUBJECT</th><th>SUBJECT CODE</th><th>ASSIGNMENT</th><th>INTERNAL</th><th>EXTERNAL</th><th>TOTAL / 300</th><th>GRADE</th></tr></thead><tbody>{records.map((record) => <tr key={record.id}><td>{record.studentId}</td><td><strong>{record.subject}</strong></td><td>{record.subjectCode}</td><td>{record.assignmentMarks}</td><td>{record.internalMarks}</td><td>{record.externalMarks}</td><td>{record.totalMarks}</td><td><span className="grade-pill">{record.grade}</span></td></tr>)}</tbody></table></div> : <EmptyState icon="journal-text" title="No results yet" text="No academic records match this selection." />}</section>
    <section className="content-card academic-record-table-card"><SectionHeading title="Attendance" />{attendance.length ? <div className="table-responsive"><table className="table portal-table"><thead><tr><th>STUDENT</th><th>SUBJECT</th><th>ATTENDED</th><th>TOTAL CLASSES</th><th>ATTENDANCE</th></tr></thead><tbody>{attendance.map((item) => <tr key={item.id}><td>{item.studentId}</td><td><strong>{item.subject}</strong></td><td>{item.attendedClasses}</td><td>{item.totalClasses}</td><td>{item.attendancePercentage}%</td></tr>)}</tbody></table></div> : <EmptyState icon="calendar2-check" title="No attendance records" text="No attendance matches this selection." />}</section>
  </>;
}

export function DemoReportsPage() {
  const approved = demoStudents.filter((student) => student.registrationStatus === 'approved').length;
  const pending = demoStudents.filter((student) => student.registrationStatus === 'pending').length;

  return <><PageTitle eyebrow="INSIGHTS & COMMUNICATION" title="Reports & notifications" description="Registration overview and campus announcements." />
    <div className="report-summary-grid"><div className="report-summary"><span className="metric-icon metric-blue"><i className="bi bi-people" /></span><div><small>TOTAL STUDENTS</small><strong>{demoStudents.length}</strong></div></div><div className="report-summary"><span className="metric-icon metric-green"><i className="bi bi-person-check" /></span><div><small>APPROVED</small><strong>{approved}</strong></div></div><div className="report-summary"><span className="metric-icon metric-gold"><i className="bi bi-hourglass-split" /></span><div><small>PENDING REVIEW</small><strong>{pending}</strong></div></div></div>
    <section className="content-card notification-admin-list"><SectionHeading title="Notifications" /><div className="notification-list">{demoNotifications.map((item) => <article className="notification-item" key={item.id}><span className="notification-type-icon"><i className="bi bi-bell" /></span><div className="notification-copy"><strong>{item.title}</strong><p>{item.message}</p><small>{item.category} · {item.date}</small></div></article>)}</div></section>
  </>;
}

