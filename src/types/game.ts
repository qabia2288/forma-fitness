import type { ID } from './fitness';
export interface Resources { matter: number; energy: number }
export interface Building { id: ID; kind: 'forge' | 'walls' | 'observatory' | 'sanctuary'; level: number }
export interface Quest {
  id: ID; kind: 'steps' | 'training' | 'recovery';
  target: number; progress: number; expiresAt: string; claimedAt: string | null;
}
export interface InventoryItem { id: ID; kind: string; rarity: 'common' | 'rare' | 'epic'; quantity: number }
export interface GameProgress {
  userId: ID; xp: number; level: number; resources: Resources;
  buildings: Building[]; quests: Quest[]; inventory: InventoryItem[];
  skills: string[]; weather: 'clear' | 'storm';
  revision: number;
}
export interface RewardEvent {
  id: ID; sourceId: ID; localDay: string; delta: Resources;
  rulesVersion: 'economy-v1'; status: 'provisional' | 'confirmed';
}
export interface SyncCommand {
  id: ID; userId: ID; entityId: ID; baseRevision: number;
  type: 'save-workout'; payload: unknown; createdAt: string;
}
