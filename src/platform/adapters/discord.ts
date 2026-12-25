import { PlatformAdapter } from '../types';

export class DiscordAdapter implements PlatformAdapter {
  name = 'Discord Activities';
  isSupported = typeof window !== 'undefined' && window.location.search.includes('frame_id');
  private _onPauseCallback: (() => void) | null = null;
  private _onResumeCallback: (() => void) | null = null;
  private _onAudioCallback: ((enabled: boolean) => void) | null = null;

  async init(): Promise<boolean> { return true; }
  firstFrameReady(): void {}
  gameReady(): void {}
  isAudioEnabled(): boolean { return true; }
  onAudioEnabledChange(cb: (enabled: boolean) => void): void { this._onAudioCallback = cb; }
  onPause(cb: () => void): void { this._onPauseCallback = cb; }
  onResume(cb: () => void): void { this._onResumeCallback = cb; }

  async saveData(data: any): Promise<boolean> {
    localStorage.setItem('BUBBLE_BLAST_DISCORD', JSON.stringify(data));
    return true;
  }

  async loadData(): Promise<any> {
    const raw = localStorage.getItem('BUBBLE_BLAST_DISCORD') || localStorage.getItem('BUBBLE_BLAST_SAVE');
    return raw ? JSON.parse(raw) : null;
  }

  async sendScore(score: number): Promise<void> { console.log('[Discord] Score:', score); }
  async showInterstitialAd(): Promise<boolean> { return true; }
  async showRewardedAd(): Promise<boolean> { return true; }
  async getLanguage(): Promise<string> { return navigator.language || 'en-US'; }
  logError(): void {}
  logWarning(): void {}
}
