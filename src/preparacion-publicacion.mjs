// Contrato de publicación desde Preparación (decisión 000 CP000-050).
// Convierte la lectura de la pantalla Preparación en la carga que espera kontrola_publicar_preparacion.
// Solo COR_01_COR. Los bloques de otros almacenes no se publican: se declaran con aviso visible.

const decimales=(value,digitos=3)=>Number(value??0).toFixed(digitos);

export function fechaIsoDesde(fecha){
  const coincidencia=/^(\d{2})\/(\d{2})\/(\d{4})$/.exec(String(fecha||""));
  return coincidencia?`${coincidencia[3]}-${coincidencia[2]}-${coincidencia[1]}`:null;
}

export function payloadPublicacionPreparacion(parsed){
  if(parsed?.warehouse!=="COR_01_COR")throw new Error("Desde Preparación solo se publica COR_01_COR");
  const payload={
    codigo:parsed.id,
    almacen:"COR_01_COR",
    fecha:fechaIsoDesde(parsed.date),
    matricula:parsed.plate||null,
    ruta:parsed.route||null,
    repartidor:parsed.driver||null,
    peso_kg:parsed.weight??null,
    referencias:parsed.refs??null,
    declared_total:parsed.declaredTotal==null?null:decimales(parsed.declaredTotal),
    actual_total:decimales(parsed.actualTotal),
    parser_metadata:{
      verified:parsed.verified===true,
      warnings:Array.isArray(parsed.warnings)?parsed.warnings:[],
      mixed_warehouse:parsed.mixedWarehouse===true,
      available_warehouses:Array.isArray(parsed.availableWarehouses)?parsed.availableWarehouses:[]
    },
    productos:(parsed.products||[]).map(producto=>({
      sku:String(producto.sku||""),
      description:String(producto.description||""),
      location:String(producto.location||""),
      qty:decimales(producto.qty),
      unit:String(producto.unit||""),
      sourceContext:"",
      pdfOriginal:null
    }))
  };
  if(parsed.mixedWarehouse===true){
    payload.bloque_omitido=parsed.omittedWarehouse||null;
    payload.lineas_omitidas=String(parsed.omittedLines??"");
    payload.aviso=`Bloque ${parsed.omittedWarehouse||"no identificado"} omitido: ${parsed.omittedLines??0} líneas no publicadas en VISURA`;
  }
  return payload;
}

export function hallazgosPublicacionPreparacion(parsed){
  const hallazgos=(Array.isArray(parsed?.warnings)?parsed.warnings:[]).map(mensaje=>({severity:"aviso",mensaje}));
  if(parsed?.mixedWarehouse===true){
    hallazgos.push({severity:"info",mensaje:`Documento mixto: solo se publica COR_01_COR. Bloque ${parsed.omittedWarehouse||"no identificado"} omitido (${parsed.omittedLines??0} líneas).`});
  }
  return hallazgos;
}

const huellaSha256=async bytes=>Array.from(new Uint8Array(await crypto.subtle.digest("SHA-256",bytes)),b=>b.toString(16).padStart(2,"0")).join("");

// Reserva, sube el PDF original y publica la carga (mismo flujo para la app y el panel PRUEBA_3).
// La base de datos decide si el usuario puede publicar; aquí no se amplía ningún permiso.
export async function publicarPdfEnServidor({client,bucket,name,bytes,parsed}){
  if(!client)throw new Error("Sesión no disponible");
  const payload=payloadPublicacionPreparacion(parsed);
  const hash=await huellaSha256(bytes);
  const {data,error}=await client.rpc("kontrola_reservar_importacion_preparacion",{p_codigo:payload.codigo,p_hash:hash,p_archivo:name,p_tamano:bytes.byteLength});
  if(error)throw error;
  const reserva=Array.isArray(data)?data[0]:data;
  if(!reserva?.out_id||!reserva.out_documento_ruta)throw new Error("Reserva documental incompleta.");
  if(reserva.out_estado!=="publicada"){
    const {error:subidaError}=await client.storage.from(bucket).upload(reserva.out_documento_ruta,new Blob([bytes],{type:"application/pdf"}),{contentType:"application/pdf",upsert:false});
    if(subidaError&&!/already exists|duplicate/i.test(String(subidaError.message||subidaError))&&Number(subidaError.statusCode||subidaError.status)!==409)throw subidaError;
  }
  const {data:publicada,error:publicarError}=await client.rpc("kontrola_publicar_preparacion",{p_importacion:reserva.out_id,p_carga:payload,p_hallazgos:hallazgosPublicacionPreparacion(parsed)});
  if(publicarError)throw publicarError;
  const fila=Array.isArray(publicada)?publicada[0]:publicada;
  return {codigo:fila?.out_codigo||payload.codigo,revision:fila?.out_revision??null};
}
