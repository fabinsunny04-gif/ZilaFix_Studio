import cron from 'node-cron';
import admin from 'firebase-admin';
import { getFirestore, FieldValue } from 'firebase-admin/firestore';
import { GoogleGenerativeAI } from '@google/generative-ai';

const genAI = new GoogleGenerativeAI(process.env.GEMINI_API_KEY || 'dummy');

export const startAgentLoop = () => {
  // Run every hour at minute 0
  cron.schedule('0 * * * *', async () => {
    console.log("Running hourly AI Agent Loop...");
    try {
      const db = getFirestore();
      
      // 1. ESCALATE: verified + severity >= 4 + age > 24hrs
      const oneDayAgo = new Date(Date.now() - 24 * 60 * 60 * 1000);
      const escalateSnapshot = await db.collection('issues')
        .where('status', '==', 'verified')
        .where('severity', '>=', 4)
        .get();
        
      escalateSnapshot.forEach(async (doc) => {
        const data = doc.data();
        if (data.createdAt && data.createdAt.toDate() < oneDayAgo) {
          await db.collection('issues').doc(doc.id).update({
            status: 'escalated',
            updatedAt: FieldValue.serverTimestamp()
          });
          
          await db.collection('agent_logs').add({
            action: 'escalate',
            issueId: doc.id,
            details: `Escalated issue ${doc.id} due to high severity and age > 24h`,
            timestamp: FieldValue.serverTimestamp()
          });
          console.log(`Agent escalated issue: ${doc.id}`);
        }
      });

      // 2. PREDICT: Analyze all open/verified issues for clusters
      // A full implementation would group by lat/lng proximity and category
      // For demo, we just fetch a subset and ask Gemini
      if (process.env.GEMINI_API_KEY) {
        const issuesSnapshot = await db.collection('issues')
          .where('status', 'in', ['open', 'verified'])
          .limit(50)
          .get();
        
        const issuesForPrompt = [];
        issuesSnapshot.forEach(doc => {
          issuesForPrompt.push({ id: doc.id, category: doc.data().category, severity: doc.data().severity, address: doc.data().address });
        });

        if (issuesForPrompt.length > 3) {
          const model = genAI.getGenerativeModel({ model: "gemini-2.0-flash" });
          const prompt = `You are an autonomous civic AI agent for ZilaFix.ai. 
Analyze these clustered issue reports: ${JSON.stringify(issuesForPrompt)}.
Identify if multiple nearby reports suggest a larger underlying problem.
Return ONLY valid JSON:
{
  "hasPrediction": true | false,
  "area": "area name from addresses",
  "alertMessage": "one sentence describing the predicted root cause",
  "severity": "low" | "medium" | "high"
}`;
          const result = await model.generateContent(prompt);
          let text = result.response.text().replace(/```json/g, '').replace(/```/g, '').trim();
          const prediction = JSON.parse(text);
          
          if (prediction.hasPrediction) {
            await db.collection('predictions').add({
              area: prediction.area,
              issueType: "Cluster",
              count: issuesForPrompt.length,
              alertMessage: prediction.alertMessage,
              severity: prediction.severity,
              createdAt: FieldValue.serverTimestamp()
            });
            
            await db.collection('agent_logs').add({
              action: 'predict',
              issueId: null,
              details: prediction.alertMessage,
              timestamp: FieldValue.serverTimestamp()
            });
            console.log(`Agent made prediction: ${prediction.alertMessage}`);
          }
        }
      }

    } catch (error) {
      console.error("Agent Loop Error:", error);
      try {
        await getFirestore().collection('agent_logs').add({
          action: 'error',
          issueId: null,
          details: error.message,
          timestamp: FieldValue.serverTimestamp()
        });
      } catch (e) {
         // Ignore
      }
    }
  });
};
