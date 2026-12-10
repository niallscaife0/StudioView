import type { Artwork, Asset, Presentation, Room, Variant } from './types';
import { assetForPlacement } from '../features/hanging/geometry';
import { lightingFromPreset } from './spatialV3';
import { parseViewpoints } from './viewpoints';

/** Snapshot de métadonnées et références stables, jamais de copie des fichiers médias. */
export interface SpatialArchive {
  schemaVersion: 1;
  id: string;
  title: string;
  createdAt: string;
  presentation: Presentation;
  variant: Variant;
  room: Room;
  artworks: Artwork[];
  assets: Asset[];
}
export function createSpatialArchive(input: {
  id: string; title: string; createdAt: string;
  presentation: Presentation; variant: Variant; room: Room; artworks: Artwork[]; assets: Asset[];
}): SpatialArchive {
  const { presentation, variant, room } = input;
  if (presentation.mode !== 'room' || variant.presentationId !== presentation.id || (variant.roomId ?? presentation.roomId) !== room.id) throw new Error('Configuration spatiale incohérente.');
  const artworks: Artwork[] = [];
  const assets: Asset[] = [];
  const placements = variant.placements.map(p => {
    const artwork = input.artworks.find(a => a.id === p.artworkId);
    if (!artwork) throw new Error('Œuvre manquante.');
    const asset = assetForPlacement(p, input.assets);
    if (!asset || (p.assetId && asset.id !== p.assetId)) throw new Error('Représentation manquante.');
    if (!artworks.some(a => a.id === artwork.id)) artworks.push(artwork);
    if (!assets.some(a => a.id === asset.id)) assets.push(asset);
    return {...p, assetId: asset.id};
  });
  return structuredClone({
    schemaVersion: 1 as const, id: input.id, title: input.title.trim() || variant.name, createdAt: input.createdAt,
    presentation, room, artworks, assets,
    variant: {...variant, roomId: room.id, placements, lighting: variant.lighting ?? lightingFromPreset(room.light), viewpoints: parseViewpoints(variant.viewpoints).filter(v => v.roomId === room.id)}
  });
}
