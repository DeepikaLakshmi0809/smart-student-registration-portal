const { createInterface } = require('node:readline/promises');
const { applicationDefault, initializeApp } = require('firebase-admin/app');
const { getAuth } = require('firebase-admin/auth');

async function grantAdminClaim() {
  const uid = process.argv[2]?.trim();
  const projectId = process.env.FIREBASE_PROJECT_ID?.trim();

  if (!uid || !projectId) {
    throw new Error('Set FIREBASE_PROJECT_ID and pass the existing Firebase Auth UID.');
  }
  if (process.env.GOOGLE_APPLICATION_CREDENTIALS) {
    throw new Error('Unset GOOGLE_APPLICATION_CREDENTIALS and authenticate with Google ADC before provisioning.');
  }
  if (!process.stdin.isTTY || !process.stdout.isTTY) {
    throw new Error('Admin provisioning requires an interactive terminal for UID confirmation.');
  }

  initializeApp({ credential: applicationDefault(), projectId });
  const adminAuth = getAuth();
  const account = await adminAuth.getUser(uid);
  if (account.customClaims?.admin === true) {
    throw new Error(`UID ${uid} already has the admin claim; no changes were made.`);
  }

  console.log(`Project: ${projectId}`);
  console.log(`Target UID: ${account.uid}`);
  console.log(`Target email: ${account.email || '(none)'}`);
  const prompt = createInterface({ input: process.stdin, output: process.stdout });
  let confirmation;
  try {
    confirmation = await prompt.question('Type the target UID to grant admin access: ');
  } finally {
    prompt.close();
  }
  if (confirmation.trim() !== account.uid) {
    throw new Error('UID confirmation did not match; no changes were made.');
  }

  await adminAuth.setCustomUserClaims(account.uid, {
    ...(account.customClaims || {}),
    admin: true
  });
  const updatedAccount = await adminAuth.getUser(account.uid);
  if (updatedAccount.customClaims?.admin !== true) {
    throw new Error(`Could not verify the admin claim for UID ${account.uid}.`);
  }
  console.log(`Granted the admin custom claim to UID ${account.uid}. Sign out and back in to refresh the token.`);
}

grantAdminClaim().catch((error) => {
  console.error(error.message);
  process.exitCode = 1;
});
