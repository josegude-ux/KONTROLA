// VISURA PREPARA · Nombres de artículo escritos por el administrador (pedido por Jose el 30/12/2026).
// Se guardan en el servidor y se ven en todos los aparatos al revisar una carga.
// La descripción del ERP no se toca: es la que queda en la carga, los registros y los correos.
const CLAVE="visura_nombres_articulo_v1_";
const MARCA="**?**"; // Marca que el ERP imprime dentro de algunos nombres: nunca se oculta.
const PAGINA=1000;
const codigo=sku=>String(sku||"").trim().toUpperCase();
export function mensajeError(error){
 const texto=String(error?.message||"");
 const repetido=texto.match(/NOMBRE_REPETIDO (\S+)/);
 if(repetido)return "Ese nombre ya lo tiene el artículo "+repetido[1]+". Pon algo que los distinga.";
 if(/visura_articulo_nombres_unico/.test(texto))return "Ese nombre ya lo tiene otro artículo.";
 if(/NOMBRE_INVALIDO/.test(texto))return "El nombre debe tener entre 2 y 80 letras.";
 if(String(error?.code||"")==="42501")return "Tu usuario no puede cambiar nombres.";
 return "No se ha guardado (¿sin conexión?). Vuelve a intentarlo.";
}
export function crearNombres({client,storage=null,almacen="COR_01_COR",editable=false}={}){
 const clave=CLAVE+almacen;
 let mapa=new Map(),cambios=0;
 // Copia local solo para que se vean sin cobertura; manda siempre el servidor.
 try{mapa=new Map(Object.entries(JSON.parse(storage?.getItem(clave)||"{}")));}catch{}
 const recordar=()=>{try{storage?.setItem(clave,JSON.stringify(Object.fromEntries(mapa)));}catch{}};
 const propio=product=>mapa.get(codigo(product?.sku))||"";
 return {
  editable,propio,
  de(product){
   const original=String(product?.description??""),nombre=propio(product);
   return nombre?nombre+(original.includes(MARCA)&&!nombre.includes(MARCA)?" "+MARCA:""):original;
  },
  // Devuelve true si algún nombre ha cambiado respecto a lo que había en este aparato.
  async descargar(){
   const antes=cambios,nuevo=new Map();
   for(let desde=0;;desde+=PAGINA){
    const {data,error}=await client.from("visura_articulo_nombres").select("sku,nombre").eq("almacen",almacen).order("sku").range(desde,desde+PAGINA-1);
    if(error)throw error;
    for(const f of data||[])nuevo.set(codigo(f.sku),String(f.nombre));
    if((data||[]).length<PAGINA)break;
   }
   // Si se ha guardado un nombre mientras tanto, esta lectura ya es vieja.
   if(antes!==cambios)return false;
   const distinto=nuevo.size!==mapa.size||[...nuevo].some(([k,v])=>mapa.get(k)!==v);
   if(distinto){mapa=nuevo;recordar();}
   return distinto;
  },
  async guardar(product,nombre){
   const {data,error}=await client.rpc("visura_nombre_articulo_guardar",{p_almacen:almacen,p_sku:codigo(product?.sku),p_nombre:String(nombre??"")});
   if(error)throw error;
   cambios++;
   if(data)mapa.set(codigo(product.sku),String(data));else mapa.delete(codigo(product.sku));
   recordar();
   return data||"";
  }
 };
}
