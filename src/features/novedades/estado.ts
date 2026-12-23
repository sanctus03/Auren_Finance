// =============================================================================
// NOVEDADES · QUÉ SE HA VISTO EN ESTE DISPOSITIVO
// -----------------------------------------------------------------------------
// El número de la última novedad vista es una preferencia DE ESTE DISPOSITIVO:
// se guarda aparte de los datos, así que no va en las copias de seguridad ni se
// sincroniza, y no se borra al cerrar sesión.
// =============================================================================

// El almacenamiento del móvil (en la app nativa).
import AsyncStorage from '@react-native-async-storage/async-storage';
// Plataforma (web, iOS o Android).
import { Platform } from 'react-native';
// create crea el estado.
import { create } from 'zustand';
// persist lo guarda en el dispositivo.
import { createJSONStorage, persist, type StateStorage } from 'zustand/middleware';

// Nombre con el que se guarda (app real o prueba).
import { NOMBRES } from '@/compartido/entorno';

// La más nueva que existe.
import { ULTIMA_NOVEDAD } from './novedades';

// Estado del aviso.
interface EstadoNovedades {
  vista: number | null; // Última vista (null = ninguna todavía).
  repasando: boolean; // ¿Se han abierto a mano desde Ajustes?
  marcarVistas: () => void; // «Entendido».
  repasar: () => void; // «Ver novedades».
}

// Almacén.
export const useNovedades = create<EstadoNovedades>()(
  persist(
    (set) => ({
      vista: null, // Sin marca.
      repasando: false, // Cerrado.
      marcarVistas: () => set({ vista: ULTIMA_NOVEDAD, repasando: false }), // Todas vistas.
      repasar: () => set({ repasando: true }), // Abrir.
    }),
    {
      name: NOMBRES.novedades, // Clave.
      storage: createJSONStorage(() => (Platform.OS === 'web' && typeof localStorage !== 'undefined' ? (localStorage as unknown as StateStorage) : AsyncStorage)), // Web o móvil.
      partialize: ({ vista }) => ({ vista }), // Solo se recuerda la marca.
    },
  ),
);
