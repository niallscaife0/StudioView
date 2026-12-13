/** GLB 2.0 autonome, sans dépendance réseau, extensions requises non prises en charge ni animations.
 * Meshopt pris en charge ; Draco et KTX2 restent exclus. Limite de taille avant lecture.
 */
export const GLB_MIME = 'model/gltf-binary' as const;
export function validateGlb(buffer: ArrayBuffer, derived=false): void {
  if (buffer.byteLength < 20) throw new Error('En-tête GLB incomplet.');
  const d = new DataView(buffer);
  if (d.getUint32(0, true) !== 0x46546c67 || d.getUint32(4, true) !== 2 || d.getUint32(8, true) !== buffer.byteLength) throw new Error('GLB 2.0 invalide.');
  const len = d.getUint32(12, true);
  if (!len || len % 4 || len > buffer.byteLength - 20 || d.getUint32(16, true) !== 0x4e4f534a) throw new Error('Bloc JSON GLB invalide.');
  const json = JSON.parse(new TextDecoder().decode(new Uint8Array(buffer, 20, len))) as Record<string, unknown>;
  if (!json || typeof json !== 'object' || (json.asset as {version?: string} | undefined)?.version !== '2.0') throw new Error('Document glTF 2.0 requis.');
  if (!Array.isArray(json.meshes) || !json.meshes.length) throw new Error('Le modèle ne contient aucun maillage.');
  if (Array.isArray(json.extensionsRequired) && json.extensionsRequired.some(extension => extension !== 'EXT_meshopt_compression' && !(derived && extension === 'KHR_texture_basisu'))) throw new Error('Extensions GLB requises non prises en charge.');
  // Refuser toute URI, même data:, dans le document : les buffers/images doivent être intégrés.
  function check(value: unknown): void {
    if (!value || typeof value !== 'object') return;
    if (Array.isArray(value)) { value.forEach(check); return; }
    for (const [k,v] of Object.entries(value)) {
      if (k === 'uri') throw new Error('GLB autonome requis : URI externe ou intégrée interdite.');
      check(v);
    }
  }
  check(json);
  let offset = 20 + len;
  while (offset < buffer.byteLength) {
    if (offset + 8 > buffer.byteLength) throw new Error('Bloc GLB tronqué.');
    const length = d.getUint32(offset, true);
    if (length % 4 || offset + 8 + length > buffer.byteLength) throw new Error('Longueur de bloc GLB invalide.');
    offset += 8 + length;
  }
}
