import express from 'express';
import twilio from 'twilio';
import axios from 'axios';
import { v2 as cloudinary } from 'cloudinary';
import { GoogleGenerativeAI } from '@google/generative-ai';
import admin from 'firebase-admin';
import { getFirestore, FieldValue, GeoPoint } from 'firebase-admin/firestore';

const router = express.Router();

const getDb = () => getFirestore();
const genAI = new GoogleGenerativeAI(process.env.GEMINI_API_KEY || 'missing_key');

if (process.env.CLOUDINARY_API_KEY) {
  cloudinary.config({
    cloud_name: process.env.CLOUDINARY_CLOUD_NAME,
    api_key: process.env.CLOUDINARY_API_KEY,
    api_secret: process.env.CLOUDINARY_API_SECRET,
  });
}

// Helper: send WhatsApp reply via Twilio
async function sendWhatsAppReply(to, message) {
  try {
    if (!process.env.TWILIO_ACCOUNT_SID || !process.env.TWILIO_AUTH_TOKEN || !process.env.TWILIO_WHATSAPP_FROM) {
      console.error("[WhatsApp Error] Missing Twilio environment variables! Please check Settings > Environment Variables for TWILIO_ACCOUNT_SID, TWILIO_AUTH_TOKEN, and TWILIO_WHATSAPP_FROM.");
      return;
    }
    const client = twilio(process.env.TWILIO_ACCOUNT_SID, process.env.TWILIO_AUTH_TOKEN);
    await client.messages.create({
      from: process.env.TWILIO_WHATSAPP_FROM.startsWith('whatsapp:') ? process.env.TWILIO_WHATSAPP_FROM : `whatsapp:${process.env.TWILIO_WHATSAPP_FROM}`,
      to: to.startsWith('whatsapp:') ? to : `whatsapp:${to}`,
      body: message,
    });
    console.log(`[WhatsApp] Successfully sent reply to ${to}`);
  } catch (err) {
    console.error("[WhatsApp Error] Failed to send message via Twilio:", err.message);
  }
}

// Helper: get or create session for a phone number
async function getSession(phone) {
  const ref = getDb().collection('whatsapp_sessions').doc(phone);
  const doc = await ref.get();
  if (!doc.exists) {
    const newSession = { state: 'idle', pendingImageUrl: null, pendingCloudinaryUrl: null, lastUpdated: FieldValue.serverTimestamp() };
    await ref.set(newSession);
    return newSession;
  }
  const data = doc.data();
  // Auto-expire AWAITING_LOCATION sessions older than 10 minutes
  if (data.state === 'awaiting_location' && data.lastUpdated) {
    const ageMinutes = (Date.now() - data.lastUpdated.toMillis()) / 60000;
    if (ageMinutes > 10) {
      await ref.update({ state: 'idle', pendingImageUrl: null, pendingCloudinaryUrl: null });
      return { state: 'idle', pendingImageUrl: null };
    }
  }
  return data;
}

// Helper: update session state
async function updateSession(phone, updates) {
  await getDb().collection('whatsapp_sessions').doc(phone).update({
    ...updates,
    lastUpdated: FieldValue.serverTimestamp(),
  });
}

// Helper: download Twilio image (requires Basic Auth) and upload to Cloudinary
async function downloadAndUploadImage(twilioImageUrl) {
  const response = await axios.get(twilioImageUrl, {
    responseType: 'arraybuffer',
    auth: {
      username: process.env.TWILIO_ACCOUNT_SID,
      password: process.env.TWILIO_AUTH_TOKEN,
    },
  });
  const base64 = Buffer.from(response.data).toString('base64');
  const mimeType = response.headers['content-type'] || 'image/jpeg';
  const dataUri = `data:${mimeType};base64,${base64}`;
  const result = await cloudinary.uploader.upload(dataUri, { folder: 'zilafix/whatsapp' });
  return { cloudinaryUrl: result.secure_url, base64, mimeType };
}

