import {useMemo} from 'react';
import {qrSvg} from '../../domain/qr';
export function PrivateQr({link}:{link:string}){
 const url=useMemo(()=> 'data:image/svg+xml;charset=utf-8,'+encodeURIComponent(qrSvg(link)),[link]);
 return <section className="block"><h3>QR code de la visite</h3><p className="muted small">Le QR code donne les mêmes droits que le lien privé. Ne le diffuse qu’aux personnes choisies.</p><img src={url} alt="QR code du lien privé" width={240} height={240}/><p><a className="button" href={url} download="studioview-visite.svg">Enregistrer le QR code (SVG)</a></p></section>;
}
