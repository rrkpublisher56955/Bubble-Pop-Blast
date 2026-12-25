import { PlatformAdapter } from '../types';

declare global {
  interface Window {
    FBInstant?: any;
  }
}

export class FacebookAdapter implements PlatformAdapter {
  name = 'Facebook Instant Games';
  isSupported = typeof window !== 'undefined' && typeof window.FBInstant !== 'undefined';
  private _onPauseCallback: (() => void) | null = null;
  private _onResumeCallback: (() => void) | null = null;
  private _onAudioCallback: ((enabled: boolean) => void) | null = null;

  async init(): Promise<boolean> {
    if (this.isSupported) {
      try {
        await window.FBInstant.initializeAsync();
        window.FBInstant.setLoadingProgress(100);
        await window.FBInstant.startGameAsync();
        window.FBInstant.onPause(() => {
          if (this._onPauseCallback) this._onPauseCallback();
        });
      } catch (err) {
        console.warn('[Facebook] init error:', err);
      }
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
    const payload = typeof data === 'object' ? data : { gameData: data };
    if (this.isSupported && window.FBInstant?.player?.setDataAsync) {
      try {
        await window.FBInstant.player.setDataAsync(payload);
        return true;
      } catch {}
    }
    localStorage.setItem('BUBBLE_BLAST_SAVE', JSON.stringify(payload));
    return true;
  }

  async loadData(): Promise<any> {
    if (this.isSupported && window.FBInstant?.player?.getDataAsync) {
      try {
        const data = await window.FBInstant.player.getDataAsync(['highScore', 'level', 'gameData']);
        if (data && Object.keys(data).length > 0) return data;
      } catch {}
    }
    const local = localStorage.getItem('BUBBLE_BLAST_SAVE');
    return local ? JSON.parse(local) : null;
  }

  async sendScore(score: number): Promise<void> {
    if (this.isSupported && window.FBInstant?.getLeaderboardAsync) {
      try {
        const leaderboard = await window.FBInstant.getLeaderboardAsync('GlobalScore');
        await leaderboard.setScoreAsync(score);
      } catch {}
    }
  }

  async showInterstitialAd(): Promise<boolean> {
    if (this.isSupported && window.FBInstant?.getInterstitialAdAsync) {
      try {
        const ad = await window.FBInstant.getInterstitialAdAsync('PLACEMENT_ID');
        await ad.loadAsync();
        await ad.showAsync();
        return true;
      } catch {}
    }
    return true;
  }

  async showRewardedAd(): Promise<boolean> {
    if (this.isSupported && window.FBInstant?.getRewardedVideoAsync) {
      try {
        const ad = await window.FBInstant.getRewardedVideoAsync('REWARDED_ID');
        await ad.loadAsync();
        await ad.showAsync();
        return true;
      } catch {}
    }
    return true;
  }

  async getLanguage(): Promise<string> {
    if (this.isSupported && window.FBInstant?.getLocale) {
      return window.FBInstant.getLocale();
    }
    return navigator.language || 'en-US';
  }

  logError(): void {}
  logWarning(): void {}
}
