# 🎬 Watch Together — Group Cinema & Real-Time Talk

**Watch Together** is a modern, beginner-friendly web application where groups of friends can watch **YouTube videos** and **any online video streams** in perfect synchronization while talking via WebRTC voice/video and chatting in real time.

---

## ✨ Features

- **🏠 Home Page**: Create a watch party screening room or join an existing room via code or link.
- **👥 Group Watch Parties (More than 2 People)**:
  - Invite your whole group of friends! No 2-person limit.
  - Active participant dropdown showing everyone in the room with Host badges.
  - Automatic presence notifications when friends join or leave.
- **▶️ YouTube & Online Video Streaming**:
  - Full support for **YouTube videos** (standard, shortened `youtu.be`, embeds, shorts, playlists).
  - Support for **Vimeo**, **direct MP4/WebM**, and online video streams.
  - Seamless play, pause, seek, and playback time synchronization across all connected viewers.
  - Preloaded with featured Creative Commons animations on YouTube (*Big Buck Bunny*, *Sintel*, *Tears of Steel*) and direct MP4 files.
- **📁 Custom Media Loader**: Paste any YouTube link or online video URL with auto-detection.
- **💬 Real-Time Group Chat**:
  - Timestamped messages with color-coded badges for each friend and automated system notifications.
  - Quick-reaction emoji bar (🍿, 🎬, 🔥, 😂, ❤️, 😱, 👏).
- **🎙️ Multi-Peer WebRTC Voice & Video**:
  - Mesh peer-to-peer audio and video directly in the browser for everyone in the call.
  - STUN connectivity checks with optional TURN relay fallback for restrictive networks.
  - WebRTC's DTLS-SRTP encrypts media in transit; Socket.IO carries call setup/signaling only.
  - Grid of video tiles showing each friend with name tag and mic mute indicator.
  - Individual Microphone mute/unmute and Camera on/off toggles.
  - Side-by-side local and remote video tiles, with a fallback prompt if the browser blocks incoming call audio.
- **🌙 Dark Movie-Night Theme**: Deep charcoal/slate styling, custom cinema scrollbars, and glowing neon accents.
- **📱 Fully Responsive**: Optimized for desktop monitors, laptops, tablets, and mobile devices (with mobile tab switcher).

---

## 🛠️ Tech Stack

- **Framework**: [Next.js](https://nextjs.org/) (App Router, React 18, TypeScript)
- **Styling**: [Tailwind CSS](https://tailwindcss.com/)
- **Video Engine**: [ReactPlayer](https://github.com/cookpete/react-player) (YouTube, Vimeo, MP4, WebM, HLS)
- **Real-Time Communication**: [Socket.IO](https://socket.io/) (unified server on port 3000)
- **Peer-to-Peer Calling**: WebRTC Multi-Peer Mesh with STUN and configurable TURN
- **Icons**: [Lucide React](https://lucide.dev/)

---

## 🚀 Beginner-Friendly Quick Start Guide

### Step 1: Ensure Prerequisites
Make sure you have **Node.js** (v18 or newer) installed:
```bash
node -v
```

### Step 2: Install Dependencies
Open your terminal in the project folder (`watchparty`) and run:
```bash
npm install
```

### Step 3: Start the Application
Run the unified development server:
```bash
npm run dev
```

You will see:
```text
> Ready on http://localhost:3000
```

### Step 4: Open in Your Browser
Open your browser and navigate to:
👉 **[http://localhost:3000](http://localhost:3000)**

---

## 🧪 How to Test with Multiple People (or Multiple Tabs Locally)

1. **User 1 (Host)**:
   - Go to `http://localhost:3000`.
   - Enter your name (e.g., `Alice`) and click **"Create Watch Party"**.
   - Click **"Invite Friends"** to copy the invite link.

2. **User 2 & User 3 (Friends)**:
   - Open a **New Incognito Window** (User 2) and another browser or tab (User 3).
   - Paste the copied invite link into each window.
   - Notice the header badge updates to **"3 Watchers"**, and clicking it displays the full member list.

3. **Test YouTube Video Sync**:
   - In any window, click **"Change Video"**.
   - Paste any YouTube link (e.g. `https://www.youtube.com/watch?v=aqz-KE-bpKQ`) or pick a preset.
   - All windows update to the YouTube video immediately!
   - Press **Play**, **Pause**, or drag the timeline slider—all windows stay in sync.

4. **Test Group Voice & Video**:
   - Click **"Join Group Voice & Cam"** in the call panel.
   - Allow microphone and camera access.
   - Watch the video grid show your own camera alongside other callers, with microphone and camera controls.

5. **Test Group Chat**:
   - Send chat messages and popcorn reactions 🍿 to test real-time group conversations.

---

## 📞 Call networking and deployment

The app server handles room membership and WebRTC signaling (offers, answers, and ICE candidates). Audio/video travels directly between browsers whenever possible, so the app server does not process media frames. For networks where direct connectivity is blocked, configure a TURN service; TURN relays the already encrypted WebRTC packets and may incur bandwidth charges.

Set these environment variables on the Node.js app server to enable TURN. Keep the shared secret server-side; the server issues each caller a signed credential that expires after one hour.

```env
TURN_URLS=turn:turn.example.com:3478?transport=udp,turns:turn.example.com:5349?transport=tcp
TURN_SHARED_SECRET=<coturn-static-auth-secret>
```

Configure coturn (or a compatible TURN provider) to use the same static authentication secret with time-limited REST credentials. Expose the configured TURN listener ports and the provider's UDP relay port range to the internet. Use HTTPS for the web app and WSS for Socket.IO in production; camera and microphone access requires a secure browser context (HTTPS, or localhost in development).

P2P mesh is a good fit for small calls (around 2–4 people). Each caller uploads media separately to every other caller, so bandwidth and device load increase as the group grows. For larger calls, use an SFU such as LiveKit rather than relying on mesh. If the app host cannot expose TURN-compatible UDP/TCP ports, deploy TURN separately or use a managed TURN provider and point `TURN_URLS` at it.

---

## 📂 Project Directory Structure

```text
watchparty/
├── server.js                  # Unified Node.js server handling Next.js & Socket.IO
├── package.json               # Dependencies and scripts
├── tsconfig.json              # TypeScript configuration
├── tailwind.config.js         # Tailwind cinema dark theme settings
├── src/
│   ├── app/
│   │   ├── globals.css        # Cinema styling, glow effects, custom scrollbars
│   │   ├── layout.tsx         # Root HTML layout and metadata
│   │   ├── page.tsx           # Home landing page (Create/Join room)
│   │   └── room/[id]/
│   │       └── page.tsx       # Group theater room page
│   ├── components/
│   │   ├── Header.tsx         # Cinema header, group member dropdown, invite link
│   │   ├── VideoPlayer.tsx    # Universal player for YouTube, Vimeo & MP4 with sync
│   │   ├── CallPanel.tsx      # Multi-peer WebRTC voice/video mesh grid
│   │   ├── ChatPanel.tsx      # Live group chat with timestamps & popcorn reactions
│   │   ├── VideoSelectorModal.tsx # YouTube & online video loader + presets
│   │   └── AuthorizedNotice.tsx   # Content authorization policy banner
│   ├── lib/
│   │   └── sampleVideos.ts    # Curated YouTube & MP4 test videos & platform detector
│   └── types/
│       └── index.ts           # Shared TypeScript interfaces
└── README.md                  # Setup & usage instructions
```

---

## 📜 License
Distributed for educational and personal use under the MIT License.
