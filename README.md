<div align="center">

# 🔮 Bubble Pop Blast

### **3D PBR WebGL Arena · 2D Classic Peggle-Shooter · 175 Total Levels · 13 Native Platform SDKs**

<p>
  <a href="https://rrkpublisher56955.github.io/Bubble-Pop-Blast/">
    <img src="https://img.shields.io/badge/▶_PLAY_LIVE-GitHub_Pages-00F0FF?style=for-the-badge&logo=githubpages&logoColor=060b16" alt="Play Live on GitHub Pages" />
  </a>
  <a href="https://developers.google.com/youtube/gaming/playables">
    <img src="https://img.shields.io/badge/YouTube_Playables-Certified_SDK_v1-FF0000?style=for-the-badge&logo=youtube&logoColor=white" alt="YouTube Playables Certified" />
  </a>
</p>

<p>
  <img src="https://img.shields.io/badge/Three.js-PBR_3D_Engine-000000?style=flat-square&logo=threedotjs&logoColor=white" alt="Three.js" />
  <img src="https://img.shields.io/badge/React-19.0-61DAFB?style=flat-square&logo=react&logoColor=060b16" alt="React 19" />
  <img src="https://img.shields.io/badge/TypeScript-5.8-3178C6?style=flat-square&logo=typescript&logoColor=white" alt="TypeScript 5.8" />
  <img src="https://img.shields.io/badge/Tailwind_CSS-v4-06B6D4?style=flat-square&logo=tailwindcss&logoColor=white" alt="Tailwind CSS v4" />
  <img src="https://img.shields.io/badge/Platforms-13_Native_Adapters-10B981?style=flat-square" alt="13 Platforms" />
  <img src="https://img.shields.io/badge/License-MIT-A855F7?style=flat-square" alt="MIT License" />
</p>

> **"This is not a site — this is a game."**  
> **Bubble Pop Blast** is an edge-to-edge fullscreen arcade video game uniting a **3D PBR WebGL Arena** and a **2D Apple Liquid Glass Arcade** into one zero-asset procedural game engine.

</div>

---

## ✨ Two Complete Editions, One Unified Game

Switch seamlessly between **3D Arena** and **2D Classic** right from the Title Screen or the Top HUD—or launch directly into 2D Classic via `?mode=2d`.

<table>
  <tr>
    <td width="50%" valign="top">

### 🌌 3D Arena Edition (`Three.js` PBR)
- **55 Campaign Levels** across **5 Themed Chapters** *(Glass Atrium → Prism Citadel)*
- **Boss Battles** every 11th level with live Boss HP bar & destructible shields
- **Endless Arcade Mode** with escalating waves and persistent high scores
- **3 Tactical Power-Ups**:
  - 🌈 **Rainbow Orb** — universal color match
  - 🔥 **Bomb Orb** — explosive AoE blast with point flash & shockwave
  - ⚡ **Laser Piercer** — wall-bouncing piercing beam
- **Fever 2x Meter**, **3 Camera Angles** *(Dynamic, Classic, Angled)*, and **4 Difficulty Tiers**
- **Adaptive Procedural Soundtrack** synthesized live via Web Audio API

</td>
    <td width="50%" valign="top">

### 🔮 2D Classic Arcade (`Canvas 2D`)
- **120 Missions** across **12 Themed Sectors** *(Neon Nursery → Omega Horizon)*
- **Peggle × Bubble Shooter Hybrid** physics with bouncy pegs, multiplier pegs & proximity bombs
- **Apple Liquid Glass HUD** with spring-damped modals and tactile micro-interactions
- **5 Score Buckets** (`100` · `500` · `1000` · `500` · `100`) catching cascading floaters
- **Rewarded `+5 Balls` Lifeline** powered by native ad hooks
- **13 Native Platform SDK Adapters** with automatic host detection & zero Playgama overhead

</td>
  </tr>
</table>

---

## 🌐 Play Live

