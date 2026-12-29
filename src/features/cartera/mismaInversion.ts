// =============================================================================
// CARTERA DE INVERSIÓN · ¿ES LA MISMA INVERSIÓN?
// -----------------------------------------------------------------------------
// Las dos reglas seguras que comparten la importación del informe y la primera
// sincronización. Se aplican por pasadas (primero el código, después el nombre
// del informe) y cada una deja el nombre corriente para el final.
// =============================================================================

// Nombres reducidos para comparar.
import { normalizarNombre } from './catalogo';
// Tipos.
import type { Posicion } from './tipos';

// Lo que identifica a una inversión.
export type Identidad = Partial<Pick<Posicion, 'isin' | 'simbolo' | 'nombreInforme'>>;

// Código de mercado reducido ('' si no tiene).
export const codigoDe = (p: Identidad): string => normalizarNombre(p.isin || p.simbolo || '');

// Mismo ISIN o símbolo.
export const mismoCodigo = (a: Identidad, b: Identidad): boolean => !!codigoDe(a) && codigoDe(a) === codigoDe(b);

// Mismo nombre en el informe (aguanta que el usuario la haya renombrado).
export const mismoNombreInforme = (a: Identidad, b: Identidad): boolean => !!a.nombreInforme && !!b.nombreInforme && normalizarNombre(a.nombreInforme) === normalizarNombre(b.nombreInforme);
