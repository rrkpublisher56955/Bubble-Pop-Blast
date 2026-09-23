export const PlatformType = {
  YOUTUBE: 'youtube',
  FACEBOOK: 'facebook',
  POKI: 'poki',
  CRAZYGAMES: 'crazygames',
  YANDEX: 'yandex',
  GAMEDISTRIBUTION: 'gamedistribution',
  DISCORD: 'discord',
  JIOGAMES: 'jiogames',
  Y8: 'y8',
  LAGGED: 'lagged',
  MS_STORE: 'msstore',
  QUICKGAMES: 'quickgames',
  REDDIT_MSN: 'reddit',
  MOCK: 'mock'
} as const;

export type PlatformTypeValue = typeof PlatformType[keyof typeof PlatformType];

export interface PlatformAdapter {
  name: string;
  isSupported: boolean;
  inPlayablesEnv?: boolean;
  init(): Promise<boolean>;
  firstFrameReady(): void;
  gameReady(): void;
  isAudioEnabled(): boolean;
  onAudioEnabledChange(cb: (enabled: boolean) => void): void;
  onPause(cb: () => void): void;
  onResume(cb: () => void): void;
  saveData(data: any): Promise<boolean>;
  loadData(): Promise<any>;
  sendScore(score: number): Promise<void>;
  showInterstitialAd(): Promise<boolean>;
  showRewardedAd(rewardId?: string): Promise<boolean>;
  getLanguage(): Promise<string>;
  logError(err?: any): void;
  logWarning(warn?: any): void;
}
