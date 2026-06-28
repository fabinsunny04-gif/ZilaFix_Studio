import express from 'express';
import { getFirestore } from 'firebase-admin/firestore';

const router = express.Router();

router.get('/issues', async (req, res) => {
  try {
    const db = getFirestore();
    const snapshot = await db.collection('issues')
      .where('status', 'in', ['open', 'verified', 'escalated'])
      .get();
    
    const issues = [];
    snapshot.forEach(doc => {
      issues.push({ id: doc.id, ...doc.data() });
    });
    res.json(issues);
  } catch (error) {
    res.status(500).json({ error: 'Failed to fetch issues', issues: [] });
  }
});

router.get('/issue/:id', async (req, res) => {
  try {
    const db = getFirestore();
    const doc = await db.collection('issues').doc(req.params.id).get();
    if (!doc.exists) {
      return res.status(404).json({ error: 'Issue not found' });
    }
    res.json({ id: doc.id, ...doc.data() });
  } catch (error) {
    res.status(500).json({ error: 'Failed to fetch issue' });
  }
});

export default router;
