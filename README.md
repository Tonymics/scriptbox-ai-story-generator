# ScriptBox — AI Story Generator

ScriptBox is a Next.js App Router AI story generator powered by the **Google Gemini Free API** (via Google AI Studio). Define your own custom story categories—complete with world rules, tropes, and atmosphere—or pick from curated presets, then stream bespoke fiction in real time.

## Features

- **User-Defined & Curated Categories**: Pick from 8 preset genres (Sci-Fi Odyssey, Dark Fantasy, Cozy Mystery, Cyberpunk Noir, Magical Realism, Cosmic Horror, Solarpunk, Historical Adventure), type any ad-hoc category inline, or create and save reusable custom categories.
- **Google Gemini Free Tier Integration**: Uses the official Gemini `streamGenerateContent` SSE endpoint with free-tier models (`gemini-4-hydrogen`, `gemini-3.8-flash`, `gemini-3.6-flash`, `gemini-3.5-flash-lite`) and automatic free-tier fallback on rate limits.
- **Craft Controls**: Customize premise/seed prompt, story length (Flash ~350w, Short ~800w, Long ~1,400w), tone, and point of view.
- **Live Manuscript & Continuation**: Streamed prose with serif reading typography, copy, `.md` / `.txt` export, and a "Continue / Plot Twist" bar to extend any generated story.
- **Story Archive & Themes**: Browser-local archive with search, category filter, favorites, and a Parchment / Midnight Ink theme toggle.

## Setup with the Gemini Free API

1. Get a free API key (no credit card required) from [Google AI Studio](https://aistudio.google.com/apikey).
2. Copy `.env.example` to `.env.local` and set your key:

   ```bash
   GEMINI_API_KEY=your_actual_key_here
   ```

   *(Alternatively, you can click **"Add Free API Key"** inside the app header to store your key in browser `localStorage`.)*

3. Start the development server:

   ```bash
   npm run dev
   ```

4. Open [http://localhost:3000](http://localhost:3000) in your browser.
