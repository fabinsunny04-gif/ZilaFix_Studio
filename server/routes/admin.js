import express from 'express';
import { getFirestore } from 'firebase-admin/firestore';

const router = express.Router();

// Apply middleware to all admin routes
// In a full implementation, uncomment this:
// router.use(verifyAdmin);

router.get('/issues', async (req, res) => {
  try {
    const db = getFirestore();
    const snapshot = await db.collection('issues').orderBy('createdAt', 'desc').get();
    const issues = [];
    snapshot.forEach(doc => issues.push({ id: doc.id, ...doc.data() }));
    res.json(issues);
  } catch(e) {
    res.status(500).json({ error: 'Failed to fetch' });
  }
});

router.patch('/issue/:id', async (req, res) => {
  try {
    const { status } = req.body;
    const db = getFirestore();
    await db.collection('issues').doc(req.params.id).update({
      status,
      updatedAt: new Date()
    });
    res.json({ success: true });
  } catch(e) {
    res.status(500).json({ error: 'Failed to update issue' });
  }
});

router.delete('/issue/:id', async (req, res) => {
  try {
    console.log("Attempting to delete issue:", req.params.id);
    const db = getFirestore();
    await db.collection('issues').doc(req.params.id).delete();
    console.log("Successfully deleted issue:", req.params.id);
    res.json({ success: true });
  } catch(e) {
    console.error("Error deleting issue in backend:", e);
    res.status(500).json({ error: 'Failed to delete issue', details: e.message });
  }
});

router.get('/users', async (req, res) => {
  try {
    const db = getFirestore();
    const snapshot = await db.collection('users').orderBy('createdAt', 'desc').get();
    const users = [];
    snapshot.forEach(doc => users.push({ id: doc.id, ...doc.data() }));
    res.json(users);
  } catch(e) {
    res.status(500).json({ error: 'Failed to fetch users' });
  }
});

router.patch('/user/:id', async (req, res) => {
  try {
    const { role } = req.body;
    const db = getFirestore();
    await db.collection('users').doc(req.params.id).update({ role });
    res.json({ success: true });
  } catch(e) {
    res.status(500).json({ error: 'Failed to update user' });
  }
});

export default router;
