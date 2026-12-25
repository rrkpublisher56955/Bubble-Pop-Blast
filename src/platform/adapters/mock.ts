import { PlatformAdapter } from '../types';

export class MockAdapter implements PlatformAdapter {
  name = 'Local Dev & Test Sandbox';
  isSupported = true;
  private _audioEnabled = true;
  private _onPauseCallback: (() => void) | null = null;
  private _onResumeCallback: (() => void) | null = null;
  private _onAudioCallback: ((enabled: boolean) => void) | null = null;
  private _saveStore: any = {};

  async init(): Promise<boolean> { return true; }
  firstFrameReady(): void { console.log('[Mock] firstFrameReady()'); }
  gameReady(): void { console.log('[Mock] gameReady()'); }
  isAudioEnabled(): boolean { return this._audioEnabled; }
  setAudioEnabled(enabled: boolean): void {
    this._audioEnabled = enabled;
    if (this._onAudioCallback) this._onAudioCallback(enabled);
  }
  onAudioEnabledChange(cb: (enabled: boolean) => void): void { this._onAudioCallback = cb; }
  onPause(cb: () => void): void { this._onPauseCallback = cb; }
  onResume(cb: () => void): void { this._onResumeCallback = cb; }
  async saveData(data: any): Promise<boolean> {
    this._saveStore = JSON.parse(JSON.stringify(data));
    localStorage.setItem('BUBBLE_BLAST_MOCK_SAVE', JSON.stringify(data));
    return true;
  }
  async loadData(): Promise<any> {
    if (Object.keys(this._saveStore).length > 0) return this._saveStore;
    const raw = localStorage.getItem('BUBBLE_BLAST_MOCK_SAVE') || localStorage.getItem('BUBBLE_BLAST_SAVE');
    return raw ? JSON.parse(raw) : null;
  }
  async sendScore(score: number): Promise<void> { console.log('[Mock] sendScore:', score); }
  async showInterstitialAd(): Promise<boolean> { return true; }
  async showRewardedAd(rewardId = 'extra-balls'): Promise<boolean> {
    console.log(`[Mock] Rewarded Ad (${rewardId})`);
    return true;
  }
  async getLanguage(): Promise<string> { return navigator.language || 'en-US'; }
  logError(): void {}
  logWarning(): void {}
}
