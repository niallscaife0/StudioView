import type { SupabaseClient } from '@supabase/supabase-js';
import {newShareToken,hashShareToken} from '../../domain/shareToken';
export interface Publication { id:string;archive_id:string;created_at:string;expires_at:string|null;revoked_at:string|null }
const columns='id,archive_id,created_at,expires_at,revoked_at';
export async function listPublications(sb:SupabaseClient):Promise<Publication[]>{
 const {data,error}=await sb.from('spatial_publications').select(columns).order('created_at',{ascending:false});if(error)throw error;return data as Publication[];
}
export async function createPublication(sb:SupabaseClient,archiveId:string,expiresAt:string|null){
 const token=newShareToken();const token_hash=await hashShareToken(token);
 const {data,error}=await sb.from('spatial_publications').insert({archive_id:archiveId,token_hash,expires_at:expiresAt}).select(columns).single();
 if(error)throw error;
 return {publication:data as Publication,token};
}
export async function revokePublication(sb:SupabaseClient,id:string){
 const {error}=await sb.from('spatial_publications').update({revoked_at:new Date().toISOString()}).eq('id',id).is('revoked_at',null).select('id').single();if(error)throw error;
}
