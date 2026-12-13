const { initializeApp } = require('firebase-admin/app');
const { getAuth } = require('firebase-admin/auth');
const { getFirestore } = require('firebase-admin/firestore');
const { getStorage } = require('firebase-admin/storage');
const { HttpsError, onCall } = require('firebase-functions/v2/https');

initializeApp();

exports.removeStudent = onCall(async (request) => {
  if (!request.auth || request.auth.token.admin !== true) {
    throw new HttpsError('permission-denied', 'An administrator account is required.');
  }

  const uid = request.data?.uid;
  if (typeof uid !== 'string' || !uid || uid === request.auth.uid) {
    throw new HttpsError('invalid-argument', 'A valid student account ID is required.');
  }

  const db = getFirestore();
  const profileRef = db.collection('users').doc(uid);
  const profile = await profileRef.get();
  if (!profile.exists || profile.data().role !== 'student') {
    throw new HttpsError('not-found', 'The student profile was not found.');
  }

  await profileRef.update({ accountStatus: 'deleted' });

  try {
    await getAuth().deleteUser(uid);
  } catch (error) {
    if (error.code !== 'auth/user-not-found') {
      throw new HttpsError('internal', 'The profile is disabled, but its Firebase Auth account could not be removed.');
    }
  }

  const [records, attendance, legacyRecords, legacyAttendance] = await Promise.all([
    profileRef.collection('academicRecords').get(),
    profileRef.collection('attendance').get(),
    db.collection('academicRecords').where('studentUid', '==', uid).get(),
    db.collection('attendance').where('studentUid', '==', uid).get()
  ]);
  const [profilePhotos] = await getStorage().bucket().getFiles({
    prefix: `studentProfiles/${uid}/`
  });
  await Promise.all(profilePhotos.map((file) => file.delete()));
  const references = [
    ...records.docs.map((item) => item.ref),
    ...attendance.docs.map((item) => item.ref),
    ...legacyRecords.docs.map((item) => item.ref),
    ...legacyAttendance.docs.map((item) => item.ref),
    profileRef
  ];

  for (let offset = 0; offset < references.length; offset += 450) {
    const batch = db.batch();
    references.slice(offset, offset + 450).forEach((reference) => batch.delete(reference));
    await batch.commit();
  }

  return { removed: true };
});
