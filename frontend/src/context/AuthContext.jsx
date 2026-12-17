import {
  createContext,
  useContext,
  useEffect,
  useMemo,
  useState
} from 'react';
import {
  createUserWithEmailAndPassword,
  onAuthStateChanged,
  signInWithEmailAndPassword,
  signOut as firebaseSignOut
} from 'firebase/auth';
import {
  doc,
  getDoc,
  serverTimestamp,
  setDoc
} from 'firebase/firestore';
import { auth, db } from '../firebase/config';

const AuthContext = createContext(null);

function toPortalUser(firebaseUser, profile, isAdmin) {
  return {
    id: firebaseUser.uid,
    uid: firebaseUser.uid,
    email: firebaseUser.email,
    ...profile,
    role: isAdmin ? 'admin' : 'student'
  };
}

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => onAuthStateChanged(auth, async (firebaseUser) => {
    if (!firebaseUser) {
      setUser(null);
      setLoading(false);
      return;
    }

    setLoading(true);
    try {
      const [token, profileSnapshot] = await Promise.all([
        firebaseUser.getIdTokenResult(),
        getDoc(doc(db, 'users', firebaseUser.uid))
      ]);
      const isAdmin = token.claims.admin === true;

      if (!profileSnapshot.exists() && !isAdmin) {
        setUser(null);
        return;
      }

      const profile = profileSnapshot.exists() ? profileSnapshot.data() : {};
      if (!isAdmin && (profile.role !== 'student' || profile.accountStatus === 'deleted')) {
        setUser(null);
        return;
      }

      setUser(toPortalUser(firebaseUser, profile, isAdmin));
    } catch (error) {
      console.error('Authentication error:', error);
      setUser(null);
    } finally {
      setLoading(false);
    }
  }), []);

  const registerStudent = async (values) => {
    const result = await createUserWithEmailAndPassword(
      auth,
      values.email.trim().toLowerCase(),
      values.password
    );
    const studentId = `STU-${result.user.uid.slice(0, 8).toUpperCase()}`;
    const studentData = {
      name: values.name.trim(),
      email: result.user.email,
      phone: values.phone.trim(),
      dateOfBirth: values.dateOfBirth,
      gender: values.gender,
      address: values.address.trim(),
      department: values.department.trim(),
      course: values.course.trim(),
      academicYear: values.academicYear.trim(),
      semester: Number(values.semester),
      studentId,
      role: 'student',
      registrationStatus: 'pending',
      createdAt: serverTimestamp()
    };

    await setDoc(doc(db, 'users', result.user.uid), studentData);
    setUser(toPortalUser(result.user, studentData, false));
    return { user: toPortalUser(result.user, studentData, false), studentId };
  };

  const signInWithRole = async (credentials, requiredRole) => {
    const result = await signInWithEmailAndPassword(
      auth,
      credentials.email.trim().toLowerCase(),
      credentials.password
    );
    try {
      const [token, profileSnapshot] = await Promise.all([
        result.user.getIdTokenResult(true),
        getDoc(doc(db, 'users', result.user.uid))
      ]);
      const isAdmin = token.claims.admin === true;
      const profile = profileSnapshot.exists() ? profileSnapshot.data() : {};

      const isStudent = !isAdmin
        && profileSnapshot.exists()
        && profile.role === 'student'
        && profile.accountStatus !== 'deleted';
      if ((requiredRole === 'admin' && !isAdmin)
        || (requiredRole === 'student' && !isStudent)) {
        throw new Error('You do not have access to this login.');
      }

      const userData = toPortalUser(result.user, profile, isAdmin);
      setUser(userData);
      return userData;
    } catch (error) {
      await firebaseSignOut(auth);
      setUser(null);
      throw error;
    }
  };

  const signIn = (credentials) => signInWithRole(credentials, 'student');
  const signInAdmin = (credentials) => signInWithRole(credentials, 'admin');

  const signOut = async () => {
    await firebaseSignOut(auth);
    setUser(null);
  };

  const value = useMemo(
    () => ({ user, loading, signIn, signInAdmin, signOut, registerStudent, setUser }),
    [user, loading]
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const value = useContext(AuthContext);
  if (!value) throw new Error('useAuth must be used within AuthProvider');
  return value;
}