// Helper: run Gemini Vision on image
async function analyzeImageWithGemini(base64, mimeType) {
  const prompt = `Analyze this image of a civic/infrastructure issue in India.
IMPORTANT: If the image shows a pothole or road damage, classify it strictly as "Potholes" and NOT "Infrastructure" or "Other".
Return ONLY valid JSON with no markdown, no explanation:
{
  "category": "Potholes" | "Infrastructure" | "Water Leak" | "Streetlight" | "Waste" | "Other",
  "severity": 1-5,
  "title": "short 5-word title",
  "description": "2-sentence description of the problem and impact on citizens",
  "isInfrastructureIssue": true | false
}`;

  const modelsToTry = ["gemini-2.5-flash-lite", "gemini-2.0-flash", "gemini-1.5-flash-8b"];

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
      const result = await model.generateContent([
        { inlineData: { data: base64, mimeType } },
        prompt,
      ]);
      return { result, modelName };
    });

    const firstSuccess = await Promise.any(promises);
    console.log(`[WhatsApp AI] Success with model: ${firstSuccess.modelName}`);
    
    const text = firstSuccess.result.response.text().replace(/```json|```/g, '').trim();
    return JSON.parse(text);
  } catch (err) {
    console.error("All Gemini models failed for WhatsApp:", err.message);
    if (process.env.GITHUB_API_KEY) {
      console.log("[WhatsApp AI Fallback] Using model: GPT-4o (GitHub Models)");
      try {
        const ghRes = await axios.post("https://models.inference.ai.azure.com/chat/completions", {
          model: "gpt-4o",
          messages: [{
            role: "user",
            content: [
              { type: "text", text: prompt },
              { type: "image_url", image_url: { url: `data:${mimeType};base64,${base64}` } }
            ]
          }],
          temperature: 0.1
        }, {
          headers: {
            "Authorization": `Bearer ${process.env.GITHUB_API_KEY}`,
            "Content-Type": "application/json"
          }
        });
        let ghText = ghRes.data.choices[0].message.content;
        ghText = ghText.replace(/```json|```/g, '').trim();
        return JSON.parse(ghText);
      } catch (ghErr) {
        console.error("GitHub Models fallback failed for WhatsApp:", ghErr.response?.data || ghErr.message);
        throw new Error("AI models are currently experiencing high demand. Please try again later.");
      }
    } else {
        console.error("No GITHUB_API_KEY found. AI Analysis failed.");
        throw new Error("AI models are currently experiencing high demand. Please try again later.");
    }
  }
}

// Helper: reverse geocode lat/lng to human-readable address via Google Places API
async function reverseGeocode(lat, lng) {
  try {
    const url = `https://maps.googleapis.com/maps/api/geocode/json?latlng=${lat},${lng}&key=${process.env.GOOGLE_MAPS_API_KEY}`;
    const res = await axios.get(url);
    return res.data.results?.[0]?.formatted_address || `${lat}, ${lng}`;
  } catch {
    return `${lat}, ${lng}`;
  }
}

// Helper: save issue to Firestore (same schema as web app)
async function saveIssueToFirestore({ phone, cloudinaryUrl, aiResult, lat, lng, address }) {
  const issueRef = getDb().collection('issues').doc();
  const issueId = issueRef.id;
  await issueRef.set({
    userId: `wa_${phone}`,
    userName: `WhatsApp: ${phone}`,
    userEmail: null,
    userPhone: phone,
    reportedVia: 'whatsapp',
    imageUrl: cloudinaryUrl,
    location: new GeoPoint(parseFloat(lat), parseFloat(lng)),
    address,
    category: aiResult.category,
    severity: aiResult.severity,
    title: aiResult.title,
    description: aiResult.description,
    status: 'open',
    upvotes: 0,
    upvotedBy: [],
    statusHistory: [{ status: 'open', timestamp: new Date(), changedBy: 'system' }],
    createdAt: FieldValue.serverTimestamp(),
    updatedAt: FieldValue.serverTimestamp(),
  });
  return issueId;
}

// ─── Main webhook handler ───────────────────────────────────────────────────
router.get('/', (req, res) => {
  res.send('WhatsApp webhook endpoint is running! Please configure Twilio to use POST.');
});

