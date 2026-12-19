export function decodeBitset(base64: string, count: number): (index: number) => boolean;
export function encodeBitset(indices: Iterable<number>, count: number): string;
export function baseItemOf(id: string): string;
export function touchesReserved(items: string[], reserved: Set<string>): boolean;
export function ownsItem(itemId: string, ownedItems: Set<string>): boolean;
export type PoolOffer = { offerId: string; item: string; items: string[]; name: string; category: string; rarity: string; unit: number; piece: { id: string; variant?: string; colors?: Record<string, string> } };
export function planSeason<T extends { offerId: string; item: string; category: string; rarity: string }>(pool: T[], history: Set<string>, count: number, opts?: { rarities?: string[] }): T[];
export function alternativesFor<T extends { offerId: string; item: string; category: string; rarity: string }>(offer: { offerId: string; item: string; category: string; rarity: string }, pool: T[], taken: Set<string>, max?: number): T[];
export function effectiveReward<T extends { offerId: string; items: string[] }>(primary: T, alternatives: T[], ownedOffers: Set<string>, ownedItems: Set<string>): T | null;
