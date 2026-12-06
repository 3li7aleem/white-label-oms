export {};
declare global {
  interface Window {
    omsDesktop?: {
      call: (method: string, ...args: any[]) => Promise<any>;
      preferences: () => Record<string, string>;
      setPreference: (key: string, value: string | null) => void;
      onChanged: (callback: (collection: string) => void) => () => void;
      checkForUpdates: () => Promise<{ ok: boolean; error?: string }>;
      downloadUpdate: () => Promise<{ ok: boolean; error?: string }>;
      installUpdate: () => Promise<{ ok: boolean; error?: string }>;
      onUpdateStatus: (callback: (status: { state: string; version?: string; percent?: number; error?: string }) => void) => () => void;
    };
  }
}
