import test from 'node:test';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {readFileSync} from 'node:fs';
import {serializeOriginalPDF,deserializeOriginalPDF,ORIGINAL_PDF_FORMAT} from '../src/r7-original-codec.mjs';
const hash=data=>createHash('sha256').update(data).digest('hex');
test('PDF original: bytes, hash y nombre idénticos tras ida-vuelta typed array',async()=>{
 const bytes=Uint8Array.from({length:196608},(_,i)=>i%251);
 bytes.set([37,80,68,70,45],0);
 const file=new File([bytes],'original de prueba.pdf',{type:'application/pdf',lastModified:1700000000000});
 const packed=await serializeOriginalPDF(file);
 assert.equal(packed.format,ORIGINAL_PDF_FORMAT);
 assert.ok(packed.bytes instanceof Uint8Array);
 assert.equal(hash(packed.bytes),hash(bytes));
 const after=deserializeOriginalPDF(packed);
 assert.equal(after.name,file.name);assert.equal(after.size,file.size);
 assert.equal(after.lastModified,file.lastModified);
 assert.equal(hash(Buffer.from(await after.arrayBuffer())),hash(bytes));
});
test('PDF históricos como Blob/File permanecen legibles sin migración',()=>{
 const legacy=new File(['%PDF-1.4\n%%EOF'],'historico.pdf',{type:'application/pdf'});
 assert.strictEqual(deserializeOriginalPDF(legacy),legacy);
 const legacyBlob=new Blob(['%PDF-1.4\n%%EOF'],{type:'application/pdf'});
 assert.strictEqual(deserializeOriginalPDF(legacyBlob),legacyBlob);
});
test('Sin original devuelve null; formato desconocido falla cerrado',()=>{
 assert.equal(deserializeOriginalPDF(null),null);
 assert.throws(()=>deserializeOriginalPDF({format:'otro',bytes:new Uint8Array([37])}),/Formato PDF/);
 assert.throws(()=>deserializeOriginalPDF({format:ORIGINAL_PDF_FORMAT,bytes:[1,2,3]}),/Formato PDF/);
});
test('La serialización no modifica el objeto ni los bytes aportados',async()=>{
 const original=Uint8Array.from([37,80,68,70,45,49,46,52,10]);
 const blob=new Blob([original],{type:'application/pdf'});
 const stored=await serializeOriginalPDF(blob);
 stored.bytes[0]=0;
 assert.equal(original[0],37);assert.equal(new Uint8Array(await blob.arrayBuffer())[0],37);
});
test('Panel R7 usa códec en guardar, leer, exportar e importar originales',()=>{
 const html=readFileSync(new URL('../lab/visura-prepara-impresion-r7.html',import.meta.url),'utf8');
 assert.match(html,/import \{serializeOriginalPDF,deserializeOriginalPDF\} from '\.\.\/src\/r7-original-codec\.mjs'/);
 assert.match(html,/async function guardarOriginal[\s\S]*?objectStore\(STORE\)\.put\(packed,id\)/);
 assert.match(html,/async function importarOriginales[\s\S]*?store\.add\(packed,key\)/);
 assert.match(html,/async function leerOriginal[\s\S]*?deserializeOriginalPDF\(req\.result\)/);
});
