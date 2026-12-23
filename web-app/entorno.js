// =============================================================================
// ENTORNO (PARA LOS SCRIPTS DE NODE)
// -----------------------------------------------------------------------------
// Lo que cambia entre la app real y la copia de prueba FUERA del código de la
// app: nombre, identificadores, prefijo del service worker y Dropbox. Lo usan
// app.config.js y preparar-web-app.mjs. Los nombres de almacenamiento están en
// src/compartido/entorno.ts. Sin EXPO_PUBLIC_ENTORNO=prueba manda app.json.
// =============================================================================

// ¿Es la copia de prueba?
const ES_PRUEBA = process.env.EXPO_PUBLIC_ENTORNO === 'prueba';

// Prefijo de las copias (cachés) del service worker. El de la app real no se cambia nunca.
const PREFIJO_CACHE = ES_PRUEBA ? 'auren-prueba-' : 'cuentas-claras-';

// Devuelve la configuración de app.json con los cambios de la prueba (en la app real, tal cual).
function configurarEntorno(expo) {
  // App real: nada cambia.
  if (!ES_PRUEBA) return expo;
  // Nombre de la prueba.
  const nombre = 'Auren Prueba';
  // Identificador de la prueba en las tiendas.
  const paquete = 'com.sanctus03.aurenprueba';
  // Lo mismo, con otro nombre e identificadores.
  return {
    ...expo, // Resto igual.
    name: nombre, // Nombre.
    slug: 'auren-prueba', // Identificador de Expo.
    scheme: 'aurenprueba', // Esquema de enlaces.
    ios: { ...expo.ios, bundleIdentifier: paquete }, // iPhone.
    android: { ...expo.android, package: paquete }, // Android.
    web: { ...expo.web, name: nombre, shortName: nombre, description: 'Versión de prueba de Auren Finance. Solo datos inventados.' }, // Web app.
  };
}

// Lo que usan los scripts.
module.exports = { ES_PRUEBA, PREFIJO_CACHE, configurarEntorno };
