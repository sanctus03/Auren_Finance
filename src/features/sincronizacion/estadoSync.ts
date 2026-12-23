// =============================================================================
// ESTADO VISIBLE DE LA SINCRONIZACIÓN
// -----------------------------------------------------------------------------
// Un almacén pequeño que las pantallas leen y que el controlador rellena. Está
// aparte para que un icono no tenga que cargar el motor ni Supabase.
// =============================================================================

// create crea el almacén del estado.
import { create } from 'zustand';

// Tipo de lo que ven las pantallas.
import type { EstadoVisible } from './tipos';

// Estado cuando no hay sincronización en marcha.
export const SYNC_PARADO: EstadoVisible = { fase: 'parado', pendientes: 0, borrados: 0, motivo: null, ultimaSync: null };

// Lo que leen las pantallas.
export const useSync = create<{ visible: EstadoVisible }>(() => ({ visible: SYNC_PARADO }));
