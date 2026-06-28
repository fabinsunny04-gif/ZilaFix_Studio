import express from 'express';
import { getFirestore, FieldValue } from 'firebase-admin/firestore';

const router = express.Router();

router.post('/upvote/:id', async (req, res) => {
  try {
    const { userId } = req.body;
    if (!userId) return res.status(400).json({ error: 'User ID required' });

    const db = getFirestore();
    const issueRef = db.collection('issues').doc(req.params.id);
    
    await db.runTransaction(async (t) => {
      const doc = await t.get(issueRef);
      if (!doc.exists) throw new Error('Issue not found');
      
      const data = doc.data();
      const upvotedBy = data.upvotedBy || [];
      if (upvotedBy.includes(userId)) throw new Error('Already upvoted');
      
      const newUpvotes = (data.upvotes || 0) + 1;
      let newStatus = data.status;
      
      // Auto-verify at 3+ upvotes
      if (newUpvotes >= 3 && newStatus === 'open') {
        newStatus = 'verified';
      }
      
      t.update(issueRef, {
        upvotes: newUpvotes,
        upvotedBy: FieldValue.arrayUnion(userId),
        status: newStatus,
        updatedAt: FieldValue.serverTimestamp()
      });
      
      // Update user stats for verification points
      const userRef = db.collection('users').doc(userId);
      t.set(userRef, {
        totalVerifications: FieldValue.increment(1),
        points: FieldValue.increment(5)
      }, { merge: true });
    });

    res.json({ success: true });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

export default router;
