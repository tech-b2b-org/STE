/**
 * Pestaña Bitácora (dispatch y coordinación): los movimientos clave de **un** día operativo, no todo el historial.
 * Lo que ya cuenta el caso (asignaciones, traspasos por caso, ediciones del técnico) no aparece (§18).
 */
import { describirAccion, resumenPorAccion } from '../../domain/audit';
import { normalizarBusqueda } from '../../domain/search';
import { fechaOperativa, sumarDias } from '../../domain/time';
import { listarBitacoraDelDia } from '../../services/bitacoraRepo';
import { appStore } from '../../state/appStore';
import type { EntradaBitacora } from '../../types/noc';
import { byId, crearElemento } from '../dom';
import { mejorarCampoDeFecha } from '../ui/fecha';
import { avisarSiFalla } from '../ui/toast';
import { crearTablaBitacora } from './auditTable';

let entradas: EntradaBitacora[] = [];
let consulta = 0;

const hoy = () => appStore.get().fechaOperativa || fechaOperativa(new Date());
const campoFecha = () => byId<HTMLInputElement>('auditDate');

function coincide(entrada: EntradaBitacora, termino: string): boolean {
  const texto = [entrada.usuario, describirAccion(entrada.accion), entrada.codigo, entrada.tecnico, entrada.detalle]
    .filter(Boolean)
    .join(' ')
    .toLowerCase();
  return texto.includes(termino);
}

function pintar(): void {
  const termino = normalizarBusqueda(byId<HTMLInputElement>('auditFilter').value);
  const visibles = termino ? entradas.filter((e) => coincide(e, termino)) : entradas;

  byId('auditCount').textContent = termino ? `${visibles.length} de ${entradas.length} movimiento(s)` : `${entradas.length} movimiento(s)`;
  byId('auditSummary').replaceChildren(
    ...resumenPorAccion(entradas).map(({ accion, cantidad }) => {
      const chip = crearElemento('li', 'audit-summary__chip', describirAccion(accion));
      chip.append(crearElemento('strong', '', String(cantidad)));
      return chip;
    })
  );
  byId('auditTable').replaceChildren(
    crearTablaBitacora(visibles, termino ? 'Sin coincidencias.' : 'Sin movimientos clave este día.')
  );
}

function pintarBotonesDeDia(): void {
  byId<HTMLButtonElement>('btnAuditNext').disabled = campoFecha().value >= hoy();
  byId<HTMLButtonElement>('btnAuditToday').disabled = campoFecha().value === hoy();
}

/** Lee los movimientos del día elegido (hoy la primera vez). Se llama cada vez que se abre la pestaña. */
export async function cargarBitacora(): Promise<void> {
  const campo = campoFecha();
  campo.max = hoy();
  if (!campo.value || campo.value > campo.max) campo.value = campo.max;
  mejorarCampoDeFecha(campo, { direccion: 'pasado' });
  pintarBotonesDeDia();

  const numero = ++consulta;
  const resultado = await listarBitacoraDelDia(campo.value);
  if (numero !== consulta || !avisarSiFalla(resultado)) return;

  entradas = resultado.data;
  pintar();
}

function irAlDia(fecha: string): void {
  campoFecha().value = fecha > hoy() ? hoy() : fecha;
  campoFecha().dispatchEvent(new Event('change'));
}

export function iniciarBitacora(): void {
  byId('auditFilter').addEventListener('input', pintar);
  byId('btnAuditRefresh').addEventListener('click', () => void cargarBitacora());
  campoFecha().addEventListener('change', () => void cargarBitacora());
  byId('btnAuditPrev').addEventListener('click', () => irAlDia(sumarDias(campoFecha().value || hoy(), -1)));
  byId('btnAuditNext').addEventListener('click', () => irAlDia(sumarDias(campoFecha().value || hoy(), 1)));
  byId('btnAuditToday').addEventListener('click', () => irAlDia(hoy()));
}
