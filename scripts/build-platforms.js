/**
 * Multi-Platform Automated Game Bundler
 * Produces compliant production zip distributions for all 13 supported gaming platforms:
 * 1. YouTube Playables (Direct Native SDK)
 * 2. Facebook Instant Games (FBInstant 7.1)
 * 3. Poki (PokiSDK v2)
 * 4. CrazyGames (CrazyGames SDK v3)
 * 5. Yandex Games (YaGames v2)
 * 6. GameDistribution (gdsdk)
 * 7. Discord Activities (Embedded App SDK)
 * 8. JioGames (JioSDK)
 * 9. Y8 Games (ID.net)
 * 10. Lagged (LaggedAPI v1)
 * 11. Microsoft Store (PWA / Offline Package)
 * 12. Quick Games (Huawei & Xiaomi qg)
 * 13. Reddit & MSN Games (Iframe Embed)
 */

import fs from 'fs';
import path from 'path';
import { execSync } from 'child_process';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT_DIR = path.resolve(__dirname, '..');
const DIST_DIR = path.join(ROOT_DIR, 'dist');
const BUILDS_DIR = path.join(ROOT_DIR, 'builds');
const TEMP_DIR = path.join(ROOT_DIR, '.temp_build');

// 1. Ensure fresh Vite build
console.log('🚀 Running production build via Vite...');
execSync('npm run build', { cwd: ROOT_DIR, stdio: 'inherit' });

if (!fs.existsSync(DIST_DIR)) {
  console.error('❌ dist/ directory not found! Build failed.');
  process.exit(1);
}

// 2. Prepare output directories
if (!fs.existsSync(BUILDS_DIR)) {
  fs.mkdirSync(BUILDS_DIR, { recursive: true });
}
if (fs.existsSync(TEMP_DIR)) {
  fs.rmSync(TEMP_DIR, { recursive: true, force: true });
}
fs.mkdirSync(TEMP_DIR, { recursive: true });

const PLATFORMS = [
  {
    id: 'youtube-playables',
    name: 'YouTube Playables',
    zipName: 'youtube-playables.zip',
    transformHtml: (html) => {
      // Ensure https://www.youtube.com/game_api/v1 is first in <head>
      if (!html.includes('https://www.youtube.com/game_api/v1')) {
        return html.replace('<head>', '<head>\n    <script src="https://www.youtube.com/game_api/v1"></script>');
      }
      return html;
    }
  },
  {
    id: 'facebook-instant-games',
    name: 'Facebook Instant Games',
    zipName: 'facebook-instant-games.zip',
    extraFiles: {
      'fbapp-config.json': JSON.stringify({
        instant_games: {
          platform_version: '7.1',
          orientation: 'portrait',
          navigation_menu_version: 'NAV_FLOATING'
        }
      }, null, 2)
    },
    transformHtml: (html) => {
      return html.replace('<head>', '<head>\n    <script src="https://connect.facebook.net/en_US/fbinstant.7.1.js"></script>');
    }
  },
  {
    id: 'poki',
    name: 'Poki',
    zipName: 'poki.zip',
    transformHtml: (html) => {
      return html.replace('<head>', '<head>\n    <script src="https://game-cdn.poki.com/scripts/v2/poki-sdk.js"></script>');
    }
  },
  {
    id: 'crazygames',
    name: 'CrazyGames',
    zipName: 'crazygames.zip',
    transformHtml: (html) => {
      return html.replace('<head>', '<head>\n    <script src="https://sdk.crazygames.com/crazygames-sdk-v3.js"></script>');
    }
  },
  {
    id: 'yandex-games',
    name: 'Yandex Games',
    zipName: 'yandex-games.zip',
    transformHtml: (html) => {
      return html.replace('<head>', '<head>\n    <script src="https://yandex.ru/games/sdk/v2"></script>');
    }
  },
  {
    id: 'gamedistribution',
    name: 'GameDistribution',
    zipName: 'gamedistribution.zip',
    transformHtml: (html) => {
      return html.replace('<head>', '<head>\n    <script>window["GD_OPTIONS"] = { gameId: "bubble-pop-blast", onEvent: function() {} };</script>\n    <script src="https://html5.api.gamedistribution.com/main.min.js"></script>');
    }
  },
  {
    id: 'discord-activities',
    name: 'Discord Activities',
    zipName: 'discord-activities.zip',
    transformHtml: (html) => {
      return html.replace('<head>', '<head>\n    <meta name="discord-embedded-app" content="true">');
    }
  },
  {
    id: 'jiogames',
    name: 'JioGames',
    zipName: 'jiogames.zip',
    transformHtml: (html) => {
      return html.replace('<head>', '<head>\n    <script src="https://assets.jiogames.com/sdk/jiogames-sdk.min.js"></script>');
    }
  },
  {
    id: 'y8',
    name: 'Y8 Games',
    zipName: 'y8.zip',
    transformHtml: (html) => {
      return html.replace('<head>', '<head>\n    <script src="https://cdn.y8.com/api/sdk.js"></script>');
    }
  },
  {
    id: 'lagged',
    name: 'Lagged',
    zipName: 'lagged.zip',
    transformHtml: (html) => {
      return html.replace('<head>', '<head>\n    <script src="https://lagged.com/api/v1/lagged.js"></script>');
    }
  },
  {
    id: 'ms-store',
    name: 'Microsoft Store (PWA)',
    zipName: 'ms-store-pwa.zip',
    extraFiles: {
      'manifest.webmanifest': JSON.stringify({
        name: 'Bubble Pop Blast',
        short_name: 'BubblePop',
        start_url: '/',
        display: 'fullscreen',
        orientation: 'portrait',
        background_color: '#040815',
        theme_color: '#040815',
        icons: [
          {
            src: '/favicon.ico',
            sizes: '64x64 32x32 24x24 16x16',
            type: 'image/x-icon'
          }
        ]
      }, null, 2)
    },
    transformHtml: (html) => {
      return html.replace('<head>', '<head>\n    <link rel="manifest" href="manifest.webmanifest">');
    }
  },
  {
    id: 'quickgames',
    name: 'Huawei & Xiaomi Quick Games',
    zipName: 'quickgames.zip',
    transformHtml: (html) => {
      return html;
    }
  },
  {
    id: 'reddit-msn',
    name: 'Reddit & MSN Games',
    zipName: 'reddit-msn.zip',
    transformHtml: (html) => {
      return html;
    }
  }
];

