import { PlatformAdapter } from '../types';

declare global {
  interface Window {
    PokiSDK?: any;
  }
}

export class PokiAdapter implements PlatformAdapter {
  name = 'Poki';
  isSupported = typeof window !== 'undefined' && typeof window.PokiSDK !== 'undefined';
  private _onPauseCallback: (() => void) | null = null;
  private _onResumeCallback: (() => void) | null = null;
  private _onAudioCallback: ((enabled: boolean) => void) | null = null;

  async init(): Promise<boolean> {
    if (this.isSupported) {
      try {
        await window.PokiSDK.init();
        window.PokiSDK.gameLoadingStart();
      } catch (err) {
        console.warn('[Poki] init error:', err);
      }
    }
    return true;
  }

  firstFrameReady(): void {}
  gameReady(): void {
    if (this.isSupported && window.PokiSDK?.gameLoadingFinished) {
      window.PokiSDK.gameLoadingFinished();
    }
  }

  isAudioEnabled(): boolean { return true; }
  onAudioEnabledChange(cb: (enabled: boolean) => void): void { this._onAudioCallback = cb; }
  onPause(cb: () => void): void { this._onPauseCallback = cb; }
  onResume(cb: () => void): void { this._onResumeCallback = cb; }

  async saveData(data: any): Promise<boolean> {
    localStorage.setItem('BUBBLE_BLAST_POKI_SAVE', JSON.stringify(data));
    return true;
  }

  async loadData(): Promise<any> {
    const raw = localStorage.getItem('BUBBLE_BLAST_POKI_SAVE') || localStorage.getItem('BUBBLE_BLAST_SAVE');
    return raw ? JSON.parse(raw) : null;
  }

  async sendScore(score: number): Promise<void> {
    console.log('[Poki] Score:', score);
  }

  async showInterstitialAd(): Promise<boolean> {
    if (this.isSupported && window.PokiSDK?.commercialBreak) {
      return new Promise((resolve) => {
        window.PokiSDK.commercialBreak(() => resolve(true));
      });
    }
    return true;
  }

  async showRewardedAd(): Promise<boolean> {
    if (this.isSupported && window.PokiSDK?.rewardedBreak) {
      return new Promise((resolve) => {
        window.PokiSDK.rewardedBreak((success: boolean) => resolve(Boolean(success)));
      });
    }
    return true;
  }

  async getLanguage(): Promise<string> { return navigator.language || 'en-US'; }
  logError(): void {}
  logWarning(): void {}
}
