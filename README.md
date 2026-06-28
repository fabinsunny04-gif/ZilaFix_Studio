<div align="center">
  <img src="https://ai.google.dev/static/site-assets/images/share-ais-513315318.png" alt="ZilaFix Banner" width="800" />
  
  # ZilaFix.AI
  **The Hyperlocal Civic Resolution Platform**
</div>

ZilaFix.AI is a comprehensive, full-stack platform designed to empower communities to report local issues, while providing municipalities with the tools they need to efficiently track, triage, and resolve them. Built during the Vibe2Ship hackathon, ZilaFix.AI bridges the gap between citizens and local government through AI-powered reporting pipelines and a gamified civic engagement system.

## ✨ Core Features

- 📱 **WhatsApp-to-Firestore Pipeline:** Frictionless issue reporting via WhatsApp, automatically ingesting data and images into the system in real-time.
- 🧠 **Dual-Model AI Verification:** Robust AI architecture utilizing a Gemini-to-Groq fallback system to handle peak traffic, verify image reports, and classify urgent issues.
- 🏛️ **Municipality Dashboard:** A powerful administrative portal featuring real-time data synchronization, dynamic map access, and an urgent issue triage system to prioritize critical tasks.
- 🏆 **Gamified Rewards System:** Engaging citizens with a comprehensive leaderboard, monthly challenges, and civic rewards for verified reports.
- 🎨 **Modern, Responsive UI:** A premium user experience built with React, Framer Motion, and Tailwind CSS, featuring smooth micro-interactions and responsive mobile design.

## 🛠️ Technology Stack

- **Frontend:** React 19, Vite, Tailwind CSS 4, Framer Motion, Recharts, Lucide React
- **Backend:** Node.js, Express, Firebase (Admin & Client SDKs)
- **Integrations:** Google Maps React Wrapper, Twilio (WhatsApp API), Cloudinary, Google Generative AI (Gemini)

## 🚀 Getting Started

Follow these steps to set up the ZilaFix project locally.

### Prerequisites
- [Node.js](https://nodejs.org/) (v18 or higher)
- A Firebase Project (with Firestore enabled)
- API Keys for Gemini, Twilio, and Cloudinary

### Installation

1. **Clone the repository (if applicable) and navigate to the directory:**
   ```bash
   cd ZilaFix_Studio
   ```

2. **Install dependencies:**
   ```bash
   npm install
   ```

3. **Environment Setup:**
   Create a `.env.local` (or `.env`) file in the root directory and add the necessary environment variables:
   ```env
   GEMINI_API_KEY=your_gemini_api_key
   # Add your Firebase, Twilio, and Cloudinary keys as required by the backend
   ```

4. **Run the development server:**
   ```bash
   npm run dev
   ```
   This command starts the full-stack environment (`tsx server/index.js`), serving both the Express backend and the Vite frontend simultaneously.

## 📦 Deployment
This project is configured to easily build for production environments:
```bash
npm run build
```
This generates the optimized static assets and a bundled Node.js server in the `dist` directory. You can then run the production server with:
```bash
npm run start
```

## 🤝 Contribution
ZilaFix.AI was built as a hackathon project. Feel free to explore the code, fork the repository, and submit pull requests if you wish to expand its capabilities.
