import express from 'express';
import { getFirestore } from 'firebase-admin/firestore';

const router = express.Router();

router.get('/dashboard', async (req, res) => {
  try {
    const db = getFirestore();
    
    // In a real app we'd aggregate carefully, for demo we just fetch and count
    const issuesSnapshot = await db.collection('issues').get();
    let total = 0, verified = 0, resolved = 0, escalated = 0, waReports = 0;
    const categoryCount = {};
    const statusCount = {};
    
    issuesSnapshot.forEach(doc => {
      const data = doc.data();
      total++;
      if (data.status === 'verified') verified++;
      if (data.status === 'resolved') resolved++;
      if (data.status === 'escalated') escalated++;
      if (data.reportedVia === 'whatsapp') waReports++;
      
      categoryCount[data.category] = (categoryCount[data.category] || 0) + 1;
      statusCount[data.status] = (statusCount[data.status] || 0) + 1;
    });

    // Formatting for charts
    const categoryData = Object.keys(categoryCount).map(name => ({ name, value: categoryCount[name] }));
    const statusData = Object.keys(statusCount).map(name => ({ name, value: statusCount[name] }));

    res.json({
      summary: { total, verified, resolved, escalated, waReports },
      categoryData,
      statusData
    });
  } catch (error) {
    res.status(500).json({ error: 'Failed to load dashboard data', summary: {}, categoryData: [], statusData: [] });
  }
});

router.get('/leaderboard', async (req, res) => {
  try {
    const db = getFirestore();
    const snapshot = await db.collection('users').orderBy('points', 'desc').limit(10).get();
    const users = [];
    snapshot.forEach(doc => {
      const data = doc.data();
      users.push({ id: doc.id, name: data.name, points: data.points, badges: data.badges || [] });
    });
    res.json(users);
  } catch(error) {
    res.status(500).json({ error: 'Failed to load leaderboard', users: [] });
  }
});

router.get('/agent-logs', async (req, res) => {
  try {
    const db = getFirestore();
    const snapshot = await db.collection('agent_logs').orderBy('timestamp', 'desc').limit(50).get();
    const logs = [];
    snapshot.forEach(doc => {
      logs.push({ id: doc.id, ...doc.data() });
    });
    res.json(logs);
  } catch(error) {
    res.status(500).json({ error: 'Failed to load logs', logs: [] });
  }
});

export default router;
