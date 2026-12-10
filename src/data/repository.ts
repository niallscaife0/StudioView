import type { Artwork, Asset, AssetKind, AssetMime, LightPreset, Placement, Presentation, Room, Variant, VariantItem } from '../domain/types';

import type { ArtworkCollection } from '../domain/collections';
import type { SpatialArchive } from '../domain/archive';

export interface NewAssetInput {
  artworkId: string | null;
  kind: AssetKind;
  title: string;
  mimeType: AssetMime;
  width: number;
  height: number;
  transparency: boolean | null;
  original: Blob;
  thumbnail: Blob;
}

export interface NewVariantInput {
  presentationId: string;
  name: string;
  backgroundAssetId: string | null;
  items: VariantItem[];
  placements?: Placement[];
  roomId?: string | null;
  lighting?: Variant['lighting'];
  viewpoints?: Variant['viewpoints'];
  note?: string | null;
}

export interface RoomInput {
  title: string;
  lengthCm: number;
  widthCm: number;
  heightCm: number;
  wallColor: string;
  floorColor: string;
  light: LightPreset;
}

/** `items`, s'il est fourni, REMPLACE toute la liste (ordre compris), de façon atomique. */
export type VariantPatch = Partial<Pick<Variant, 'name' | 'backgroundAssetId' | 'items' | 'placements' | 'note' | 'roomId' | 'lighting' | 'viewpoints'>>;

export type AssetPatch = Partial<Pick<Asset, 'title' | 'artworkId' | 'kind'>>;

/** Couche de persistance. L'interface ne connaît ni IndexedDB ni Supabase. */
export interface Repository {
  readonly publications?: import('../domain/publicationRecord').PublicationService;
  readonly mode: 'local' | 'supabase';

  listArtworks(): Promise<Artwork[]>;
  getArtwork(id: string): Promise<Artwork | null>;
  createArtwork(title: string): Promise<Artwork>;
  renameArtwork(id: string, title: string): Promise<Artwork>;
  /** Hauteur réelle déclarée (cm) ; null pour l'effacer. */
  setArtworkHeight(id: string, heightCm: number | null): Promise<Artwork>;
  /** Supprime l'œuvre, ses présentations et variantes. Les photos restent dans Ressources, sans œuvre. */
  deleteArtwork(id: string): Promise<void>;

  listAssets(): Promise<Asset[]>;
  getAsset(id: string): Promise<Asset | null>;
  createAsset(input: NewAssetInput): Promise<Asset>;
  updateAsset(id: string, patch: AssetPatch): Promise<Asset>;
  /** Refuse (AssetInUseError) si l'image est utilisée, sauf withDependentVariants. */
  deleteAsset(id: string, opts?: { withDependentVariants?: boolean }): Promise<void>;
  getAssetBlob(asset: Asset, which: 'original' | 'thumbnail'): Promise<Blob>;

  listPresentations(): Promise<Presentation[]>;
  getPresentation(id: string): Promise<Presentation | null>;
  createPresentation(artworkId: string, title: string): Promise<Presentation>;
  /** Accrochage : présentation de mode 'room' dans une salle. */
  createHanging(roomId: string, title: string): Promise<Presentation>;

  listRooms(): Promise<Room[]>;
  getRoom(id: string): Promise<Room | null>;
  createRoom(input: RoomInput): Promise<Room>;
  updateRoom(id: string, input: RoomInput): Promise<Room>;
  /** Refuse (RoomInUseError) si des accrochages utilisent la salle. */
  deleteRoom(id: string): Promise<void>;
  renamePresentation(id: string, title: string): Promise<Presentation>;
  deletePresentation(id: string): Promise<void>;

  listCollections(): Promise<ArtworkCollection[]>;
  createCollection(title:string): Promise<ArtworkCollection>;
  updateCollection(id:string,title:string,artworkIds:string[]): Promise<ArtworkCollection>;
  deleteCollection(id:string): Promise<void>;

  listArchives(): Promise<SpatialArchive[]>;
  createArchive(variantId: string, title: string): Promise<SpatialArchive>;
  deleteArchive(id: string): Promise<void>;

  listVariants(): Promise<Variant[]>;
  getVariant(id: string): Promise<Variant | null>;
  createVariant(input: NewVariantInput): Promise<Variant>;
  updateVariant(id: string, patch: VariantPatch): Promise<Variant>;
  deleteVariant(id: string): Promise<void>;
}

export class AssetInUseError extends Error {
  constructor(public readonly variants: Variant[]) {
    super(`Cette image est utilisée dans ${variants.length} variante(s).`);
    this.name = 'AssetInUseError';
  }
}

export class RoomInUseError extends Error {
  constructor(public readonly count: number) {
    super(`Cette salle est utilisée par ${count} accrochage${count > 1 ? 's' : ''}. Supprime-les d’abord.`);
    this.name = 'RoomInUseError';
  }
}

export class NotFoundError extends Error {
  constructor(what: string) {
    super(`${what} introuvable, ou accès non autorisé.`);
    this.name = 'NotFoundError';
  }
}

/** Erreur réseau ou serveur : l'opération peut être retentée sans perte. */
export class SyncError extends Error {
  constructor(message: string, public readonly cause?: unknown) {
    super(message);
    this.name = 'SyncError';
  }
}

export function variantsUsingAsset(variants: Variant[], assetId: string): Variant[] {
  return variants.filter(
    (v) => v.backgroundAssetId === assetId || v.items.some((i) => i.assetId === assetId) || v.placements.some((p) => p.assetId === assetId),
  );
}

export function nowIso(): string {
  return new Date().toISOString();
}

export function cleanTitle(title: string, fallback: string): string {
  const t = title.trim().replace(/\s+/g, ' ').slice(0, 200);
  return t || fallback;
}