router.post('/', async (req, res) => {
  console.log(`[WhatsApp Webhook] Received message from ${req.body.From}`);
  
  // Always respond 200 immediately — Twilio requires fast ACK
  res.status(200).send('OK');

  const from = req.body.From;           // e.g. "whatsapp:+919876543210"
  const phone = from.replace('whatsapp:', '');
  const numMedia = parseInt(req.body.NumMedia || '0');
  const mediaUrl = req.body.MediaUrl0;
  const latitude = req.body.Latitude;   // present only if citizen shared location
  const longitude = req.body.Longitude;
  const body = (req.body.Body || '').trim();

  try {
    const session = await getSession(phone);

    // ── LOCATION received (WhatsApp native location share) ──────────────────
    if (latitude && longitude) {
      if (session.state !== 'awaiting_location') {
        await sendWhatsAppReply(from, "📍 Thanks, but I'm not waiting for a location right now. Send a photo first to report an issue.");
        return;
      }

      await updateSession(phone, { state: 'processing' });
      await sendWhatsAppReply(from, '⏳ Got your location! Analyzing the issue with AI...');

      const address = await reverseGeocode(latitude, longitude);

      // Re-fetch session to get pendingImageUrl saved in state 1
      const freshSession = await getSession(phone);
      const aiResult = freshSession.pendingAiResult;
      const cloudinaryUrl = freshSession.pendingCloudinaryUrl;

      const issueId = await saveIssueToFirestore({
        phone,
        cloudinaryUrl,
        aiResult,
        lat: latitude,
        lng: longitude,
        address,
      });

      // Award points to whatsapp user in a separate users-wa collection
      await getDb().collection('users_wa').doc(phone).set({
        phone,
        points: FieldValue.increment(10),
        totalReports: FieldValue.increment(1),
        lastReportAt: FieldValue.serverTimestamp(),
      }, { merge: true });

      await updateSession(phone, { state: 'idle', pendingImageUrl: null, pendingCloudinaryUrl: null, pendingAiResult: null });

      const severityEmoji = aiResult.severity >= 4 ? '🔴' : aiResult.severity >= 2 ? '🟠' : '🟡';
      await sendWhatsAppReply(from,
        `✅ Issue reported successfully!\n\n` +
        `${severityEmoji} *${aiResult.title}*\n` +
        `📂 Category: ${aiResult.category}\n` +
        `⚠️ Severity: ${aiResult.severity}/5\n` +
        `📍 Location: ${address}\n\n` +
        `Track it live: https://zilafix-ai-612112789570.us-west1.run.app/map\n\n` +
        `Thank you for making your community better! 🙏`
      );
      return;
    }

    // ── IMAGE received ───────────────────────────────────────────────────────
    if (numMedia > 0 && mediaUrl) {
      if (session.state === 'processing') {
        await sendWhatsAppReply(from, '⏳ Still processing your last report. Please wait a moment.');
        return;
      }

      await updateSession(phone, { state: 'processing' });
      await sendWhatsAppReply(from, '⏳ Image received! Analyzing your image with AI...');

      const { cloudinaryUrl, base64, mimeType } = await downloadAndUploadImage(mediaUrl);
      const aiResult = await analyzeImageWithGemini(base64, mimeType);

      if (!aiResult.isInfrastructureIssue) {
        await updateSession(phone, { state: 'idle', pendingImageUrl: null });
        await sendWhatsAppReply(from,
          "🤔 This doesn't look like a civic infrastructure issue.\n\n" +
          "Please send a photo of a *pothole, water leak, broken streetlight, garbage dump,* or similar public problem."
        );
        return;
      }

      // Save image + AI result in session, wait for location
      await updateSession(phone, {
        state: 'awaiting_location',
        pendingCloudinaryUrl: cloudinaryUrl,
        pendingAiResult: aiResult,
      });

      await sendWhatsAppReply(from,
        `📸 Got it! Gemini detected: *${aiResult.category}* (Severity ${aiResult.severity}/5)\n\n` +
        `📍 Now share your location so we can pin this on the map:\n` +
        `Tap the 📎 paperclip → *Location* → *Send Your Current Location*`
      );
      return;
    }

    // ── TEXT message received ────────────────────────────────────────────────
    if (body.toLowerCase().includes('join phrase-zero')) {
      await updateSession(phone, { state: 'idle', pendingImageUrl: null, pendingCloudinaryUrl: null, pendingAiResult: null });
      await sendWhatsAppReply(from,
        "👋 Welcome to *ZilaFix.ai*!\n\n" +
        "To report an issue:\n" +
        "1️⃣ Send a *photo* of the problem (pothole, leak, streetlight, garbage)\n" +
        "2️⃣ Share your *location* when asked\n" +
        "3️⃣ We'll analyze it with AI and pin it on the map!\n\n" +
        "Start by sending a photo 📸"
      );
      return;
    }

    if (session.state === 'awaiting_location') {
      await sendWhatsAppReply(from,
        "📍 Please share your *device location*, don't type it.\n\n" +
        "Tap the 📎 paperclip → *Location* → *Send Your Current Location*"
      );
      return;
    }

    // Default greeting for any other text
    await sendWhatsAppReply(from,
      "👋 Welcome to *ZilaFix.ai* — Hyperlocal Civic Problem Solver!\n\n" +
      "To report an issue:\n" +
      "1️⃣ Send a *photo* of the problem (pothole, leak, streetlight, garbage)\n" +
      "2️⃣ Share your *location* when asked\n" +
      "3️⃣ We'll analyze it with AI and pin it on the map!\n\n" +
      "Start by sending a photo 📸"
    );

  } catch (err) {
    console.error('WhatsApp webhook error:', err);
    await updateSession(phone, { state: 'idle', pendingImageUrl: null, pendingCloudinaryUrl: null, pendingAiResult: null });
    await sendWhatsAppReply(from, '❌ Something went wrong processing your report. Please try again by sending the photo.');
  }
});

export default router;
