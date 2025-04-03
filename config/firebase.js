const admin = require('firebase-admin');

try {
  // Decode base64
  const serviceAccountBase64 = process.env.FIREBASE_CONFIG_B64;
  if (!serviceAccountBase64) {
    throw new Error("Missing FIREBASE_CONFIG_B64 in environment");
  }

  const serviceAccountJson = Buffer.from(serviceAccountBase64, 'base64').toString('utf-8');
  const serviceAccount = JSON.parse(serviceAccountJson);

  admin.initializeApp({
    credential: admin.credential.cert(serviceAccount)
  });

  console.log('✅ Firebase Admin SDK initialized');
} catch (err) {
  console.error('🔥 Firebase initialization error:', err);
  throw err;
}

module.exports = admin;