function copyFolderSync(from, to) {
  fs.mkdirSync(to, { recursive: true });
  fs.readdirSync(from).forEach((element) => {
    const stat = fs.lstatSync(path.join(from, element));
    if (stat.isFile()) {
      fs.copyFileSync(path.join(from, element), path.join(to, element));
    } else if (stat.isDirectory()) {
      copyFolderSync(path.join(from, element), path.join(to, element));
    }
  });
}

function zipDirectory(sourceDir, outZipPath) {
  if (fs.existsSync(outZipPath)) {
    fs.unlinkSync(outZipPath);
  }

  if (process.platform === 'win32') {
    const cmd = `powershell -Command "Compress-Archive -Path '${sourceDir}\\*' -DestinationPath '${outZipPath}' -Force"`;
    execSync(cmd, { stdio: 'pipe' });
  } else {
    const cmd = `cd "${sourceDir}" && zip -r "${outZipPath}" .`;
    execSync(cmd, { stdio: 'pipe' });
  }
}

console.log('\n📦 Packaging distributions into /builds directory...\n');

const results = [];

for (const platform of PLATFORMS) {
  const targetDir = path.join(TEMP_DIR, platform.id);
  copyFolderSync(DIST_DIR, targetDir);

  // Transform index.html if platform requires
  const htmlPath = path.join(targetDir, 'index.html');
  if (fs.existsSync(htmlPath)) {
    let html = fs.readFileSync(htmlPath, 'utf8');
    if (platform.transformHtml) {
      html = platform.transformHtml(html);
    }
    fs.writeFileSync(htmlPath, html, 'utf8');
  }

  // Write extra files if specified
  if (platform.extraFiles) {
    for (const [filename, content] of Object.entries(platform.extraFiles)) {
      fs.writeFileSync(path.join(targetDir, filename), content, 'utf8');
    }
  }

  // Create Zip
  const zipPath = path.join(BUILDS_DIR, platform.zipName);
  zipDirectory(targetDir, zipPath);

  const stats = fs.statSync(zipPath);
  const sizeKb = (stats.size / 1024).toFixed(1);
  results.push({ name: platform.name, file: platform.zipName, size: `${sizeKb} KB` });
  console.log(`✅ [${platform.name}] -> builds/${platform.zipName} (${sizeKb} KB)`);
}

// Cleanup temp directory
fs.rmSync(TEMP_DIR, { recursive: true, force: true });

console.log('\n🎉 ALL 13 PLATFORM BUNDLES SUCCESSFULLY CREATED!\n');
console.table(results);
