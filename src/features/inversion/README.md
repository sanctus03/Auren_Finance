# Inversión y mercados

Pantalla nueva de la versión 1.6. Se abre desde **Inicio → Inversión y mercados**.

1. **Tus inversiones**: suma el dinero de tus cuentas de tipo *Inversión* (efectivo más [cartera](../cartera/README.md) a precio de mercado), calcula lo que esperas ganar en un año con la rentabilidad que pusiste en cada una (y la media ponderada por el dinero) y lista esas cuentas. Todo se calcula en el móvil.
2. **Mercados**: IBEX 35 y grandes empresas españolas; S&P 500, Nasdaq 100, Dow Jones, Euro Stoxx 50, DAX, FTSE 100 y Nikkei 225; euro/dólar, euro/libra, oro y Brent; Bitcoin y Ethereum.

## De dónde salen los precios

Hay dos sitios distintos.

### Los de tu cartera (desde la 2.1)

La web app, con sesión, los pide a la función [`precios`](../../../supabase/README.md) de Supabase, que lee **quefondos** (fondos), **Yahoo Finance** (el resto y respaldo), **Finect** (último respaldo de los fondos) y el **Banco Central Europeo** (cambio). No son APIs oficiales (salvo el fichero del BCE): si fallan, se conserva el último precio. Se consultan al abrir, al volver a la app y cada 30 minutos; los fondos llegan con 1 o 2 días de retraso. Solo se envían ISIN o símbolos, tipo y moneda ([seguridad](../../../docs/seguridad/README.md)). En la app nativa no se consultan.

### Los de la pantalla de mercados

Del widget gratuito *Market Overview* de [TradingView](https://es.tradingview.com/widget-docs/). No necesita ninguna clave, así que en la app no hay nada secreto que se pueda robar.

En el widget, divisas y criptomonedas van en tiempo real. Algunas bolsas (por ejemplo, la de Madrid) llegan con unos 15 minutos de retraso.

## Seguridad

- El widget se muestra en un **marco aislado** (`iframe`) que apunta a `www.tradingview-widget.com`. La app **no carga código de TradingView en su propia página**: es otra web, y el navegador no le deja leer nada de la app (cuentas, código, datos cifrados).
- `sandbox` le quita el permiso de cambiar la página de la app; solo puede abrir pestañas nuevas cuando tocas un valor.
- `referrerPolicy="no-referrer"`: TradingView no sabe desde qué página se le llama. Solo recibe la lista de valores (la misma para todo el mundo).
- La política de seguridad de la web (CSP) solo permite marcos de los dominios de TradingView.
- **Sin conexión** (1.7.5): en lugar de una caja en blanco se avisa de que los mercados necesitan internet, y el marco se carga solo al volver la conexión. Mientras carga se ve «Cargando mercados…».

## Archivos

| Archivo | Qué hace |
| --- | --- |
| `PantallaInversion.tsx` | La pantalla (ruta `/inversion`). |
| `TarjetaAccesoInversion.tsx` | La fila de acceso en Inicio, con el dinero invertido. |
| `calculos.ts` | Resumen de tus inversiones (total, ganancia esperada, media). |
| `mercados.ts` | Valores que se muestran y dirección del widget. |
| `WidgetMercados.web.tsx` | El marco aislado con el widget (web app). |
| `WidgetMercados.tsx` | En la app nativa: botón para abrir TradingView en el navegador. |
| `inversion.test.ts` | Pruebas automáticas. |
