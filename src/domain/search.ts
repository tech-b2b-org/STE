import type { Incidente, TecnicoConIncidentes } from '../types/noc';

export function normalizarBusqueda(texto: string): string {
  return texto.trim().toLowerCase();
}

export function incidenteCoincide(incidente: Incidente, termino: string): boolean {
  if (!termino) return false;
  return (
    incidente.codigo.toLowerCase().includes(termino) ||
    (incidente.cliente?.toLowerCase().includes(termino) ?? false) ||
    (incidente.nota?.toLowerCase().includes(termino) ?? false)
  );
}

/** Un técnico coincide si lo hace su nombre o alguno de sus incidentes. Sin término, todos coinciden. */
export function tecnicoCoincide(tecnico: TecnicoConIncidentes, termino: string): boolean {
  if (!termino) return true;
  return (
    tecnico.nombre.toLowerCase().includes(termino) ||
    tecnico.incidentes.some((incidente) => incidenteCoincide(incidente, termino))
  );
}

const plano = (texto: string) => texto.normalize('NFD').replace(/[̀-ͯ]/g, '').trim().toLowerCase();

/** Texto sin mayúsculas, acentos ni espacios de sobra, para comparar o buscar ("Ríos" → "rios"). */
export const sinAcentos = plano;

/** Igualdad sin mayúsculas ni acentos ("critico" = "Crítico"). */
export function mismoTexto(a: string, b: string): boolean {
  return plano(a) === plano(b);
}

/**
 * Opciones de un combobox que coinciden con lo escrito (sin mayúsculas ni acentos): primero las que empiezan
 * igual, luego las que lo contienen, en su orden original. Sin texto, todas.
 */
export function filtrarOpciones(opciones: readonly string[], texto: string): string[] {
  const t = plano(texto);
  if (!t) return [...opciones];
  const empiezan = opciones.filter((o) => plano(o).startsWith(t));
  const contienen = opciones.filter((o) => !plano(o).startsWith(t) && plano(o).includes(t));
  return [...empiezan, ...contienen];
}

/**
 * Busca un caso por código (INC, SCTASK…) o empresa, sin mayúsculas ni acentos; también por área o etiqueta.
 * Los espacios separan palabras que deben aparecer todas ("acme inc12"). Sin texto, todos coinciden.
 */
export function casoCoincideConTexto(
  caso: { codigo: string; cliente?: string | null; area?: string | null; etiqueta?: string | null },
  texto: string
): boolean {
  const palabras = plano(texto).split(/\s+/).filter(Boolean);
  if (palabras.length === 0) return true;
  const donde = plano([caso.codigo, caso.cliente, caso.area, caso.etiqueta].filter(Boolean).join(' '));
  return palabras.every((p) => donde.includes(p));
}
