// Custodia de PDF en IndexedDB compatible Chromium/WebKit, sin migración del legado.
export const ORIGINAL_PDF_FORMAT='VISURA_R7_PDF_BYTES_V1';
export async function serializeOriginalPDF(file){
 if(!(file instanceof Blob))throw new Error('El original debe ser un PDF legible');
 return {format:ORIGINAL_PDF_FORMAT,name:String(file.name||'original.pdf'),
  type:String(file.type||'application/pdf'),lastModified:Number(file.lastModified)||0,
  bytes:new Uint8Array(await file.arrayBuffer())};
}
export function deserializeOriginalPDF(stored){
 if(stored==null)return null;
 if(stored instanceof Blob)return stored;
 if(stored?.format!==ORIGINAL_PDF_FORMAT ||
    !(stored.bytes instanceof Uint8Array || stored.bytes instanceof ArrayBuffer))
  throw new Error('Formato PDF original no reconocido: se conserva intacto');
 return new File([stored.bytes],String(stored.name||'original.pdf'),{
  type:String(stored.type||'application/pdf'),lastModified:Number(stored.lastModified)||0});
}
