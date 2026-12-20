# AI SRT Translator
New Version Link (https://github.com/Purebloodhuman/cuelingo-studio)

A powerful, browser-based web application for translating `.srt` subtitle files into any language using Google's Gemini AI. 

Built with React, Vite, and TailwindCSS, this tool not only automates subtitle translation but also provides a full-featured side-by-side editor to review, sync, and adjust your subtitles.

## ✨ Key Features

- **Any Target Language:** Uses Gemini AI to auto-detect the original language and translate it into whatever target language you select (e.g., Spanish, French, Burmese, Pirate English).
- **Intelligent Translation:**
  - **Dynamic Batching:** Optimizes API usage by sending subtitles in batches.
  - **Translation Memory (Cache):** Memorizes short recurring phrases to reduce redundant API calls and speed up translation.
- **Side-by-Side Editor:** 
  - Edit the original and translated text side-by-side.
  - Add, delete, or modify subtitle blocks on the fly.
  - **Virtualized Lists:** Handles extremely large SRT files smoothly without lagging the browser.
- **Video Preview Sync:** Load an accompanying video file to preview your translated subtitles synced perfectly to the video player.
- **Timestamp Shifting:** Easily shift timestamps forward or backward (e.g., +1.5s or -2s) for the entire file, from a specific block, or within a selected range.
- **Find & Replace:** Search through your subtitles and perform bulk replacements for consistent terminology.

## 🚀 Tech Stack

- **Frontend Framework:** React 19 + Vite
- **Styling:** TailwindCSS v4 + CSS Variables for sleek glassmorphism themes
- **Icons:** Lucide React
- **AI Integration:** `@google/genai` (Gemini API)
- **Virtualization:** `react-virtuoso`
- **Testing:** Vitest + React Testing Library + jsdom (Full component and logic coverage)

## 📦 Installation & Setup

1. **Clone the repository** (if applicable) and navigate into the project directory:
   ```bash
   cd srt_2
   ```

2. **Install Dependencies:**
   ```bash
   npm install
   ```

3. **Run the Development Server:**
   ```bash
   npm run dev
   ```
   *The app will be running locally (usually at `http://localhost:5173`).*

4. **API Key Setup:**
   - You will need a **Google Gemini API Key** to perform translations.
   - You can enter your API key directly in the application's homepage UI.

## 🧪 Testing

The project contains a comprehensive automated testing suite covering core parsing logic, state hooks, and UI component interactions.

- **Run Tests Once:** `npm run test`
- **Run Tests in Watch Mode:** `npm run test:watch`
- **Generate Coverage Report:** `npm run coverage`

## 🛠️ Usage Workflow

1. **Upload:** Drag and drop your `.srt` file into the Dropzone on the homepage.
2. **Configure:** Enter your Gemini API key and select your target language from the dropdown (or type your own).
3. **Translate:** Hit "Translate". The app will handle batching and rate-limiting automatically.
4. **Edit:** Once finished, you will be taken to the Editor. Here you can tweak translations, fix timings, and preview changes against a local video file.
5. **Download:** Click the Download button to export your freshly translated `.srt` file, or download the original if you only made timing adjustments.

## 📝 License

This project is open-source and free to use.
