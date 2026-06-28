import express from 'express';
import multer from 'multer';
import { v2 as cloudinary } from 'cloudinary';
import { GoogleGenerativeAI } from '@google/generative-ai';
import admin from 'firebase-admin';
import { getFirestore, FieldValue } from 'firebase-admin/firestore';

const router = express.Router();
const upload = multer({ storage: multer.memoryStorage() });

router.post('/upload-image', upload.single('image'), async (req, res) => {
  try {
    if (!req.file) return res.status(400).json({ error: 'No image provided' });
    const b64 = Buffer.from(req.file.buffer).toString('base64');
    const dataURI = "data:" + req.file.mimetype + ";base64," + b64;
    
    if (process.env.CLOUDINARY_API_KEY) {
      cloudinary.config({
        cloud_name: process.env.CLOUDINARY_CLOUD_NAME,
        api_key: process.env.CLOUDINARY_API_KEY,
        api_secret: process.env.CLOUDINARY_API_SECRET,
      });
      const cldRes = await cloudinary.uploader.upload(dataURI, { folder: 'zilafix' });
      res.json({ secure_url: cldRes.secure_url });
    } else {
      res.json({ secure_url: "https://via.placeholder.com/400" });
    }
  } catch (error) {
    console.error("Upload error:", error);
    res.status(500).json({ error: 'Image upload failed' });
  }
});

