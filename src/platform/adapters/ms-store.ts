import { PlatformAdapter } from '../types';

export class MicrosoftStoreAdapter implements PlatformAdapter {
  name = 'Microsoft Store';
  isSupported = typeof window !== 'undefined' && (
    window.matchMedia('(display-mode: standalone)').matches ||
    typeof (window as any).Windows !== 'undefined' ||
    navigator.userAgent.includes('MSAppHost')
  );
  private _onPauseCallback: (() => void) | null = null;
  private _onResumeCallback: (() => void) | null = null;
  private _onAudioCallback: ((enabled: boolean) => void) | null = null;

  async init(): Promise<boolean> {
    window.addEventListener('blur', () => { if (this._onPauseCallback) this._onPauseCallback(); });
    window.addEventListener('focus', () => { if (this._onResumeCallback) this._onResumeCallback(); });
    return true;
  }
  firstFrameReady(): void {}
  gameReady(): void {}
  isAudioEnabled(): boolean { return true; }
  onAudioEnabledChange(cb: (enabled: boolean) => void): void { this._onAudioCallback = cb; }
  onPause(cb: () => void): void { this._onPauseCallback = cb; }
  onResume(cb: () => void): void { this._onResumeCallback = cb; }
  async saveData(data: any): Promise<boolean> {
    localStorage.setItem('BUBBLE_BLAST_WINDOWS_SAVE', JSON.stringify(data));
    return true;
  }
  async loadData(): Promise<any> {
    const raw = localStorage.getItem('BUBBLE_BLAST_WINDOWS_SAVE') || localStorage.getItem('BUBBLE_BLAST_SAVE');
    return raw ? JSON.parse(raw) : null;
  }
  async sendScore(score: number): Promise<void> { console.log('[MS Store] Score:', score); }
  async showInterstitialAd(): Promise<boolean> { return true; }
  async showRewardedAd(): Promise<boolean> { return true; }
  async getLanguage(): Promise<string> { return navigator.language || 'en-US'; }
  logError(): void {}
  logWarning(): void {}
}
