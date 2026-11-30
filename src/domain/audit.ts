/**
 * Bitácora del dispatch y coordinación: solo los movimientos que no quedan en otro lado. Lo que ya guarda el propio
 * caso (quién lo asignó, a quién y cuándo, en `caso_responsables`; su estado, etiqueta, área, empresa y descripción
 * con la última actualización) no se registra: llenaba el día sin aportar (§18). La lista se repite a propósito en
 * `public.acciones_fuera_de_bitacora()` (sql/21), con prueba que verifica que coincidan.
 */
export const ACCIONES_FUERA_DE_BITACORA = [
  'caso_creado',
  'caso_reasignado',
  'caso_traspasado',
  'asignado_por_ronda',
  'estado_cambiado',
  'etiqueta_cambiada',
  'ultima_actualizacion',
  'descripcion_cambiada',
  'area_cambiada',
  'empresa_cambiada',
  'jornada_planificada',
  // Del modelo anterior (solo quedan en registros viejos)
  'incidente_asignado',
  'incidente_reasignado',
  'almuerzo_actualizado'
] as const;

const FUERA = new Set<string>(ACCIONES_FUERA_DE_BITACORA);

/** ¿Se muestra (y se registra) esta acción en la bitácora? */
export function esAccionRelevante(accion: string): boolean {
  return !FUERA.has(accion);
}

/** Desfase fijo de Honduras (sin horario de verano), igual que `America/Tegucigalpa`. */
const DESFASE_HONDURAS = '-06:00';

/**
 * Límites del día operativo "YYYY-MM-DD" (06:00 → 06:00 de Honduras) como instantes ISO, para pedir a la base solo
 * lo de ese día: `desde` incluido, `hasta` excluido.
 */
export function rangoDelDiaOperativo(fecha: string): { desde: string; hasta: string } {
  const [anio, mes, dia] = fecha.split('-').map(Number);
  const siguiente = new Date(Date.UTC(anio!, mes! - 1, dia! + 1)).toISOString().slice(0, 10);
  return { desde: `${fecha}T06:00:00${DESFASE_HONDURAS}`, hasta: `${siguiente}T06:00:00${DESFASE_HONDURAS}` };
}

export const ETIQUETA_ACCION: Record<string, string> = {
  incidente_asignado: 'Incidente asignado',
  incidente_reasignado: 'Incidente reasignado',
  incidente_eliminado: 'Incidente eliminado',
  tecnico_agregado: 'Técnico agregado',
  tecnico_renombrado: 'Técnico renombrado',
  tecnico_activado: 'Técnico activado',
  tecnico_desactivado: 'Técnico desactivado',
  tecnico_eliminado: 'Técnico eliminado',
  almuerzo_actualizado: 'Almuerzo actualizado',
  jornada_planificada: 'Jornada planificada',
  jornada_modificada: 'Jornada modificada',
  jornada_eliminada: 'Jornada eliminada',
  caso_creado: 'Caso creado',
  caso_reasignado: 'Caso reasignado',
  caso_traspasado: 'Caso traspasado',
  caso_sin_asignar: 'Caso sin asignar',
  caso_cancelado: 'Caso cancelado',
  codigo_corregido: 'Código corregido',
  entregado_por_supervision: 'Entregado por supervisión',
  estado_cambiado: 'Estado cambiado',
  etiqueta_cambiada: 'Etiqueta cambiada',
  ultima_actualizacion: 'Última actualización',
  traspaso_enviado: 'Traspaso enviado',
  asignado_por_ronda: 'Asignado por ronda',
  solicitud_planificacion: 'Permiso de planificación pedido',
  solicitud_planificacion_aprobada: 'Permiso de planificación aprobado',
  solicitud_planificacion_rechazada: 'Permiso de planificación rechazado',
  aviso_planificacion: 'Cambio de planificación avisado',
  usuario_creado: 'Usuario creado',
  usuario_actualizado: 'Usuario modificado',
  usuario_inhabilitado: 'Usuario inhabilitado',
  usuario_habilitado: 'Usuario habilitado',
  contrasena_temporal: 'Contraseña temporal'
};

export function describirAccion(accion: string): string {
  return ETIQUETA_ACCION[accion] ?? accion;
}

/** Cuántos movimientos hay de cada acción (para el resumen del día), de más a menos. */
export function resumenPorAccion(entradas: readonly { accion: string }[]): { accion: string; cantidad: number }[] {
  const conteo = new Map<string, number>();
  for (const e of entradas) conteo.set(e.accion, (conteo.get(e.accion) ?? 0) + 1);
  return [...conteo]
    .map(([accion, cantidad]) => ({ accion, cantidad }))
    .sort((a, b) => b.cantidad - a.cantidad || describirAccion(a.accion).localeCompare(describirAccion(b.accion), 'es'));
}
