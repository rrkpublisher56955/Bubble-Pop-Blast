import { PlatformAdapter } from '../types';

declare global {
  interface Window {
    YaGames?: any;
  }
}

export class YandexAdapter implements PlatformAdapter {
  name = 'Yandex Games';
  isSupported = typeof window !== 'undefined' && typeof window.YaGames !== 'undefined';
  private ysdk: any = null;
  private player: any = null;
  private _onPauseCallback: (() => void) | null = null;
  private _onResumeCallback: (() => void) | null = null;
  private _onAudioCallback: ((enabled: boolean) => void) | null = null;

  async init(): Promise<boolean> {
    if (this.isSupported) {
      try {
        this.ysdk = await window.YaGames.init();
        try { this.player = await this.ysdk.getPlayer(); } catch {}
      } catch (err) {
        console.warn('[Yandex] init error:', err);
      }
    }
    return true;
  }

  firstFrameReady(): void {}
  gameReady(): void {
    if (this.ysdk?.features?.LoadingAPI?.ready) {
      this.ysdk.features.LoadingAPI.ready();
    }
  }

  isAudioEnabled(): boolean { return true; }
  onAudioEnabledChange(cb: (enabled: boolean) => void): void { this._onAudioCallback = cb; }
  onPause(cb: () => void): void { this._onPauseCallback = cb; }
  onResume(cb: () => void): void { this._onResumeCallback = cb; }

  async saveData(data: any): Promise<boolean> {
    if (this.player) {
      try {
        await this.player.setData({ BUBBLE_BLAST: data });
        return true;
      } catch {}
    }
    localStorage.setItem('BUBBLE_BLAST_SAVE', JSON.stringify(data));
    return true;
  }

  async loadData(): Promise<any> {
    if (this.player) {
      try {
        const res = await this.player.getData(['BUBBLE_BLAST']);
        if (res?.BUBBLE_BLAST) return res.BUBBLE_BLAST;
      } catch {}
    }
    const raw = localStorage.getItem('BUBBLE_BLAST_SAVE');
    return raw ? JSON.parse(raw) : null;
  }

  async sendScore(score: number): Promise<void> {
    if (this.ysdk?.getLeaderboards) {
      try {
        const lb = await this.ysdk.getLeaderboards();
        await lb.setLeaderboardScore('MainLeaderboard', score);
      } catch {}
    }
  }

  async showInterstitialAd(): Promise<boolean> {
    if (this.ysdk?.adv) {
      return new Promise((resolve) => {
        this.ysdk.adv.showFullscreenAdv({
          callbacks: {
            onOpen: () => { if (this._onPauseCallback) this._onPauseCallback(); },
            onClose: () => { if (this._onResumeCallback) this._onResumeCallback(); resolve(true); },
            onError: () => resolve(false)
          }
        });
      });
    }
    return true;
  }

  async showRewardedAd(): Promise<boolean> {
    if (this.ysdk?.adv) {
      return new Promise((resolve) => {
        this.ysdk.adv.showRewardedVideo({
          callbacks: {
            onOpen: () => { if (this._onPauseCallback) this._onPauseCallback(); },
            onRewarded: () => {},
            onClose: () => { if (this._onResumeCallback) this._onResumeCallback(); resolve(true); },
            onError: () => resolve(false)
          }
        });
      });
    }
    return true;
  }

  async getLanguage(): Promise<string> {
    return this.ysdk?.environment?.i18n?.lang || navigator.language || 'ru';
  }

  logError(): void {}
  logWarning(): void {}
}
