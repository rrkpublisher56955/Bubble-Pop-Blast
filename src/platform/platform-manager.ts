import { PlatformAdapter, PlatformType } from './types';
import { YouTubeAdapter } from './adapters/youtube';
import { FacebookAdapter } from './adapters/facebook';
import { PokiAdapter } from './adapters/poki';
import { CrazyGamesAdapter } from './adapters/crazygames';
import { YandexAdapter } from './adapters/yandex';
import { GameDistributionAdapter } from './adapters/gamedistribution';
import { DiscordAdapter } from './adapters/discord';
import { JioGamesAdapter } from './adapters/jiogames';
import { Y8Adapter } from './adapters/y8';
import { LaggedAdapter } from './adapters/lagged';
import { MicrosoftStoreAdapter } from './adapters/ms-store';
import { QuickGamesAdapter } from './adapters/quickgames';
import { RedditMsnAdapter } from './adapters/reddit-msn';
import { MockAdapter } from './adapters/mock';

class PlatformManagerClass implements PlatformAdapter {
  private adapter: PlatformAdapter;
  private initialized = false;
  private initPromise: Promise<boolean> | null = null;
  private firstFrameReported = false;
  private gameReadyReported = false;

  constructor() {
    this.adapter = this.detectPlatform();
  }

  get name(): string {
    return this.adapter.name;
  }

  get isSupported(): boolean {
    return this.adapter.isSupported;
  }

  get inPlayablesEnv(): boolean | undefined {
    return this.adapter.inPlayablesEnv;
  }

  public detectPlatform(): PlatformAdapter {
    if (typeof window === 'undefined') {
      return new MockAdapter();
    }

    // 1. Check URL parameters for explicit override (e.g. ?platform=youtube)
    try {
      const urlParams = new URLSearchParams(window.location.search);
      const forced = urlParams.get('platform')?.toLowerCase();
      if (forced) {
        switch (forced) {
          case 'youtube':
          case 'yt':
            return new YouTubeAdapter();
          case 'facebook':
          case 'fb':
            return new FacebookAdapter();
          case 'poki':
            return new PokiAdapter();
          case 'crazygames':
          case 'crazy':
            return new CrazyGamesAdapter();
          case 'yandex':
          case 'yagames':
            return new YandexAdapter();
          case 'gamedistribution':
          case 'gd':
            return new GameDistributionAdapter();
          case 'discord':
            return new DiscordAdapter();
          case 'jiogames':
          case 'jio':
            return new JioGamesAdapter();
          case 'y8':
            return new Y8Adapter();
          case 'lagged':
            return new LaggedAdapter();
          case 'msstore':
          case 'pwa':
            return new MicrosoftStoreAdapter();
          case 'quickgames':
          case 'qg':
            return new QuickGamesAdapter();
          case 'reddit':
          case 'msn':
            return new RedditMsnAdapter();
          case 'mock':
          case 'local':
            return new MockAdapter();
        }
      }
    } catch {
      // Ignore URL parsing errors
    }

    // 2. Proactive runtime inspection of window globals
    const win = window as any;

    // YouTube Playables
    if (win.ytgame) {
      return new YouTubeAdapter();
    }

    // Facebook Instant Games
    if (win.FBInstant) {
      return new FacebookAdapter();
    }

    // Poki SDK
    if (win.PokiSDK) {
      return new PokiAdapter();
    }

    // CrazyGames SDK
    if (win.CrazyGames) {
      return new CrazyGamesAdapter();
    }

    // Yandex Games
    if (win.YaGames) {
      return new YandexAdapter();
    }

    // GameDistribution
    if (win.gdsdk) {
      return new GameDistributionAdapter();
    }

    // Discord Embedded App SDK
    if (win.DiscordSDK || (win.location && win.location.ancestorOrigins && Array.from(win.location.ancestorOrigins).some((o: any) => o.includes('discord')))) {
      return new DiscordAdapter();
    }

    // JioGames
    if (win.jioGames) {
      return new JioGamesAdapter();
    }

    // Y8 / ID.net
    if (win.ID) {
      return new Y8Adapter();
    }

    // Lagged
    if (win.LaggedAPI) {
      return new LaggedAdapter();
    }

    // Xiaomi/Huawei Quick Games
    if (win.qg) {
      return new QuickGamesAdapter();
    }

    // Windows PWA / Microsoft Store
    if (win.matchMedia?.('(display-mode: standalone)').matches || win.Windows) {
      return new MicrosoftStoreAdapter();
    }

    // In iframe without specific SDK: check if Reddit/MSN embed
    if (win.parent && win.parent !== win) {
      return new RedditMsnAdapter();
    }

    // Default to Sandbox/Mock Adapter for local testing and standalone web
    return new MockAdapter();
  }

  public setAdapter(adapter: PlatformAdapter) {
    this.adapter = adapter;
    this.initialized = false;
    this.firstFrameReported = false;
    this.gameReadyReported = false;
  }

  public getAdapter(): PlatformAdapter {
    return this.adapter;
  }

  public async init(): Promise<boolean> {
    if (this.initialized) return true;
    if (this.initPromise) return this.initPromise;

    this.initPromise = (async () => {
      try {
        console.log(`[PlatformManager] Initializing active adapter: ${this.adapter.name}`);
        const success = await this.adapter.init();
        this.initialized = success;
        return success;
      } catch (err) {
        console.error('[PlatformManager] Init failed:', err);
        return false;
      }
    })();

    return this.initPromise;
  }

  public firstFrameReady(): void {
    if (this.firstFrameReported) return;
    this.firstFrameReported = true;
    console.log(`[PlatformManager] Reporting firstFrameReady via ${this.adapter.name}`);
    this.adapter.firstFrameReady();
  }

  public gameReady(): void {
    if (this.gameReadyReported) return;
    this.gameReadyReported = true;
    console.log(`[PlatformManager] Reporting gameReady via ${this.adapter.name}`);
    this.adapter.gameReady();
  }

  public isAudioEnabled(): boolean {
    return this.adapter.isAudioEnabled();
  }

  public onAudioEnabledChange(cb: (enabled: boolean) => void): void {
    this.adapter.onAudioEnabledChange(cb);
  }

  public onPause(cb: () => void): void {
    this.adapter.onPause(cb);
  }

  public onResume(cb: () => void): void {
    this.adapter.onResume(cb);
  }

  public async saveData(data: any): Promise<boolean> {
    return this.adapter.saveData(data);
  }

  public async loadData(): Promise<any> {
    return this.adapter.loadData();
  }

  public async sendScore(score: number): Promise<void> {
    return this.adapter.sendScore(score);
  }

  public async showInterstitialAd(): Promise<boolean> {
    return this.adapter.showInterstitialAd();
  }

  public async showRewardedAd(rewardId?: string): Promise<boolean> {
    return this.adapter.showRewardedAd(rewardId);
  }

  public async getLanguage(): Promise<string> {
    return this.adapter.getLanguage();
  }

  public logError(err?: any): void {
    this.adapter.logError(err);
  }

  public logWarning(warn?: any): void {
    this.adapter.logWarning(warn);
  }
}

export const PlatformManager = new PlatformManagerClass();
