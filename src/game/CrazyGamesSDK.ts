/**
 * CrazyGames HTML5 SDK v3 Adapter.
 * Follows the official CrazyGames SDK specification (window.CrazyGames.SDK)
 * while remaining completely playable offline and during Basic Launch without SDK script injection.
 */

interface CrazyGamesV3SDK {
  init?: () => Promise<void>;
  environment?: string;
  game?: {
    gameplayStart?: () => void;
    gameplayStop?: () => void;
    happytime?: () => void;
    loadingStart?: () => void;
    loadingStop?: () => void;
  };
  ad?: {
    requestAd?: (
      type: 'midgame' | 'rewarded',
      callbacks?: {
        adStarted?: () => void;
        adFinished?: () => void;
        adError?: (error: unknown) => void;
      }
    ) => void;
  };
}

declare global {
  interface Window {
    CrazyGames?: {
      SDK?: CrazyGamesV3SDK;
    };
  }
}

export interface AdRequestResult {
  shown: boolean;
  rewarded: boolean;
  reason?: string;
}

class CrazyGamesSDKAdapter {
  private initialized = false;
  private activeGameplay = false;
  private onMuteChange: ((muted: boolean) => void) | null = null;
  private onForcePause: (() => void) | null = null;

  public bindCallbacks(callbacks: {
    onMuteChange: (muted: boolean) => void;
    onForcePause: () => void;
  }): void {
    this.onMuteChange = callbacks.onMuteChange;
    this.onForcePause = callbacks.onForcePause;
  }

  public isSDKAvailable(): boolean {
    return typeof window !== 'undefined' && Boolean(window.CrazyGames?.SDK);
  }

  public async init(): Promise<void> {
    if (this.initialized) return;
    this.initialized = true;

    const sdk = window.CrazyGames?.SDK;
    if (!sdk?.init) return;

    try {
      await sdk.init();
    } catch {
      // Safe fallback when running locally or offline
    }
  }

  public loadingStart(): void {
    try {
      window.CrazyGames?.SDK?.game?.loadingStart?.();
    } catch {
      // No-op outside CrazyGames container
    }
  }

  public loadingStop(): void {
    try {
      window.CrazyGames?.SDK?.game?.loadingStop?.();
    } catch {
      // No-op outside CrazyGames container
    }
  }

  public gameplayStart(): void {
    if (this.activeGameplay) return;
    this.activeGameplay = true;
    try {
      window.CrazyGames?.SDK?.game?.gameplayStart?.();
    } catch {
      // No-op outside CrazyGames container
    }
  }

  public gameplayStop(): void {
    if (!this.activeGameplay) return;
    this.activeGameplay = false;
    try {
      window.CrazyGames?.SDK?.game?.gameplayStop?.();
    } catch {
      // No-op outside CrazyGames container
    }
  }

  public happytime(): void {
    try {
      window.CrazyGames?.SDK?.game?.happytime?.();
    } catch {
      // No-op outside CrazyGames container
    }
  }

  /**
   * Requests a CrazyGames ad only when the live SDK is loaded.
   * Never simulates or fakes a rewarded outcome offline.
   */
  public requestAd(type: 'midgame' | 'rewarded'): Promise<AdRequestResult> {
    const requestAdFn = window.CrazyGames?.SDK?.ad?.requestAd;
    if (!requestAdFn) {
      return Promise.resolve({
        shown: false,
        rewarded: false,
        reason: 'SDK_UNAVAILABLE',
      });
    }

    return new Promise((resolve) => {
      try {
        requestAdFn(type, {
          adStarted: () => {
            this.gameplayStop();
            this.onForcePause?.();
            this.onMuteChange?.(true);
          },
          adFinished: () => {
            this.onMuteChange?.(false);
            resolve({
              shown: true,
              rewarded: type === 'rewarded',
            });
          },
          adError: () => {
            this.onMuteChange?.(false);
            resolve({
              shown: false,
              rewarded: false,
              reason: 'AD_ERROR',
            });
          },
        });
      } catch {
        this.onMuteChange?.(false);
        resolve({
          shown: false,
          rewarded: false,
          reason: 'SDK_CALL_FAILED',
        });
      }
    });
  }
}

export const crazyGamesSDK = new CrazyGamesSDKAdapter();
