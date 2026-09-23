/**
 * YouTube Playables SDK Adapter (Direct Native Integration - Zero Playgama)
 * Official Reference: https://developers.google.com/youtube/gaming/playables/reference/sdk
 */

import { PlatformAdapter } from '../types';

declare global {
  interface Window {
    ytgame?: any;
  }
}

export class YouTubeAdapter implements PlatformAdapter {
  name = 'YouTube Playables';
  isSupported = typeof window !== 'undefined' && typeof window.ytgame !== 'undefined';
  inPlayablesEnv = this.isSupported && Boolean(window.ytgame?.IN_PLAYABLES_ENV);
  private _onPauseCallback: (() => void) | null = null;
  private _onResumeCallback: (() => void) | null = null;
  private _onAudioCallback: ((enabled: boolean) => void) | null = null;
  private _firstFrameReported = false;
  private _gameReadyReported = false;

  async init(): Promise<boolean> {
    console.log(`[YouTube Playables] Initializing (inPlayablesEnv: ${this.inPlayablesEnv})`);

    if (this.isSupported && window.ytgame?.system) {
      if (typeof window.ytgame.system.onPause === 'function') {
        window.ytgame.system.onPause(() => {
          console.log('[YouTube Playables] System onPause triggered');
          if (this._onPauseCallback) this._onPauseCallback();
        });
      }

      if (typeof window.ytgame.system.onResume === 'function') {
        window.ytgame.system.onResume(() => {
          console.log('[YouTube Playables] System onResume triggered');
          if (this._onResumeCallback) this._onResumeCallback();
        });
      }

      if (typeof window.ytgame.system.onAudioEnabledChange === 'function') {
        window.ytgame.system.onAudioEnabledChange((isAudioEnabled: boolean) => {
          console.log(`[YouTube Playables] AudioEnabled changed to: ${isAudioEnabled}`);
          if (this._onAudioCallback) this._onAudioCallback(isAudioEnabled);
        });
      }
    }

    return true;
  }

  firstFrameReady(): void {
    if (this._firstFrameReported) return;
    this._firstFrameReported = true;

    if (this.isSupported && window.ytgame?.game?.firstFrameReady) {
      try {
        window.ytgame.game.firstFrameReady();
        console.log('[YouTube Playables] firstFrameReady() invoked.');
      } catch (err) {
        console.warn('[YouTube Playables] firstFrameReady error:', err);
      }
    }
  }

  gameReady(): void {
    if (this._gameReadyReported) return;
    this._gameReadyReported = true;

    if (this.isSupported && window.ytgame?.game?.gameReady) {
      try {
        window.ytgame.game.gameReady();
        console.log('[YouTube Playables] gameReady() invoked.');
      } catch (err) {
        console.warn('[YouTube Playables] gameReady error:', err);
      }
    }
  }

  isAudioEnabled(): boolean {
    if (this.isSupported && window.ytgame?.system?.isAudioEnabled) {
      try {
        return Boolean(window.ytgame.system.isAudioEnabled());
      } catch (err) {
        console.warn('[YouTube Playables] isAudioEnabled query error:', err);
      }
    }
    return true;
  }

  onAudioEnabledChange(callback: (enabled: boolean) => void): void {
    this._onAudioCallback = callback;
  }

  onPause(callback: () => void): void {
    this._onPauseCallback = callback;
  }

  onResume(callback: () => void): void {
    this._onResumeCallback = callback;
  }

  async saveData(data: any): Promise<boolean> {
    const serialized = typeof data === 'string' ? data : JSON.stringify(data);

    if (serialized.length > 3 * 1024 * 1024) {
      console.error('[YouTube Playables] saveData exceeds 3 MiB limit');
      return false;
    }

    if (this.isSupported && window.ytgame?.game?.saveData && this.inPlayablesEnv) {
      try {
        await window.ytgame.game.saveData(serialized);
        console.log('[YouTube Playables] Cloud data saved.');
        return true;
      } catch (err) {
        console.warn('[YouTube Playables] Cloud saveData error, fallback to localStorage:', err);
      }
    }

    try {
      localStorage.setItem('BUBBLE_BLAST_SAVE', serialized);
      return true;
    } catch {
      return false;
    }
  }

  async loadData(): Promise<any> {
    if (this.isSupported && window.ytgame?.game?.loadData && this.inPlayablesEnv) {
      try {
        const raw = await window.ytgame.game.loadData();
        if (raw) return typeof raw === 'string' ? JSON.parse(raw) : raw;
      } catch (err) {
        console.warn('[YouTube Playables] Cloud loadData error:', err);
      }
    }

    try {
      const fallback = localStorage.getItem('BUBBLE_BLAST_SAVE');
      return fallback ? JSON.parse(fallback) : null;
    } catch {
      return null;
    }
  }

  async sendScore(scoreValue: number): Promise<void> {
    const intScore = Math.floor(Math.min(scoreValue, Number.MAX_SAFE_INTEGER));
    if (this.isSupported && window.ytgame?.engagement?.sendScore) {
      try {
        await window.ytgame.engagement.sendScore({ value: intScore });
        console.log(`[YouTube Playables] sendScore(${intScore}) succeeded.`);
      } catch (err) {
        console.warn('[YouTube Playables] sendScore error:', err);
      }
    }
  }

  async showInterstitialAd(): Promise<boolean> {
    if (this.isSupported && window.ytgame?.ads?.requestInterstitialAd) {
      try {
        await window.ytgame.ads.requestInterstitialAd();
        return true;
      } catch (err) {
        console.warn('[YouTube Playables] Interstitial ad error/skipped:', err);
        return false;
      }
    }
    return true;
  }

  async showRewardedAd(rewardId = 'extra-balls-5'): Promise<boolean> {
    if (this.isSupported && window.ytgame?.ads?.requestRewardedAd) {
      try {
        const earned = await window.ytgame.ads.requestRewardedAd(rewardId);
        return Boolean(earned);
      } catch (err) {
        console.warn('[YouTube Playables] Rewarded ad error:', err);
        return false;
      }
    }
    return true;
  }

  async getLanguage(): Promise<string> {
    if (this.isSupported && window.ytgame?.system?.getLanguage) {
      try {
        const lang = await window.ytgame.system.getLanguage();
        if (lang) return lang;
      } catch {}
    }
    return navigator.language || 'en-US';
  }

  logError(err?: any): void {
    if (this.isSupported && window.ytgame?.health?.logError) {
      window.ytgame.health.logError();
    }
  }

  logWarning(warn?: any): void {
    if (this.isSupported && window.ytgame?.health?.logWarning) {
      window.ytgame.health.logWarning();
    }
  }

  async openYTContent(videoId: string): Promise<void> {
    if (this.isSupported && window.ytgame?.engagement?.openYTContent) {
      try {
        await window.ytgame.engagement.openYTContent({
          id: videoId,
          contentType: window.ytgame.engagement.ContentType?.VIDEO
        });
      } catch {}
    }
  }
}
