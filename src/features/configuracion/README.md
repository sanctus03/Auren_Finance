# Configuración

Página **Configuración**, en la pestaña **Ajustes** de la barra inferior (el nombre corto cabe mejor en móviles estrechos). Desde la versión 1.6.5 se ordena así:

0. **Estado** (`TarjetaEstado.tsx`): el logo, el nombre, la **versión** y unas chapas que dicen de un vistazo cómo está protegida la app (**Datos cifrados**, **Con código** o **Sin código**, **Face ID** si está activado y, en la web app, **En tus dispositivos**). Sin código, recuerda que conviene poner uno.
1. **Tu dinero**: el reparto de ingresos en la tarjeta desplegable **Plantillas del reparto** (plantillas rápidas, la **Personalizada** con los porcentajes en % o en euros y las secciones propias y, más abajo, sobre qué se aplican los porcentajes; ver `src/features/reparto`) y el desplegable **Configuración de cuentas** (`src/features/cuentas/TarjetaConfigCuentas.tsx`), con la gestión de cuentas y la **unidad monetaria**.
2. **Apariencia**: modo claro, oscuro o automático (`TarjetaApariencia.tsx`), **Efectos** (`TarjetaEfectos.tsx`: animaciones «Como el móvil», «Todas» o «Mínimas» y superficies de «Cristal» o «Sólidas») e **idioma**, español o inglés (`TarjetaIdioma.tsx`).
3. **Seguridad y privacidad**: código (PIN o contraseña), Face ID y bloqueo automático (ver `src/features/seguridad`).
4. **Datos**: copia de seguridad cifrada, cargar datos de ejemplo y borrar todos los datos.

Las **categorías propias** no están aquí: desde la versión 1.6 se gestionan al final de la pestaña **Movimientos**, junto a los gastos e ingresos que clasifican.

Al final aparece otra vez la versión de la app.

## Archivos

| Archivo | Qué hace |
| --- | --- |
| `PantallaConfiguracion.tsx` | La pantalla completa con la tarjeta de estado y sus cuatro apartados. |
| `TarjetaEstado.tsx` | Logo, versión y chapas del estado de la seguridad. También exporta `versionCorta()` ('1.6.0' → '1.6'). |
| `TarjetaApariencia.tsx` | Las tres opciones de apariencia, cada una con una muestra en miniatura. |
| `TarjetaEfectos.tsx` | Animaciones y transparencia del cristal (se guardan con `useEfectos`, ver `src/compartido/efectos`). |
| `TarjetaIdioma.tsx` | Español o inglés. El cambio es inmediato en toda la app (también fechas y pantalla de bloqueo). |

## Cómo funciona el modo oscuro

Los colores de la app están en `src/compartido/tema.ts`, en dos paletas con los mismos nombres (clara y oscura). Cada pantalla pide los colores con `useTema()` y crea sus estilos con `crearEstilos(...)`, así que al cambiar la apariencia toda la app se vuelve a pintar con la otra paleta. La elección se guarda en el dispositivo junto al resto de datos.

## Novedades de la 1.7

- **Apariencia → Inicio a tu gusto** (`TarjetaPersonalizarInicio.tsx`, en `src/features/inicio`): abre «Personalizar Inicio».
- **Seguridad y privacidad → Modo privado** (`TarjetaPrivacidad.tsx`, en `src/features/privacidad`): ocultar las cifras ahora (lo mismo que el ojo de arriba, que se recuerda) y, opcionalmente, cada vez que se vuelve a la app.

## Aspecto (desde la 1.7.6)

Todo usa el sistema de diseño de `docs/diseno/README.md`: tarjetas de material, las chapas de la tarjeta de estado son cápsulas teñidas con `tinte(color)` (sin bordes ni brillos) y las muestras de «Modo claro u oscuro» son miniaturas claras con esquinas `radio.m`; la elegida lleva un anillo de 2 px del color de la marca. Las opciones responden con el efecto de pulsar compartido (`src/compartido/efectos/presion.ts`).
