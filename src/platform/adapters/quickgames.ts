import { PlatformAdapter } from '../types';

export class QuickGamesAdapter implements PlatformAdapter {
  name = 'Huawei & Xiaomi Quick Games';
  isSupported = typeof window !== 'undefined' && (typeof (window as any).qg !== 'undefined' || typeof (window as any).hbs !== 'undefined');
  private _onPauseCallback: (() => void) | null = null;
  private _onResumeCallback: (() => void) | null = null;
  private _onAudioCallback: ((enabled: boolean) => void) | null = null;

  async init(): Promise<boolean> {
    if (this.isSupported && (window as any).qg?.onHide) {
      (window as any).qg.onHide(() => { if (this._onPauseCallback) this._onPauseCallback(); });
      (window as any).qg.onShow(() => { if (this._onResumeCallback) this._onResumeCallback(); });
    }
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
  async sendScore(score: number): Promise<void> { console.log('[QuickGames] Score:', score); }
  async showInterstitialAd(): Promise<boolean> { return true; }
  async showRewardedAd(): Promise<boolean> { return true; }
  async getLanguage(): Promise<string> { return 'zh-CN'; }
  logError(): void {}
  logWarning(): void {}
}
