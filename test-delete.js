import { getFirestore } from 'firebase-admin/firestore';
import { initializeApp, cert } from 'firebase-admin/app';
import 'dotenv/config';

try {
  let privateKey = process.env.FIREBASE_PRIVATE_KEY;
  if (privateKey.startsWith('"') && privateKey.endsWith('"')) {
      privateKey = privateKey.slice(1, -1);
  }
  privateKey = privateKey.replace(/\\n/g, '\n');

  initializeApp({
    credential: cert({
      projectId: process.env.FIREBASE_PROJECT_ID,
      clientEmail: process.env.FIREBASE_CLIENT_EMAIL,
      privateKey: privateKey,
    })
  });
} catch(e) {}

const db = getFirestore();

async function testDelete() {
  console.log("Inserting fake issue...");
  const docRef = await db.collection('issues').add({ title: "Test Issue", status: "open" });
  console.log("Created issue with ID:", docRef.id);
  
  console.log("Fetching issue via HTTP...");
  const res = await fetch(`http://localhost:3000/api/admin/issue/${docRef.id}`, { method: 'DELETE' });
  console.log("HTTP status:", res.status);
  const text = await res.text();
  console.log("HTTP response:", text);
}

testDelete();
