# Coilovers.com AI Suspension Assistant - Voice Agent Tester

This is a clean, professional, high-performance landing page for testing the Retell AI voice agent using WebRTC. Designed specifically for the **Coilovers.com** brand, the design reflects a serious performance automotive styling language using strong typography, charcoal accents, and subtle red highlights.

## Features
- **Browser-Based Voice Testing**: Start a WebRTC voice call directly from the browser without dialing any phone number.
- **Dynamic Connection States**: Shows real-time states: `Idle`, `Connecting`, `Live`, `Agent Speaking`, `Customer Speaking`, `Call Ended`, and `Error`.
- **Live Transcript Area**: Automatically fetches and logs conversation transcripts from Retell events in a scrollable, modern bubble-chat container.
- **Secure by Design**: Exposes **only** the temporary WebRTC `access_token` and `call_id` to the browser. The main `RETELL_API_KEY` remains securely hidden on the server side.

---

## Tech Stack
- **Framework**: Next.js (App Router)
- **Language**: TypeScript
- **Styling**: Vanilla CSS (Modern CSS variables, no utility libraries)
- **Voice Protocol**: `retell-client-js-sdk` (WebRTC + Audio Analyzers)

---

## Local Setup & Installation

### 1. Install Dependencies
Run the package installation:
```bash
npm install
```

### 2. Configure Environment Variables
Copy the example environment file:
```bash
cp .env.example .env.local
```
Open `.env.local` and input your actual credentials:
```env
RETELL_API_KEY=key_101f468312d1b91571989b413f03
RETELL_AGENT_ID=agent_5270cfad959466023d8b7e17fd
```

### 3. Run Development Server
Start the Next.js development server:
```bash
npm run dev
```
Open your browser and navigate to [http://localhost:3000](http://localhost:3000).

---

## Deployment on Vercel

The application is optimized and ready for production deployment on **Vercel** with a single click.

### Steps to Deploy:
1. Push your repository to GitHub, GitLab, or Bitbucket.
2. Log in to your [Vercel Dashboard](https://vercel.com).
3. Click **New Project** and import your repository.
4. Under **Environment Variables**, add the following keys:
   - `RETELL_API_KEY` = `key_101f468312d1b91571989b413f03`
   - `RETELL_AGENT_ID` = `agent_5270cfad959466023d8b7e17fd`
5. Click **Deploy**. Vercel will build, optimize, and deploy the application.

---

## Security Architecture

To protect your Retell API billing credentials, all API calls are decoupled:
```
┌───────────┐          Get call token          ┌────────────────┐
│  Browser  │ ───────────────────────────────> │ Next.js API    │
│  (Client) │ <─────────────────────────────── │ (Server Route) │
└───────────┘       access_token & call_id     └────────────────┘
      │                                                │
      │  Establish WebRTC Web Call                     │ Request Web Call using
      │  via retellWebClient.startCall()               │ process.env.RETELL_API_KEY
      ▼                                                ▼
┌───────────┐                                  ┌────────────────┐
│ Retell AI │ <──────────────────────────────── │ Retell Backend │
│ Servers   │                                  │ (REST API)     │
└───────────┘                                  └────────────────┘
```
This ensures your secret key is never sent to the client browser.