router.post('/report', async (req, res) => {
  try {
    const { userId, userEmail, userName, imageUrl, location, address, userDescription } = req.body;
    
    let aiResult = {
      category: "Other",
      severity: 3,
      title: "Unknown issue",
      description: "Auto-generated fallback description.",
      isInfrastructureIssue: true
    };

    let finalImageUrl = imageUrl || "https://via.placeholder.com/400";
    let isBase64 = imageUrl && imageUrl.startsWith('data:image');

    const provider = req.query.provider || 'gemini';

    const prompt = `Analyze this image. Determine if it depicts a valid civic/social issue in India (e.g. potholes, broken streetlights, illegal dumping, water leaks).
If it is a picture of a random object, food, a selfie, or something unrelated to a civic issue, set "isCivicIssue" to false.
IMPORTANT: If the image shows a pothole or road damage, classify it strictly as "Potholes" and NOT "Infrastructure".
Return JSON:
{
  "isCivicIssue": true | false,
  "category": "Potholes" | "Infrastructure" | "Waste" | "Traffic & Parking" | "Public Safety" | "Water & Sanitation" | "Social Issue" | "Other",
  "severity": 1-5,
  "title": "5-word max title",
  "description": "2-sentence max description",
  "isInfrastructureIssue": true | false
}`;

    // 1. Analyze with AI
    if (provider === 'groq' && process.env.GITHUB_API_KEY && isBase64) {
      try {
        console.log("[AI Analysis Fallback] Using model: GPT-4o (GitHub Models)");
        const ghRes = await fetch("https://models.inference.ai.azure.com/chat/completions", {
          method: "POST",
          headers: {
            "Authorization": `Bearer ${process.env.GITHUB_API_KEY}`,
            "Content-Type": "application/json"
          },
          body: JSON.stringify({
            model: "gpt-4o",
            messages: [{
              role: "user",
              content: [
                { type: "text", text: prompt },
                { type: "image_url", image_url: { url: imageUrl } }
              ]
            }],
            temperature: 0.1
          })
        });
        if (!ghRes.ok) throw new Error(await ghRes.text());
        const ghData = await ghRes.json();
        let ghText = ghData.choices[0].message.content;
        ghText = ghText.replace(/```json|```/g, '').trim();
        aiResult = JSON.parse(ghText);
      } catch (err) {
        console.error("GitHub Models fallback failed:", err.message);
        return res.status(500).json({ error: 'AI models are currently experiencing high demand. Please try again later.' });
      }
    } else if (process.env.GEMINI_API_KEY && isBase64) {
      const genAI = new GoogleGenerativeAI(process.env.GEMINI_API_KEY);
      const mimeType = imageUrl.split(';')[0].split(':')[1];
      const base64Data = imageUrl.split(',')[1];
      const imagePart = { inlineData: { data: base64Data, mimeType } };
      
      const modelsToTry = ["gemini-2.5-flash-lite", "gemini-2.0-flash", "gemini-1.5-flash-8b"];
      let success = false;
      let lastError = null;

      try {
        console.log(`[AI Analysis] Attempting fast models in parallel: ${modelsToTry.join(', ')}`);
        const promises = modelsToTry.map(async (modelName) => {
          const model = genAI.getGenerativeModel({ 
            model: modelName,
            generationConfig: {
              responseMimeType: "application/json",
              maxOutputTokens: 150,
              temperature: 0.1
            }
          });
          const result = await model.generateContent([prompt, imagePart]);
          return { result, modelName };
        });

        // Use Promise.any to get the first successful response
        const firstSuccess = await Promise.any(promises);
        console.log(`[AI Analysis] Success with model: ${firstSuccess.modelName}`);
        
        let text = firstSuccess.result.response.text();
        text = text.replace(/```json/g, '').replace(/```/g, '').trim();
        aiResult = JSON.parse(text);
        success = true;
      } catch (aggregateError) {
        console.error(`All Gemini models failed.`);
        lastError = aggregateError.errors ? aggregateError.errors[0] : aggregateError;
      }

      if (!success) {
        console.error("All Gemini models failed. Triggering fallback.");
        if (process.env.GITHUB_API_KEY) {
          return res.json({ fallbackNeeded: true });
        }
        aiResult.description = `AI Error: ${lastError?.message || 'Unknown Gemini Error'}`;
      }
    } else {
      if (!process.env.GEMINI_API_KEY && !process.env.GROQ_API_KEY) {
        aiResult.description = "API Key Error: Neither GEMINI_API_KEY nor GROQ_API_KEY is configured.";
      } else if (!isBase64) {
        aiResult.description = "Format Error: Image was not uploaded properly (Not Base64). Did you select a file?";
      }
    }

    if (aiResult.isCivicIssue === false) {
      if (userId && userId !== "anonymous") {
        try {
          const db = getFirestore();
          const userRef = db.collection('users').doc(userId);
          const userDoc = await userRef.get();
          if (userDoc.exists) {
            await userRef.update({ escalatedReports: FieldValue.increment(1) });
          } else {
            await userRef.set({ escalatedReports: 1 }, { merge: true });
          }
        } catch (e) {
          console.error("Failed to update user escalated count:", e);
        }
      }

      return res.json({ 
        success: false, 
        aiEscalated: true, 
        aiResult,
        error: "Image does not depict a valid civic issue. Flagged by AI."
      });
    }

    // 2. Upload to Cloudinary (so we don't save a massive base64 string to Firestore)
    if (process.env.CLOUDINARY_API_KEY && isBase64) {
      try {
        cloudinary.config({
          cloud_name: process.env.CLOUDINARY_CLOUD_NAME,
          api_key: process.env.CLOUDINARY_API_KEY,
          api_secret: process.env.CLOUDINARY_API_SECRET,
        });
        const cldRes = await cloudinary.uploader.upload(imageUrl, { folder: 'zilafix' });
        finalImageUrl = cldRes.secure_url;
      } catch (uploadError) {
        console.error("Cloudinary inline upload failed:", uploadError);
      }
    }

    const issue = {
      userId: userId || "anonymous",
      userEmail: userEmail || "anonymous@example.com",
      userName: userName || "Anonymous User",
      imageUrl: finalImageUrl,
      location,
      address: address || "Unknown Location",
      category: aiResult.category || "Other",
      severity: aiResult.severity || 3,
      title: aiResult.title || "Reported Issue",
      description: userDescription ? `${userDescription}\n\n---\nAI Note: ${aiResult.description || "No description provided."}` : (aiResult.description || "No description provided."),
      status: "open",
      upvotes: 0,
      upvotedBy: [],
      mergedInto: null,
      statusHistory: [{ status: "open", timestamp: new Date(), changedBy: "system" }],
      createdAt: new Date(),
      updatedAt: new Date(),
    };

    // 3. Save to firestore if initialized
    let issueId = "temp-id-" + Date.now();
    try {
      const db = getFirestore();
      const docRef = await db.collection('issues').add(issue);
      issueId = docRef.id;
      
      // Update user stats
      if (userId) {
        const userRef = db.collection('users').doc(userId);
        const userDoc = await userRef.get();
        if (userDoc.exists) {
          const currentData = userDoc.data();
          await userRef.update({
            totalReports: (currentData.totalReports || 0) + 1,
            points: (currentData.points || 0) + 10
          });
        } else {
          await userRef.set({
            totalReports: 1,
            points: 10
          }, { merge: true });
        }
      }
    } catch(e) {
      console.log("Firestore saving skipped (Not configured):", e.message);
    }

    res.json({ success: true, issueId, aiResult });
  } catch (error) {
    console.error("Report error:", error);
    res.status(500).json({ error: 'Failed to process report' });
  }
});

