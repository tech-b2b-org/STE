// @vitest-environment node
import type { PGlite } from '@electric-sql/pglite';
import { beforeAll, describe, expect, it } from 'vitest';
import { ACCIONES_FUERA_DE_BITACORA } from '../../src/domain/audit';
import { actuarComo, crearBaseSupabase, MIGRACIONES } from '../helpers/baseSql';

const U_DISPATCH = 'd0000000-0000-0000-0000-000000000001';
const ANA = '11111111-1111-1111-1111-111111111111';
const LUIS = '22222222-2222-2222-2222-222222222222';

describe('bitácora resumida (migración 21)', () => {
  let db: PGlite;
  let como: ReturnType<typeof actuarComo>;

  const acciones = async () =>
    (await db.query<{ accion: string }>('select accion from bitacora order by created_at, id')).rows.map((r) => r.accion);

  beforeAll(async () => {
    db = await crearBaseSupabase();
    for (const m of ['esquema', 'v3', 'v4', 'corte', 'seguimiento', 'traspasos', 'coordinador', 'ronda', 'planificacion',
                     'tableroDelDia', 'seguimientoDescripcion', 'filtros', 'turnoC', 'traspasoPropio', 'proteccion',
                     'entregaSupervision', 'planificacionConAviso', 'rendimiento', 'usuarios'] as const) {
      await db.exec(MIGRACIONES[m]());
    }
    await db.exec(MIGRACIONES.bitacoraResumida());
    await db.exec(MIGRACIONES.bitacoraResumida()); // se puede ejecutar dos veces
    como = actuarComo(db);
    await db.exec(`
      insert into tecnicos (id, nombre) values ('${ANA}','Ana Pérez'), ('${LUIS}','Luis Mora');
      insert into auth.users (id) values ('${U_DISPATCH}');
      insert into perfiles (id, nombre, rol) values ('${U_DISPATCH}','Dispatch','dispatch');
      delete from bitacora;
    `);
  });

  it('la lista de acciones omitidas coincide con el dominio', async () => {
    const { a } = (await db.query<{ a: string[] }>('select acciones_fuera_de_bitacora() a')).rows[0]!;
    expect(a).toEqual([...ACCIONES_FUERA_DE_BITACORA]);
  });

  it('no anota lo que ya cuenta el caso, sí los movimientos clave', async () => {
    // Planificación inicial (omitida) y un cambio de turno (clave).
    await db.exec(`insert into jornadas (fecha_operativa, tecnico_id, turno) select fecha_operativa(), id, 'turnoA' from tecnicos`);
    await db.exec(`update jornadas set turno = 'turnoB' where tecnico_id = '${LUIS}'`);

    await como(U_DISPATCH, 'dispatch@noc.test');
    await db.exec(`insert into casos (codigo, cliente, tecnico_actual_id) values ('INC-1', 'ACME', '${ANA}')`); // caso_creado
    await db.exec(`update casos set tecnico_actual_id = '${LUIS}' where codigo = 'INC-1'`); // caso_reasignado
    await db.exec(`update casos set codigo = 'INC-10' where codigo = 'INC-1'`); // codigo_corregido
    const { id } = (await db.query<{ id: string }>(`select id from casos where codigo = 'INC-10'`)).rows[0]!;
    await db.query('select cancelar_caso($1, $2)', [id, 'Asignado por error']); // caso_cancelado
    await como(null);

    expect(await acciones()).toEqual(['jornada_modificada', 'codigo_corregido', 'caso_cancelado']);
  });

  it('el registro directo también respeta la lista', async () => {
    await db.exec(`delete from bitacora`);
    await db.exec(`select registrar_bitacora('estado_cambiado', 'INC-2', 'Ana', 'En curso → Pausado')`);
    await db.exec(`select registrar_bitacora('traspaso_enviado', null, 'Ana', '3 casos')`);
    expect(await acciones()).toEqual(['traspaso_enviado']);
  });
});
