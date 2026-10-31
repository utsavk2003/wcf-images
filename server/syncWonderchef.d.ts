export interface StageItem {
  id: number;
  label: string;
}

export declare const SYNC_STAGES: StageItem[];

export interface SyncOptions {
  username?: string;
  password?: string;
  downloadDir?: string;
  headless?: boolean;
  onProgress?: (stageId: number, message: string, details?: any) => void;
}

export interface SyncResult {
  success: boolean;
  filename: string;
  filepath: string;
  fileSize: number;
  recordCount: number;
  timestamp: string;
  sample: any[];
  records: any[];
}

export declare function syncWonderchefInventory(options?: SyncOptions): Promise<SyncResult>;