router.post('/verify-image', async (req, res) => {
  try {
    const { issueId, imageUrl, userId } = req.body;
    const provider = req.query.provider || 'gemini';
    if (!issueId || !imageUrl || !userId) return res.status(400).json({ error: 'Missing required fields' });

    const db = getFirestore();
    const issueRef = db.collection('issues').doc(issueId);
    const issueDoc = await issueRef.get();
    
    if (!issueDoc.exists) return res.status(404).json({ error: 'Issue not found' });
    const issueData = issueDoc.data();

    let matches = false;
    let aiReasoning = "AI Check failed";
    let isBase64 = imageUrl.startsWith('data:image');

    const prompt = `This is a new image submitted by a user to verify a previously reported civic issue.
The original issue is titled: "${issueData.title}" and the category is "${issueData.category}".
Does this new image show the same issue? 
Return JSON: { "matches": true | false, "reasoning": "1 sentence explanation" }`;

    // 1. Analyze with AI
    if (provider === 'groq' && process.env.GITHUB_API_KEY && isBase64) {
      try {
        console.log("[AI Verification Fallback] Using model: GPT-4o (GitHub Models)");
        const ghRes = await fetch("https://models.inference.ai.azure.com/chat/completions", {
          method: "POST",
          headers: {
            "Authorization": `Bearer ${process.env.GITHUB_API_KEY}`,
            "Content-Type": "application/json"
          },
          body: JSON.stringify({
            model: "gpt-4o",
            messages: [{
              role: "user",
              content: [
                { type: "text", text: prompt },
                { type: "image_url", image_url: { url: imageUrl } }
              ]
            }],
            temperature: 0.1
          })
        });
        if (!ghRes.ok) throw new Error(await ghRes.text());
        const ghData = await ghRes.json();
        let ghText = ghData.choices[0].message.content;
        ghText = ghText.replace(/```json|```/g, '').trim();
        const aiResult = JSON.parse(ghText);
        matches = aiResult.matches;
        aiReasoning = aiResult.reasoning;
      } catch (err) {
        console.error("GitHub Models verify error:", err.message);
        return res.status(500).json({ error: 'AI Verification failed due to high demand. Please try again later.' });
      }
    } else if (process.env.GEMINI_API_KEY && isBase64) {
      const genAI = new GoogleGenerativeAI(process.env.GEMINI_API_KEY);
      const mimeType = imageUrl.split(';')[0].split(':')[1];
      const base64Data = imageUrl.split(',')[1];
      const imagePart = { inlineData: { data: base64Data, mimeType } };

      const modelsToTry = ["gemini-2.5-flash-lite", "gemini-2.0-flash", "gemini-1.5-flash-8b"];
      let success = false;
      let lastError = null;

      try {
        console.log(`[AI Verification] Attempting fast models in parallel: ${modelsToTry.join(', ')}`);
        const promises = modelsToTry.map(async (modelName) => {
          const model = genAI.getGenerativeModel({ 
            model: modelName,
            generationConfig: { responseMimeType: "application/json", maxOutputTokens: 150, temperature: 0.1 }
          });
          const result = await model.generateContent([prompt, imagePart]);
          return { result, modelName };
        });

        const firstSuccess = await Promise.any(promises);
        let text = firstSuccess.result.response.text();
        text = text.replace(/```json/g, '').replace(/```/g, '').trim();
        const aiParsed = JSON.parse(text);
        
        matches = aiParsed.matches;
        aiReasoning = aiParsed.reasoning;
        success = true;
      } catch (aggregateError) {
        console.error(`All Gemini models failed for verification.`);
        lastError = aggregateError.errors ? aggregateError.errors[0] : aggregateError;
      }

      if (!success) {
        console.error("All Gemini models failed. Triggering fallback.");
        if (process.env.GITHUB_API_KEY) {
          return res.json({ fallbackNeeded: true });
        }
        return res.status(500).json({ error: 'AI Verification failed', details: lastError?.message || 'Unknown error' });
      }
    } else {
      return res.status(400).json({ error: 'Invalid image format or API keys missing' });
    }

    if (!matches) {
      return res.json({ success: false, matches: false, reasoning: aiReasoning });
    }

    // 2. Upload to Cloudinary
    let finalImageUrl = "";
    if (process.env.CLOUDINARY_API_KEY) {
      try {
        cloudinary.config({
          cloud_name: process.env.CLOUDINARY_CLOUD_NAME,
          api_key: process.env.CLOUDINARY_API_KEY,
          api_secret: process.env.CLOUDINARY_API_SECRET,
        });
        const cldRes = await cloudinary.uploader.upload(imageUrl, { folder: 'zilafix_verifications' });
        finalImageUrl = cldRes.secure_url;
      } catch (uploadError) {
         console.error("Cloudinary inline upload failed:", uploadError);
         return res.status(500).json({ error: 'Failed to upload image' });
      }
    }

    // 3. Update Firestore Issue
    await issueRef.update({
      upvotes: FieldValue.increment(1),
      upvotedBy: FieldValue.arrayUnion(userId),
      verificationImages: FieldValue.arrayUnion(finalImageUrl),
      verifiedWithPhoto: true,
      status: issueData.status === 'open' ? 'verified' : issueData.status,
      updatedAt: new Date()
    });

    // 4. Update User Points (+10 points)
    const userRef = db.collection('users').doc(userId);
    const userDoc = await userRef.get();
    if (userDoc.exists) {
      await userRef.update({
        points: FieldValue.increment(10),
        verificationsCompleted: FieldValue.increment(1)
      });
    } else {
      await userRef.set({ points: 10, verificationsCompleted: 1 }, { merge: true });
    }

    res.json({ success: true, matches: true, reasoning: aiReasoning, imageUrl: finalImageUrl });
  } catch (error) {
    console.error("Verify endpoint error:", error);
    res.status(500).json({ error: 'Failed to process verification' });
  }
});

export default router;
