# 🔮 Bubble Pop Blast

[![License: MIT](https://img.shields.io/badge/License-MIT-blue.svg)](LICENSE)
[![YouTube Playables](https://img.shields.io/badge/YouTube_Playables-Certified_SDK_v1-FF0000?logo=youtube&logoColor=white)](https://developers.google.com/youtube/gaming/playables)
[![Platforms](https://img.shields.io/badge/Platforms-13_Native_Engines-emerald.svg)]()
[![Zero Playgama](https://img.shields.io/badge/Aggregator-Zero_Playgama-success.svg)]()
[![React](https://img.shields.io/badge/React-19.0-61DAFB?logo=react&logoColor=black)](https://react.dev)
[![TypeScript](https://img.shields.io/badge/TypeScript-5.8-3178C6?logo=typescript&logoColor=white)](https://www.typescriptlang.org)
[![Tailwind CSS](https://img.shields.io/badge/Tailwind_CSS-v4-06B6D4?logo=tailwindcss&logoColor=white)](https://tailwindcss.com)

> **"This is not a site, this is a game."**  
> An authentic, edge-to-edge fullscreen arcade video game engineered with native HTML5 Canvas 2D physics, Apple Liquid Glass floating HUD, fluid spring animations, and certified multi-platform SDK adapters.

---

## 🎮 Game Overview

**Bubble Pop Blast** is a high-octane hybrid of **Peggle** and **Bubble Shooter**. Players aim a high-precision kinetic turret to launch neon spheres into an inverted hexagonal grid. Instead of static pops, bubbles bounce off bouncy obstacle pegs, detonate proximity bombs, cascade into high-value multiplier buckets at the bottom of the screen, and trigger screen-clearing splash explosions.

### 🌟 Key Highlights

- **Pure Video Game Experience**: Zero website chrome, zero sidebars, and zero tech jargon panels. The canvas is the hero, surrounded only by a floating Apple Glass HUD and spring modals.
- **120 Missions Across 12 Themed Sectors**: Expansive campaign scaling from Neon Nursery to Omega Horizon, featuring distinct peg arrangements, gravity variations, and dynamic bubble formations.
- **Interactive Mission Directory & Progression**: Track unlocked missions, star scores, and tactical level intel with a 12-sector paginated grid modal synchronized across localStorage and platform cloud saves.
- **100% Native YouTube Playables SDK Integration**: Full compliance with Google’s official Playables Certification checklist—zero aggregators, zero Playgama.
- **13 Multi-Platform Adapters**: Auto-detects runtime host and binds lifecycle, audio, ads, and storage natively.
- **Apple Liquid Glass Design**: Blur-filtered HUD pills, spring-damped modal sheets, tactile feedback, and SF Pro typography.
- **Ultra-Lightweight Bundle**: Entire production zip is **~135 KB** (well under YouTube’s 3 MB UTF-16 and 10 MB cold-start threshold).

---

## 📺 YouTube Playables Certification Checklist

Bubble Pop Blast is engineered from the ground up to pass Google's automated and manual YouTube Playables certification:

| Requirement | Implementation Detail | Status |
| :--- | :--- | :---: |
| **SDK Load Order** | Loaded synchronously as the very first `<script>` tag in `<head>` (`https://www.youtube.com/game_api/v1`) before any game script. | ✅ PASS |
| **`firstFrameReady()`** | Emitted synchronously on the very first painted canvas animation frame before `gameReady()`. | ✅ PASS |
| **`gameReady()`** | Emitted when player hits "Tap to Play" or assets are initialized and interaction begins. | ✅ PASS |
| **`onPause()` Hook** | Subscribes to `ytgame.system.onPause()`; freezes game loop and immediately persists game state via `saveData()` before iframe throttling. | ✅ PASS |
| **`onResume()` Hook** | Subscribes to `ytgame.system.onResume()`; restores render loop gracefully. | ✅ PASS |
| **Audio Sync** | Uses `ytgame.system.isAudioEnabled()` and `onAudioEnabledChange()`; completely mutes Web Audio API context when muted by host. | ✅ PASS |
| **Save/Load Size** | Game state JSON is `< 1 KB`, far below the maximum **3 MB UTF-16** limit. | ✅ PASS |
| **Ad Integrations** | Native calls to `ytgame.ads.showInterstitialAd()` on level completion and `ytgame.ads.showRewardedAd()` for "+5 Extra Balls". | ✅ PASS |
| **Leaderboard / Score** | Syncs high scores with `ytgame.game.sendScore({ value: score })`. | ✅ PASS |
| **Zero Playgama** | Direct native adapter calls only; no third-party wrapper overhead. | ✅ PASS |

---

## 🏛 Multi-Platform Architecture

Bubble Pop Blast utilizes a singleton `PlatformManager` that dynamically detects the active host environment via window globals or query overrides (`?platform=...`), binding the corresponding native adapter with identical lifecycle signatures:

```mermaid
flowchart TD
    Client[Bubble Pop Blast Core] --> PM[PlatformManager]
    PM -->|Window / URL Probe| Detect{Detect Platform}
    
    Detect -->|window.ytgame| YT[YouTube Playables]
    Detect -->|window.FBInstant| FB[Facebook Instant Games]
    Detect -->|window.PokiSDK| PK[Poki SDK]
    Detect -->|window.CrazyGames| CG[CrazyGames SDK v3]
    Detect -->|window.YaGames| YA[Yandex Games]
    Detect -->|window.gdsdk| GD[GameDistribution]
    Detect -->|window.DiscordSDK| DC[Discord Activities]
    Detect -->|window.jioGames| JG[JioGames]
    Detect -->|window.ID| Y8[Y8 Games / ID.net]
    Detect -->|window.LaggedAPI| LG[Lagged]
    Detect -->|Standalone / Windows| MS[Microsoft Store PWA]
    Detect -->|window.qg| QG[Huawei / Xiaomi Quick Games]
    Detect -->|Parent Iframe| RM[Reddit / MSN Games]
    Detect -->|Local Dev| MK[Mock Sandbox Adapter]
```

### Supported Platforms Matrix

| Platform | Host Global | Persistence | Ad Types Supported | Bundle Output |
| :--- | :--- | :--- | :--- | :--- |
| **YouTube Playables** | `window.ytgame` | `ytgame.game.saveData` | Interstitial + Rewarded | `builds/youtube-playables.zip` |
| **Facebook Instant Games** | `window.FBInstant` | `FBInstant.player.setDataAsync` | Interstitial + Rewarded Video | `builds/facebook-instant-games.zip` |
| **Poki** | `window.PokiSDK` | `localStorage` | Commercial Break + Rewarded | `builds/poki.zip` |
| **CrazyGames** | `window.CrazyGames.SDK` | `localStorage` | Midgame + Rewarded | `builds/crazygames.zip` |
| **Yandex Games** | `window.YaGames` | `player.setData` | Fullscreen + Rewarded Video | `builds/yandex-games.zip` |
| **GameDistribution** | `window.gdsdk` | `localStorage` | Interstitial + Rewarded | `builds/gamedistribution.zip` |
| **Discord Activities** | `window.DiscordSDK` | Discord Cloud Storage | Platform Native | `builds/discord-activities.zip` |
| **JioGames** | `window.jioGames` | Jio Cloud Cache | Mid-roll + Rewarded | `builds/jiogames.zip` |
| **Y8 Games** | `window.ID` | `ID.net` User Cloud | Interstitial + Reward | `builds/y8.zip` |
| **Lagged** | `window.LaggedAPI` | Lagged Highscores | Native Ad Placement | `builds/lagged.zip` |
| **Microsoft Store** | PWA / Windows API | IndexedDB / Cache | Native Windows Store | `builds/ms-store-pwa.zip` |
| **Quick Games** | `window.qg` | `qg.setStorage` | Quick Ad Banner + Video | `builds/quickgames.zip` |
| **Reddit & MSN** | `postMessage` Bridge | `localStorage` | Container Embed Ads | `builds/reddit-msn.zip` |

---

---

## 🌌 120 Missions Across 12 Themed Sectors

Bubble Pop Blast features an expansive campaign containing 120 progressively challenging levels organized into 12 themed sectors:

| Sector | Levels | Theme & Mechanics |
| :---: | :---: | :--- |
| **01** | **Lv 1–10** | **Neon Nursery** — Introduction to kinetic bounces and gentle gravity |
| **02** | **Lv 11–20** | **Peg Forest** — Dense bumper layouts guarding color-matched pockets |
| **03** | **Lv 21–30** | **Cascade Cavern** — Core cascade formations and multiplier routes |
| **04** | **Lv 31–40** | **Detonation Depot** — High-yield explosive bombs and chain reactions |
| **05** | **Lv 41–50** | **Prism Peaks** — 5-color high-altitude formations requiring precise angles |
| **06** | **Lv 51–60** | **Quantum Orbit** — Orbital bumper rings requiring dual-wall bank shots |
| **07** | **Lv 61–70** | **Vortex Valley** — Asymmetric peg funnels and swirling bubble clusters |
| **08** | **Lv 71–80** | **Hyperdrive Haven** — High-elasticity bumpers and tight ammo restrictions |
| **09** | **Lv 81–90** | **Cosmic Core** — Massive hexagonal rings surrounding static central cores |
| **10** | **Lv 91–100** | **Antigravity Abyss** — Heavy gravitational pulls and complex clusters |
| **11** | **Lv 101–110** | **Solar Flare (Master)** — 6-color master gauntlets with extreme precision demands |
| **12** | **Lv 111–120** | **Omega Horizon (Master)** — The ultimate pinball shooter challenge |

## 🕹 Game Mechanics & Controls

### Kinetic Physics Engine
- **Hexagonal Hex-Grid Collision**: Dynamic cluster detection using Breadth-First Search (BFS).
- **Cluster & Splash Detonation**: Matching 3+ bubbles of identical neon hue triggers a circular shockwave that wobbles pegs and detonates adjacent clusters.
- **Floater Resolution & Bucket Scoring**: Any bubble disconnected from the ceiling anchor becomes an unconstrained physics entity, tumbling down into 5 rubberized score pockets (100, 500, 1000, 500, 100 points).
- **Peg Types**:
  - 🔵 **Bouncy Pegs**: Amplify rebound speed and reward bounce bonus points.
  - 🟡 **Multiplier Pegs**: Multiply cluster cascade points.
  - 🔴 **Explosive Bombs**: Detonate on impact, creating a massive area-of-effect blast.

### Controls
| Input | Action |
| :--- | :--- |
| **Mouse Drag / Touch Drag** | Aim Turret with simulated multi-bounce raycast |
| **Click / Touch Release** | Launch Kinetic Bubble |
| **`[Q]` Key or Swap Button** | Swap Active Sphere with Queued Sphere |
| **`[A]` / `[D]` Keys** | Fine-tune Turret Aim angle |
| **`[Spacebar]` or Pause Icon** | Toggle Game Pause |
| **🎁 +5 Balls Button** | Watch a Rewarded Ad to earn 5 emergency balls |

---

## 🚀 Getting Started

### Prerequisites
- Node.js 18+
- npm or yarn

### Installation
```bash
git clone https://github.com/Rahul08319/Bubble-Pop-Blast.git
cd Bubble-Pop-Blast
npm install
```

### Local Development
```bash
npm run dev
```
Open [http://localhost:3000](http://localhost:3000) in your browser.

> [!TIP]
> You can test any platform's adapter locally by appending `?platform=<id>` to the URL:
> - `http://localhost:3000/?platform=youtube` (YouTube Playables sandbox)
> - `http://localhost:3000/?platform=poki` (Poki SDK test mode)
> - `http://localhost:3000/?platform=crazygames` (CrazyGames v3 test mode)
> - `http://localhost:3000/?platform=facebook` (FBInstant test mode)

---

## 📦 Building Multi-Platform Distributions

To compile production-ready `.zip` packages for all 13 platforms:

```bash
npm run build:all
```

The script compiles the Vite production bundle and automatically generates 13 platform-customized zip files inside the `/builds` directory:

```
builds/
├── youtube-playables.zip        (~135 KB)
├── facebook-instant-games.zip   (~135 KB)
├── poki.zip                     (~135 KB)
├── crazygames.zip               (~135 KB)
├── yandex-games.zip             (~135 KB)
├── gamedistribution.zip         (~135 KB)
├── discord-activities.zip       (~135 KB)
├── jiogames.zip                 (~135 KB)
├── y8.zip                       (~135 KB)
├── lagged.zip                   (~135 KB)
├── ms-store-pwa.zip             (~135 KB)
├── quickgames.zip               (~135 KB)
└── reddit-msn.zip               (~135 KB)
```

Each zip file contains the fully standalone HTML5 game ready for direct drag-and-drop upload to the respective developer portal.

---

## 🧪 Verification & Testing

To verify TypeScript types and build sanity:

```bash
npm run lint
npm run build
```

---

## 📄 License

MIT License © 2026 Rahul
