import { useState } from 'react';
import { useApp } from '../app/AppContext';
import { config } from '../config';
import { GLB_MIME } from '../features/assets/glbValidation';
import { loadGlb, disposeModel } from '../features/assets/glbLoader';
import { titleFromFilename } from '../features/assets/validation';

async function placeholder(): Promise<Blob> {
  const c = document.createElement('canvas');
  c.width = c.height = 128;
  const ctx = c.getContext('2d');
  if (!ctx) throw new Error('Miniature indisponible.');
  ctx.fillStyle = '#e9e7e1'; ctx.fillRect(0, 0, 128, 128);
  ctx.fillStyle = '#5c6569'; ctx.font = 'bold 24px sans-serif'; ctx.textAlign = 'center';
  ctx.fillText('GLB', 64, 72);
  return new Promise((resolve, reject) => c.toBlob((b) => b ? resolve(b) : reject(new Error('Miniature indisponible.')), 'image/png'));
}

export function ModelImporter({ artworkId, onImported }: { artworkId: string | null; onImported: () => void }) {
  const { repo } = useApp();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  async function run(file: File) {
    setBusy(true); setError('');
    try {
      if (!file.name.toLowerCase().endsWith('.glb')) throw new Error('Format .glb requis.');
      if (file.size > Math.min(config.maxUploadBytes, 50 * 1024 * 1024)) throw new Error('Modèle trop volumineux.');
      const buffer = await file.arrayBuffer();
      const model = await loadGlb(buffer);
      disposeModel(model);
      const thumb = await placeholder();
      await repo.createAsset({ artworkId, kind: 'model3d', title: titleFromFilename(file.name), mimeType: GLB_MIME,
        width: 128, height: 128, transparency: null, original: new Blob([buffer], { type: GLB_MIME }), thumbnail: thumb });
      void import('../features/assets/displayModel').then(m=>m.prepareDisplay(buffer)).catch(()=>undefined);
      onImported();
    } catch (e) { setError((e as Error).message); }
    finally { setBusy(false); }
  }
  return <div className="model-importer">
    <label>Importer un modèle GLB <input type="file" accept=".glb,model/gltf-binary" disabled={busy} onChange={(e) => {
      const file = e.target.files?.[0]; e.target.value = ''; if (file) void run(file);
    }} /></label>
    <p className="muted small">GLB 2.0 autonome, standard ou compressé Meshopt. Original conservé. Miniature provisoire.</p>
    {busy && <p role="status">Validation du modèle…</p>}
    {error && <p role="alert" className="error-box">{error}</p>}
  </div>;
}
