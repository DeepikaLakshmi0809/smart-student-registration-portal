import { useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import {
  applyActionCode,
  confirmPasswordReset,
  sendPasswordResetEmail
} from 'firebase/auth';
import { useAuth } from '../context/AuthContext';
import { useDemoAdmin } from '../context/DemoAdminContext';
import { Notice } from '../components/Ui';
import { auth } from '../firebase/config';

function getErrorMessage(error) {
  return error.message || 'Something went wrong. Please try again.';
}

const initialRegistration = {
  name: '', email: '', phone: '', dateOfBirth: '', gender: '', department: '',
  course: '', academicYear: '', semester: '', address: '', password: '', confirmPassword: ''
};

function PublicBrand() {
  return <Link to="/" className="brand-lockup public-brand"><span className="brand-icon"><i className="bi bi-mortarboard-fill" /></span><span><small>STUDENT PORTAL</small></span></Link>;
}

export function HomePage() {
  return (
    <div className="landing-page">
      <header className="landing-nav"><PublicBrand /><nav><a href="#services">Services</a><a href="#about">About</a><Link to="/admin/login">Staff access</Link><Link className="btn btn-outline-primary btn-sm" to="/login">Sign in</Link></nav></header>
      <main>
        <section className="hero-section">
          <div className="hero-copy"><div className="hero-kicker"><span /> YOUR CAMPUS, CONNECTED</div><h1>Your academic journey,<br /><em>all in one place.</em></h1><p>Meet the simpler way to manage your student life. Keep your profile, academic progress and campus updates together in one secure space.</p><div className="hero-actions"><Link className="btn btn-primary btn-lg" to="/register">Get started <i className="bi bi-arrow-up-right" /></Link><Link className="text-link" to="/login">Already a student? Sign in <i className="bi bi-arrow-right" /></Link></div><div className="hero-proof"><div className="proof-avatars"><span>A</span><span>M</span><span>J</span><span><i className="bi bi-plus" /></span></div><span>One connected campus community</span></div></div>
          <div className="hero-visual"><div className="hero-orbit orbit-one" /><div className="hero-orbit orbit-two" /><div className="hero-glow" /><div className="hero-card main-hero-card"><div className="mock-card-top"><span className="mock-brand"><i className="bi bi-mortarboard-fill" /> northstar</span><span className="mock-menu"><i className="bi bi-three-dots" /></span></div><div className="mock-welcome">A GLIMPSE INSIDE YOUR STUDENT PORTAL</div><h3>Your campus, at a glance <span>✦</span></h3><p>Everything you need, all in one place.</p><div className="mock-course"><div className="course-icon"><i className="bi bi-code-slash" /></div><div><small>YOUR PROGRAM</small><strong>Your academic journey</strong></div><span className="mock-arrow"><i className="bi bi-arrow-up-right" /></span></div><div className="mock-progress-head"><span>Profile completion</span><b>—</b></div><div className="mock-progress"><span /></div><div className="mock-footer"><span><i className="bi bi-check-circle-fill" /> Registration status</span><span>View profile <i className="bi bi-arrow-right" /></span></div></div><div className="floating-note"><span className="note-icon"><i className="bi bi-bell-fill" /></span><span><strong>Campus updates</strong><small>Right when they matter</small></span><i className="bi bi-check-circle-fill note-check" /></div><div className="floating-mark"><div className="mark-ring"><span><i className="bi bi-journal-check" /></span></div><span>Academic records</span></div><div className="hero-sparkle sparkle-a">✦</div><div className="hero-sparkle sparkle-b">✧</div></div>
        </section>
        <section className="landing-stats"><div><strong>One portal</strong><span>Everything you need</span></div><div><strong>Real-time</strong><span>Updates that matter</span></div><div><strong>Always on</strong><span>Access from anywhere</span></div><div><strong>Secure by design</strong><span>Your information stays yours</span></div></section>
        <section className="features-section" id="services"><div className="section-intro"><div className="eyebrow">BUILT AROUND YOU</div><h2>Less admin. More <em>possibility.</em></h2><p>Everything you need to stay on top of your studies, without the paperwork.</p></div><div className="feature-grid"><article className="feature-card"><span className="feature-icon icon-blue"><i className="bi bi-person-lines-fill" /></span><h3>Your profile, in your hands</h3><p>Keep your contact details and student information up to date from any device.</p></article><article className="feature-card"><span className="feature-icon icon-green"><i className="bi bi-graph-up-arrow" /></span><h3>Progress you can see</h3><p>Check semester results and attendance in one clear, easy-to-read view.</p></article><article className="feature-card"><span className="feature-icon icon-gold"><i className="bi bi-bell" /></span><h3>Never miss a moment</h3><p>Stay informed about registration, campus announcements and academic updates.</p></article></div></section>
        <section className="landing-cta" id="about"><div><div className="eyebrow">YOUR NEXT CHAPTER STARTS HERE</div><h2>Make room for what<br />really matters.</h2><p>Join your campus community online and make the most of every semester.</p></div><Link className="btn btn-light btn-lg" to="/register">Create your account <i className="bi bi-arrow-up-right" /></Link></section>
      </main>
      <footer className="landing-footer"><PublicBrand /><span>© {new Date().getFullYear()} SRKR Engineering College</span><a href="mailto:studentservices@example.edu">Contact student services <i className="bi bi-arrow-up-right" /></a></footer>
    </div>
  );
}

export function LoginPage({ admin = false }) {
  const { signIn, signOut } = useAuth();
  const { startDemoSession } = useDemoAdmin();
  const navigate = useNavigate();
  const [values, setValues] = useState({ email: '', password: '' });
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const submit = async (event) => {
    event.preventDefault();
    setError('');
    setBusy(true);
    try {
      if (admin) {
        if (!import.meta.env.DEV) {
          throw new Error('Administrator sign in is available in the local development environment only.');
        }
        const email = values.email.trim();
        if (!email || !values.password.trim()) {
          throw new Error('Enter a non-empty email and password to continue.');
        }
        await signOut();
        startDemoSession(email);
        navigate('/admin/dashboard', { replace: true });
        return;
      }
      const user = await signIn(values);
      navigate(user.role === 'admin' ? '/admin/dashboard' : '/dashboard', { replace: true });
    } catch (requestError) { setError(getErrorMessage(requestError)); }
    finally { setBusy(false); }
  };
  return (
    <div className="auth-page"><div className="auth-decoration"><PublicBrand /><div className="auth-deco-copy"><span>WELCOME BACK</span><h1>Good to have<br />you <em>here.</em></h1><p>Your campus journey is waiting right where you left it.</p><div className="auth-deco-line" /></div><div className="auth-deco-footer">A smarter campus experience. <i className="bi bi-stars" /></div></div>
      <div className="auth-panel"><div className="auth-panel-inner"><Link className="back-home" to="/"><i className="bi bi-arrow-left" /> Back to home</Link><div className="auth-heading"><div className="eyebrow">{admin ? 'STAFF ACCESS' : 'STUDENT ACCESS'}</div><h2>{admin ? 'Administrator sign in' : 'Welcome back'}</h2><p>{admin ? 'Enter your email and password to continue.' : 'Enter your details to access your student portal.'}</p></div><Notice kind="danger">{error}</Notice><form onSubmit={submit} className="portal-form">
        <label className="form-label">Email address</label><div className="input-icon-wrap"><i className="bi bi-envelope" /><input className="form-control" type={admin ? 'text' : 'email'} autoComplete="email" inputMode="email" required placeholder="you@college.edu" value={values.email} onChange={(e) => setValues({ ...values, email: e.target.value })} /></div>
        <div className="label-row"><label className="form-label">Password</label>{!admin && <Link to="/forgot-password">Forgot password?</Link>}</div><div className="input-icon-wrap"><i className="bi bi-lock" /><input className="form-control" type={showPassword ? 'text' : 'password'} autoComplete="current-password" required placeholder="Enter your password" value={values.password} onChange={(e) => setValues({ ...values, password: e.target.value })} /><button type="button" className="input-trailing" onClick={() => setShowPassword(!showPassword)} aria-label={showPassword ? 'Hide password' : 'Show password'}><i className={`bi bi-eye${showPassword ? '-slash' : ''}`} /></button></div>
        <button className="btn btn-primary auth-submit" disabled={busy}>{busy ? 'Signing in…' : 'Sign in'} <i className="bi bi-arrow-right" /></button>
      </form>{!admin && <p className="auth-switch">New to SRKR Engineering College? <Link to="/register">Create an account</Link></p>}{admin && <p className="auth-switch"><Link to="/login">Student sign in</Link></p>}<div className="auth-security"><i className="bi bi-shield-lock" /> {admin ? 'Administrator workspace access.' : 'Your information is protected with secure encryption.'}</div></div></div>
    </div>
  );
}

export function RegisterPage() {
  const { registerStudent } = useAuth();
  const [values, setValues] = useState(initialRegistration);
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');
  const [studentId, setStudentId] = useState('');
  const [busy, setBusy] = useState(false);
  const update = (key) => (event) => setValues({ ...values, [key]: event.target.value });
  const submit = async (event) => {
    event.preventDefault();
    setError('');
    setSuccess('');
    if (values.password !== values.confirmPassword) return setError('Your passwords do not match.');
    setBusy(true);
    try {
      const payload = { ...values };
      delete payload.confirmPassword;
      const result = await registerStudent(payload);

setSuccess('Registration completed successfully!');
setStudentId(result.studentId);
setValues(initialRegistration);
    } catch (requestError) { setError(getErrorMessage(requestError)); }
    finally { setBusy(false); }
  };
  return <div className="register-page"><header className="register-nav"><PublicBrand /><Link to="/login">Already registered? <strong>Sign in</strong></Link></header><main className="register-main"><div className="register-intro"><div className="eyebrow">START YOUR JOURNEY</div><h1>Let's get you <em>registered.</em></h1><p>A few details to get your student profile set up. You can update your contact information any time.</p><div className="register-step"><span>01</span><div><strong>Your student profile</strong><small>All fields marked * are required</small></div></div></div>
    <section className="form-card"><div className="form-card-top"><div><span className="form-card-icon"><i className="bi bi-person-plus" /></span><h2>Student registration</h2><p>Tell us a little about yourself and your studies.</p></div><span className="secure-tag"><i className="bi bi-shield-check" /> Secure form</span></div>
      {success && <Notice>{success}{studentId && <span className="student-id-inline"> Your Student ID: <strong>{studentId}</strong></span>}</Notice>}<Notice kind="danger">{error}</Notice>
      <form className="portal-form registration-form" onSubmit={submit}>
        <div className="form-section-label">PERSONAL INFORMATION</div><div className="form-grid">
          <div className="field-span-2"><label className="form-label">Full name *</label><input className="form-control" required maxLength="100" placeholder="As it appears on official documents" value={values.name} onChange={update('name')} /></div>
          <div><label className="form-label">Email address *</label><input className="form-control" required type="email" placeholder="you@college.edu" value={values.email} onChange={update('email')} /></div>
          <div><label className="form-label">Phone number *</label><input className="form-control" required type="tel" placeholder="+1 (555) 000-0000" value={values.phone} onChange={update('phone')} /></div>
          <div><label className="form-label">Date of birth *</label><input className="form-control" required type="date" max={new Date().toISOString().slice(0, 10)} value={values.dateOfBirth} onChange={update('dateOfBirth')} /></div>
          <div><label className="form-label">Gender *</label><select className="form-select" required value={values.gender} onChange={update('gender')}><option value="">Select an option</option>{['Female', 'Male', 'Non-binary', 'Prefer not to say'].map((option) => <option key={option}>{option}</option>)}</select></div>
          <div className="field-span-2"><label className="form-label">Home address *</label><textarea className="form-control" required maxLength="500" rows="2" placeholder="Street address, city, postal code" value={values.address} onChange={update('address')} /></div>
        </div>
        <div className="form-section-label section-separated">ACADEMIC INFORMATION</div><div className="form-grid">
          <div><label className="form-label">Department *</label><input className="form-control" required placeholder="e.g. Computer Science" value={values.department} onChange={update('department')} /></div>
          <div><label className="form-label">Course / program *</label><input className="form-control" required placeholder="e.g. BSc Computer Science" value={values.course} onChange={update('course')} /></div>
          <div><label className="form-label">Academic year *</label><input className="form-control" required placeholder="e.g. 2025–2026" value={values.academicYear} onChange={update('academicYear')} /></div>
          <div><label className="form-label">Current semester *</label><select className="form-select" required value={values.semester} onChange={update('semester')}><option value="">Select semester</option>{Array.from({ length: 12 }, (_, i) => <option key={i + 1} value={i + 1}>Semester {i + 1}</option>)}</select></div>
        </div>
        <div className="form-section-label section-separated">ACCOUNT SECURITY</div><div className="form-grid">
          <div><label className="form-label">Create password *</label><div className="input-with-action"><input className="form-control" required minLength="8" type={showPassword ? 'text' : 'password'} placeholder="At least 8 characters" value={values.password} onChange={update('password')} /><button type="button" className="input-trailing" onClick={() => setShowPassword(!showPassword)} aria-label="Toggle password visibility"><i className={`bi bi-eye${showPassword ? '-slash' : ''}`} /></button></div></div>
          <div><label className="form-label">Confirm password *</label><input className="form-control" required minLength="8" type={showPassword ? 'text' : 'password'} placeholder="Enter your password again" value={values.confirmPassword} onChange={update('confirmPassword')} /></div>
        </div>
        <div className="registration-submit"><span><i className="bi bi-lock" /> Your information is encrypted and secure.</span><button className="btn btn-primary btn-lg" disabled={busy}>{busy ? 'Submitting…' : 'Submit registration'} <i className="bi bi-arrow-right" /></button></div>
      </form>
    </section>
  </main><footer className="register-footer">© {new Date().getFullYear()} SRKR Engineering College <span>Need help? <a href="mailto:studentservices@example.edu">Contact student services</a></span></footer></div>;
}

export function ForgotPasswordPage() {
  const [email, setEmail] = useState('');
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');
  const submit = async (event) => {
    event.preventDefault(); setError(''); setMessage('');
    try {
      await sendPasswordResetEmail(auth, email.trim().toLowerCase(), {
        url: `${window.location.origin}/reset-password`,
        handleCodeInApp: false
      });
      setMessage('If an account exists for that email, a password reset link has been sent.');
    }
    catch (requestError) { setError(getErrorMessage(requestError)); }
  };
  return <AuthUtility title="Forgot your password?" description="Enter the email address linked to your account and we’ll send a reset link." onSubmit={submit} error={error} message={message} button="Send reset link"><label className="form-label">Email address</label><input className="form-control" type="email" required value={email} onChange={(e) => setEmail(e.target.value)} placeholder="you@college.edu" /></AuthUtility>;
}

export function ResetPasswordPage() {
  const [params] = useSearchParams();
  const token = params.get('oobCode') || params.get('token') || '';
  const navigate = useNavigate();
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');
  const submit = async (event) => {
    event.preventDefault(); setError(''); setMessage('');
    try {
      if (!token) throw new Error('This password reset link is invalid or has expired.');
      await confirmPasswordReset(auth, token, password);
      setMessage('Your password has been updated. You can now sign in.');
      setTimeout(() => navigate('/login'), 1600);
    }
    catch (requestError) { setError(getErrorMessage(requestError)); }
  };
  return <AuthUtility title="Choose a new password" description="Make it at least 8 characters and keep it somewhere safe." onSubmit={submit} error={error} message={message} button="Update password"><label className="form-label">New password</label><input className="form-control" type="password" minLength="8" required value={password} onChange={(e) => setPassword(e.target.value)} /></AuthUtility>;
}

export function VerifyEmailPage() {
  const [params] = useSearchParams();
  const token = params.get('oobCode') || params.get('token') || '';
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const verify = async () => {
    setBusy(true); setError('');
    try {
      if (!token) throw new Error('This verification link is invalid or has expired.');
      await applyActionCode(auth, token);
      setMessage('Your email address has been verified.');
    }
    catch (requestError) { setError(getErrorMessage(requestError)); }
    finally { setBusy(false); }
  };
  return <div className="utility-page"><PublicBrand /><div className="utility-card"><span className="utility-icon"><i className="bi bi-envelope-check" /></span><h1>Verify your email</h1><p>Confirm your email address to activate your student account.</p><Notice kind="danger">{error}</Notice><Notice>{message}</Notice><button className="btn btn-primary w-100" disabled={busy || !token} onClick={verify}>{busy ? 'Verifying…' : 'Verify email address'}</button><Link className="utility-back" to="/login">Return to sign in</Link></div></div>;
}

function AuthUtility({ title, description, children, onSubmit, error, message, button }) {
  return <div className="utility-page"><PublicBrand /><div className="utility-card"><span className="utility-icon"><i className="bi bi-shield-lock" /></span><div className="eyebrow">ACCOUNT SUPPORT</div><h1>{title}</h1><p>{description}</p><Notice kind="danger">{error}</Notice><Notice>{message}</Notice><form onSubmit={onSubmit} className="portal-form">{children}<button className="btn btn-primary w-100">{button} <i className="bi bi-arrow-right" /></button></form><Link className="utility-back" to="/login"><i className="bi bi-arrow-left" /> Back to sign in</Link></div></div>;
}
