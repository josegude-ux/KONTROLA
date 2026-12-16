// Primer acceso sin contraseña (decisión de Jose, 16/12/2026).
// Las cuentas nuevas se crean con esta clave provisional y la marca
// debe_cambiar_clave. Si el trabajador deja la contraseña en blanco, la app
// entra con la provisional y le obliga a elegir una propia antes de seguir.
// Cuando la cambia, la provisional deja de servir para su cuenta.
export const CLAVE_PRIMER_ACCESO="Visura-Primer-Acceso-2026";
export const LONGITUD_MINIMA_CLAVE=6;

export function claveParaEntrar(escrita){
  return escrita ? escrita : CLAVE_PRIMER_ACCESO;
}
export function necesitaClaveNueva(authUser){
  return authUser?.user_metadata?.debe_cambiar_clave===true;
}
export function validarClaveNueva(clave,repetida){
  if(!clave||clave.length<LONGITUD_MINIMA_CLAVE)return "La contraseña debe tener al menos "+LONGITUD_MINIMA_CLAVE+" caracteres.";
  if(clave!==repetida)return "Las dos contraseñas no coinciden.";
  if(clave===CLAVE_PRIMER_ACCESO)return "Elige una contraseña distinta.";
  return "";
}
