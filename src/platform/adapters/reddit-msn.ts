import { PlatformAdapter } from '../types';

export class RedditMsnAdapter implements PlatformAdapter {
  name = 'MSN & Reddit Games';
  isSupported = typeof window !== 'undefined' && (
    window.location.search.includes('reddit') ||
    window.location.search.includes('msn') ||
    window.parent !== window
  );
  private _onPauseCallback: (() => void) | null = null;
  private _onResumeCallback: (() => void) | null = null;
  private _onAudioCallback: ((enabled: boolean) => void) | null = null;

  async init(): Promise<boolean> {
    window.addEventListener('message', (event) => {
      const data = event.data;
      if (!data) return;
      if (data.type === 'PAUSE_GAME' && this._onPauseCallback) this._onPauseCallback();
      if (data.type === 'RESUME_GAME' && this._onResumeCallback) this._onResumeCallback();
      if (data.type === 'MUTE_AUDIO' && this._onAudioCallback) this._onAudioCallback(false);
      if (data.type === 'UNMUTE_AUDIO' && this._onAudioCallback) this._onAudioCallback(true);
    });
    return true;
  }
  firstFrameReady(): void {}
  gameReady(): void {}
  isAudioEnabled(): boolean { return true; }
  onAudioEnabledChange(cb: (enabled: boolean) => void): void { this._onAudioCallback = cb; }
  onPause(cb: () => void): void { this._onPauseCallback = cb; }
  onResume(cb: () => void): void { this._onResumeCallback = cb; }
  async saveData(data: any): Promise<boolean> {
    localStorage.setItem('BUBBLE_BLAST_SAVE', JSON.stringify(data));
    return true;
  }
  async loadData(): Promise<any> {
    const raw = localStorage.getItem('BUBBLE_BLAST_SAVE');
    return raw ? JSON.parse(raw) : null;
  }
  async sendScore(score: number): Promise<void> { console.log('[Reddit/MSN] Score:', score); }
  async showInterstitialAd(): Promise<boolean> { return true; }
  async showRewardedAd(): Promise<boolean> { return true; }
  async getLanguage(): Promise<string> { return navigator.language || 'en-US'; }
  logError(): void {}
  logWarning(): void {}
}
