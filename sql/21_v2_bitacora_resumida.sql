-- =====================================================================
-- Panel NOC · v2.10 · Bitácora resumida
-- Requiere 04 a 20. Idempotente: se puede ejecutar más de una vez. Sin cron.
--
-- La bitácora anotaba cada asignación, traspaso por caso y edición del técnico (estado, etiqueta, área, empresa,
-- descripción): un día normal la llenaba de filas que ya cuenta el propio caso (caso_responsables guarda quién lo
-- asignó, a quién y cuándo; el caso guarda su última actualización). Desde aquí `registrar_bitacora` omite esas
-- acciones y la bitácora queda con los movimientos clave: cancelaciones, códigos corregidos, traspasos enviados,
-- entregas por supervisión, cambios de planificación (no la planificación inicial), técnicos y usuarios.
-- Lo ya registrado no se borra (la bitácora no se edita); la app tampoco lo muestra y lee un solo día operativo.
-- La lista se repite a propósito en src/domain/audit.ts (ACCIONES_FUERA_DE_BITACORA), con prueba que las compara.
-- Ejecutar completo en: Supabase > SQL Editor
-- =====================================================================

begin;

create or replace function public.acciones_fuera_de_bitacora()
returns text[]
language sql
immutable
set search_path = public
as $$
  select array[
    'caso_creado', 'caso_reasignado', 'caso_traspasado', 'asignado_por_ronda',
    'estado_cambiado', 'etiqueta_cambiada', 'ultima_actualizacion', 'descripcion_cambiada',
    'area_cambiada', 'empresa_cambiada', 'jornada_planificada',
    'incidente_asignado', 'incidente_reasignado', 'almuerzo_actualizado'
  ]::text[];
$$;

comment on function public.acciones_fuera_de_bitacora() is
  'Acciones que no se anotan en la bitácora: ya las cuenta el caso (= ACCIONES_FUERA_DE_BITACORA en domain/audit.ts).';

create or replace function public.registrar_bitacora(
  p_accion text, p_codigo text, p_tecnico text, p_detalle text
) returns void
language plpgsql
security definer
set search_path = public
as $$
begin
  if current_setting('app.origen', true) = 'migracion' or p_accion = any (public.acciones_fuera_de_bitacora()) then
    return;
  end if;
  insert into public.bitacora (usuario_id, usuario_email, accion, codigo, tecnico, detalle)
  values (auth.uid(), coalesce(auth.jwt() ->> 'email', 'sistema'), p_accion, p_codigo, p_tecnico, p_detalle);
end;
$$;

revoke all on function public.registrar_bitacora(text, text, text, text) from public, anon, authenticated;

commit;
