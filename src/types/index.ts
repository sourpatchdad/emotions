export type EmotionTier = 'core' | 'nuanced' | 'physical';
export type Direction = 'inside-out' | 'outside-in';
export type SyncStatus = 'pending' | 'synced' | 'failed';

export interface CoreEmotion {
  id: string;
  label: string;
  color: string;
  children: NuancedEmotion[];
}

export interface NuancedEmotion {
  id: string;
  label: string;
  description: string;
  children: PhysicalSymptom[];
}

export interface PhysicalSymptom {
  id: string;
  label: string;
  description: string;
}

export interface SessionEntry {
  core: CoreEmotion;
  nuanced: NuancedEmotion;
  physical: PhysicalSymptom;
}

export interface Session {
  id: string;
  created_at: string;
  entries: SessionEntry[];
  who_was_there: string;
  what_happened: string;
  where: string;
  sync_status: SyncStatus;
}

export interface User {
  id: string;
  email: string;
  created_at: string;
}

export interface WheelState {
  direction: Direction;
  activeTier: EmotionTier;
  selectedCore: string | null;
  selectedNuanced: string | null;
  selectedPhysical: string | null;
}

export interface AuthState {
  user: User | null;
  token: string | null;
  isAuthenticated: boolean;
}