👉 **Launch in your browser:** **[https://rrkpublisher56955.github.io/Bubble-Pop-Blast/](https://rrkpublisher56955.github.io/Bubble-Pop-Blast/)**

- **Default:** Opens **3D Arena Edition** (automatically falls back to **2D Classic** if WebGL is unavailable).
- **Direct 2D Mode:** Append [`?mode=2d`](https://rrkpublisher56955.github.io/Bubble-Pop-Blast/?mode=2d) to jump straight into the 120-mission 2D Classic Arcade.
- **Platform Sandbox Testing:** Append `?platform=youtube`, `?platform=poki`, `?platform=crazygames`, `?platform=facebook`, etc.

---

## 🕹️ Controls

| Input | 3D Arena Action | 2D Classic Action |
| :--- | :--- | :--- |
| **Mouse / Touch Drag** | Aim kinetic turret with bounce raycast | Aim turret with predicted trajectory |
| **Click / Release** | Fire bubble | Launch kinetic sphere |
| **`Q` / Right-Click / Swap** | Swap active & queued bubbles | Swap active & queued spheres |
| **`1` / `2` / `3`** | Arm Rainbow / Bomb / Laser power-up | — |
| **`C`** | Cycle Camera *(Dynamic / Classic / Angled)* | — |
| **`A` / `D`** | — | Fine-tune turret angle |
| **`Space`** | Pause / Resume | Toggle pause |
| **`L` / `T` / `H`** | Levels / Top Scores / Toggle Controls | — |

---

## 🏛️ Unified Architecture

```mermaid
flowchart TD
    Entry[App.tsx — Edition Router & WebGL Guard]
    Entry -->|Default / 3D| App3D[App3D.tsx — 3D HUD, Modals & Campaign]
    Entry -->|?mode=2d / Fallback| App2D[GameBoard.tsx — 2D Canvas & Liquid Glass HUD]

    App3D --> Three[Game3D.tsx + proceduralAssets.ts]
    App3D --> Audio[audio.ts — Procedural SFX & Chapter Music]
    App2D --> Audio

    App3D --> PM[PlatformManager Singleton]
    App2D --> PM

    PM -->|window.ytgame| YT[YouTube Playables SDK]
    PM -->|window.FBInstant| FB[Facebook Instant Games]
    PM -->|window.PokiSDK| PK[Poki SDK]
    PM -->|window.CrazyGames| CG[CrazyGames SDK v3]
    PM -->|Other 9 Hosts| Others[Yandex · GD · Discord · Jio · Y8 · Lagged · MS Store · QuickGames · Reddit/MSN]
    PM -->|Standalone / Web| Mock[Local Storage & Sandbox Adapter]
```

---

## 📺 Multi-Platform & YouTube Playables Readiness

`PlatformManager` probes runtime globals and query parameters (`?platform=...`) to bind native lifecycle, audio sync, cloud saves, leaderboards, and ads:

| Platform | Host Global | Persistence | Bundle Output |
| :--- | :--- | :--- | :--- |
| **YouTube Playables** | `window.ytgame` | `ytgame.game.saveData` | `builds/youtube-playables.zip` |
| **Facebook Instant Games** | `window.FBInstant` | `FBInstant.player.setDataAsync` | `builds/facebook-instant-games.zip` |
| **Poki** | `window.PokiSDK` | `localStorage` | `builds/poki.zip` |
| **CrazyGames** | `window.CrazyGames.SDK` | `localStorage` | `builds/crazygames.zip` |
| **Yandex Games** | `window.YaGames` | `player.setData` | `builds/yandex-games.zip` |
| **GameDistribution** | `window.gdsdk` | `localStorage` | `builds/gamedistribution.zip` |
| **Discord Activities** | `window.DiscordSDK` | Discord Cloud Storage | `builds/discord-activities.zip` |
| **JioGames** | `window.jioGames` | Jio Cloud Cache | `builds/jiogames.zip` |
| **Y8 Games** | `window.ID` | `ID.net` User Cloud | `builds/y8.zip` |
| **Lagged** | `window.LaggedAPI` | Lagged Highscores | `builds/lagged.zip` |
| **Microsoft Store** | PWA / Windows API | IndexedDB / Cache | `builds/ms-store-pwa.zip` |
| **Quick Games** | `window.qg` | `qg.setStorage` | `builds/quickgames.zip` |
| **Reddit & MSN** | `postMessage` Bridge | `localStorage` | `builds/reddit-msn.zip` |

---

## 🚀 Local Development & Packaging

### Prerequisites
- **Node.js 20+** and **npm**

### Setup & Run
```bash
git clone https://github.com/rrkpublisher56955/Bubble-Pop-Blast.git
cd Bubble-Pop-Blast
npm install
npm run dev
```

Open **http://localhost:3000** in your browser.

### Verify & Build All 13 Platform Bundles
```bash
npm run lint       # TypeScript type check
npm run build      # Production build to ./dist
npm run build:all  # Package all 13 platform zips into ./builds
```

---

## 📂 Project Structure

```text
Bubble-Pop-Blast/
├── .github/workflows/pages.yml   # Automated GitHub Pages CI/CD
├── builds/                       # Pre-packaged .zip bundles for 13 gaming portals
├── scripts/build-platforms.js    # Multi-platform automated zip packager
├── src/
│   ├── App.tsx                   # Edition router (3D Arena <-> 2D Classic + WebGL fallback)
│   ├── App3D.tsx                 # 3D HUD, overlays & campaign state
│   ├── components/
│   │   ├── Game3D.tsx            # Three.js PBR physics & post-processing engine
│   │   ├── GameBoard.tsx         # HTML5 Canvas 2D Peggle-Shooter & Apple Glass HUD
│   │   ├── LevelSelectModal.tsx  # 55-level 3D campaign chapter selector
│   │   └── LeaderboardModal.tsx  # Campaign & Endless top score tracker
│   ├── data/
│   │   ├── levels.ts             # 55 3D levels across 5 chapters + boss configs
│   │   └── levels2d.ts           # 120 2D missions across 12 sectors
│   ├── platform/                 # PlatformManager + 13 native SDK adapters
│   ├── three/proceduralAssets.ts # Procedural PBR glass spheres, pegs, arena & turrets
│   ├── utils/audio.ts            # Zero-asset Web Audio SFX & adaptive chapter synth
│   ├── types.ts                  # 3D engine types
│   └── types2d.ts                # 2D arcade types
├── index.html
├── package.json
└── vite.config.ts
```

---

## 📄 License

MIT License © 2026 [rrkpublisher56955](https://github.com/rrkpublisher56955)
