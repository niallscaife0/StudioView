import type { Asset } from '../domain/types';
/** Capacité minimale du moteur de rendu, sans accès à la bibliothèque ni aux mutations. */
export interface MediaReader { getAssetBlob(asset:Asset,which:'original'|'thumbnail'):Promise<Blob> }
