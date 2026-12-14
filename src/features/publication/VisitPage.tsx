import {useLocation} from 'react-router-dom';
import {useEffect,useMemo,useState} from 'react';
import {config} from '../../config';
import {isShareToken} from '../../domain/shareToken';
import type {VisitorScene} from '../../domain/publication';
import type {MediaReader} from '../../data/mediaReader';
import {VisitorViewer} from './VisitorViewer';
export function VisitPage(){
 const {hash}=useLocation();
 return <Visit key={hash} token={hash.slice(1)}/>;
}
function Visit({token}:{token:string}){
 const [scene,setScene]=useState<VisitorScene|null>(null);
 const [error,setError]=useState('');
 const client=useMemo(()=>{
  const endpoint=config.supabaseUrl.replace(/\/$/,'')+'/functions/v1/visit';
  async function request(extra:Record<string,string>={},signal?:AbortSignal){const res=await fetch(endpoint,{method:'POST',headers:{'Content-Type':'application/json',apikey:config.supabaseAnonKey},body:JSON.stringify({token,...extra}),cache:'no-store',referrerPolicy:'no-referrer',signal});if(!res.ok)throw new Error(res.status===404?'Lien indisponible ou révoqué.':'Service de visite indisponible.');return res;}
  const media:MediaReader={getAssetBlob:async(asset,which)=>(await request({assetId:asset.id,which})).blob()};
  return {request,media};
 },[token]);
 useEffect(()=>{if(!config.sharingEnabled||!config.supabaseUrl||!isShareToken(token)){setError('Lien indisponible.');return;}const ac=new AbortController();void client.request({},ac.signal).then(r=>r.json()).then(s=>{if(!ac.signal.aborted)setScene(s as VisitorScene);}).catch(e=>{if(!ac.signal.aborted)setError(e.message);});return()=>ac.abort();},[client,token]);
 if(error)return <main className="page"><h1>Visite privée</h1><p role="alert">{error}</p></main>;
 if(!scene)return <main className="page"><p role="status">Chargement de la proposition…</p></main>;
 return <main><VisitorViewer scene={scene} mediaReader={client.media}/></main>;
}
