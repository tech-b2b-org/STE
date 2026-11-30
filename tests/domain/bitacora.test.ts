import { describe, expect, it } from 'vitest';
import { describirAccion, esAccionRelevante, rangoDelDiaOperativo, resumenPorAccion } from '../../src/domain/audit';
import { casoCoincideConTexto } from '../../src/domain/search';

describe('bitácora resumida', () => {
  it('deja fuera lo que ya cuenta el caso y conserva los movimientos clave', () => {
    for (const accion of ['caso_creado', 'caso_reasignado', 'estado_cambiado', 'descripcion_cambiada', 'jornada_planificada']) {
      expect(esAccionRelevante(accion)).toBe(false);
    }
    for (const accion of ['caso_cancelado', 'codigo_corregido', 'traspaso_enviado', 'entregado_por_supervision', 'jornada_modificada', 'usuario_creado']) {
      expect(esAccionRelevante(accion)).toBe(true);
    }
    expect(esAccionRelevante('accion_nueva')).toBe(true); // lo desconocido se muestra
  });

  it('el día operativo va de 06:00 a 06:00 de Honduras, también al cambiar de mes y de año', () => {
    const { desde, hasta } = rangoDelDiaOperativo('2026-11-09');
    expect(desde).toBe('2026-11-09T06:00:00-06:00');
    expect(hasta).toBe('2026-11-10T06:00:00-06:00');
    expect(new Date(desde).toISOString()).toBe('2026-11-09T12:00:00.000Z');
    expect(rangoDelDiaOperativo('2026-11-30').hasta).toBe('2026-12-01T06:00:00-06:00');
    expect(rangoDelDiaOperativo('2026-12-31').hasta).toBe('2027-01-01T06:00:00-06:00');
  });

  it('acciones en español y resumen por acción, de más a menos', () => {
    expect(describirAccion('caso_cancelado')).toBe('Caso cancelado');
    expect(describirAccion('otra')).toBe('otra');
    expect(resumenPorAccion([{ accion: 'caso_cancelado' }, { accion: 'traspaso_enviado' }, { accion: 'traspaso_enviado' }])).toEqual([
      { accion: 'traspaso_enviado', cantidad: 2 },
      { accion: 'caso_cancelado', cantidad: 1 }
    ]);
  });
});

describe('buscar un caso del traspaso', () => {
  const caso = { codigo: 'INC0012345', cliente: 'Banco Atlántida', area: 'CORE IP', etiqueta: 'Esperando cliente' };

  it('por número o empresa, sin mayúsculas ni acentos', () => {
    expect(casoCoincideConTexto(caso, '12345')).toBe(true);
    expect(casoCoincideConTexto(caso, 'inc001')).toBe(true);
    expect(casoCoincideConTexto(caso, 'atlantida')).toBe(true);
    expect(casoCoincideConTexto(caso, 'BANCO')).toBe(true);
    expect(casoCoincideConTexto(caso, 'sctask')).toBe(false);
  });

  it('varias palabras deben aparecer todas; sin texto, todos coinciden', () => {
    expect(casoCoincideConTexto(caso, 'banco inc')).toBe(true);
    expect(casoCoincideConTexto(caso, 'banco sctask')).toBe(false);
    expect(casoCoincideConTexto(caso, '   ')).toBe(true);
    expect(casoCoincideConTexto({ codigo: 'SCTASK9', cliente: null }, 'acme')).toBe(false);
  });
});
