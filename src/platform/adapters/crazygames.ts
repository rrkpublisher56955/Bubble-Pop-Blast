import { PlatformAdapter } from '../types';

declare global {
  interface Window {
    CrazyGames?: any;
    crazygames?: any;
  }
}

export class CrazyGamesAdapter implements PlatformAdapter {
  name = 'CrazyGames';
  isSupported = typeof window !== 'undefined' && (typeof window.CrazyGames !== 'undefined' || typeof window.crazygames !== 'undefined');
  private _onPauseCallback: (() => void) | null = null;
  private _onResumeCallback: (() => void) | null = null;
  private _onAudioCallback: ((enabled: boolean) => void) | null = null;

  async init(): Promise<boolean> {
    if (this.isSupported && window.CrazyGames?.SDK) {
      try {
        await window.CrazyGames.SDK.init();
      } catch (err) {
        console.warn('[CrazyGames] init error:', err);
      }
    }
    return true;
  }

  firstFrameReady(): void {}
  gameReady(): void {
    if (this.isSupported && window.CrazyGames?.SDK?.game) {
      window.CrazyGames.SDK.game.loadingStop();
    }
  }

  isAudioEnabled(): boolean { return true; }
  onAudioEnabledChange(cb: (enabled: boolean) => void): void { this._onAudioCallback = cb; }
  onPause(cb: () => void): void { this._onPauseCallback = cb; }
  onResume(cb: () => void): void { this._onResumeCallback = cb; }

  async saveData(data: any): Promise<boolean> {
    if (this.isSupported && window.CrazyGames?.SDK?.data) {
      try {
        await window.CrazyGames.SDK.data.setItem('BUBBLE_BLAST_DATA', JSON.stringify(data));
        return true;
      } catch {}
    }
    localStorage.setItem('BUBBLE_BLAST_SAVE', JSON.stringify(data));
    return true;
  }

  async loadData(): Promise<any> {
    if (this.isSupported && window.CrazyGames?.SDK?.data) {
      try {
        const item = await window.CrazyGames.SDK.data.getItem('BUBBLE_BLAST_DATA');
        if (item) return JSON.parse(item);
      } catch {}
    }
    const raw = localStorage.getItem('BUBBLE_BLAST_SAVE');
    return raw ? JSON.parse(raw) : null;
  }

  async sendScore(score: number): Promise<void> { console.log('[CrazyGames] Score:', score); }

  async showInterstitialAd(): Promise<boolean> {
    if (this.isSupported && window.CrazyGames?.SDK?.ad) {
      return new Promise((resolve) => {
        window.CrazyGames.SDK.ad.requestAd('midgame', {
          adStarted: () => { if (this._onPauseCallback) this._onPauseCallback(); },
          adFinished: () => { if (this._onResumeCallback) this._onResumeCallback(); resolve(true); },
          adError: () => resolve(false)
        });
      });
    }
    return true;
  }

  async showRewardedAd(): Promise<boolean> {
    if (this.isSupported && window.CrazyGames?.SDK?.ad) {
      return new Promise((resolve) => {
        window.CrazyGames.SDK.ad.requestAd('rewarded', {
          adStarted: () => { if (this._onPauseCallback) this._onPauseCallback(); },
          adFinished: () => { if (this._onResumeCallback) this._onResumeCallback(); resolve(true); },
          adError: () => resolve(false)
        });
      });
    }
    return true;
  }

  async getLanguage(): Promise<string> { return navigator.language || 'en-US'; }
  logError(): void {}
  logWarning(): void {}
}
