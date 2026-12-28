This is an Expo/React Native mobile application. Prioritize mobile-first patterns, performance, and cross-platform compatibility.

## Expo has changed — do not trust your training data

Expo ships breaking changes every SDK release. APIs you remember are likely renamed, moved, or removed. Before writing any code that touches an Expo, EAS, or React Native API:

1. Read the major version of the `expo` package in `package.json`.
2. Fetch the matching versioned docs: `https://docs.expo.dev/versions/v<major>.0.0/`
3. For anything else, fetch https://docs.expo.dev/llms.txt — an index of all Expo docs with corrections to common LLM misconceptions. Follow its links to the specific page you need; never answer from memory.

## Commands

Use `bunx` instead of `npx` if the project uses bun (`bun.lock` present).

```bash
npx expo install <package>  # ALWAYS use instead of npm/yarn/pnpm/bun add — resolves SDK-compatible versions
npx expo start              # start the dev server
npx expo lint               # lint
npx tsc --noEmit            # typecheck
npx expo-doctor             # diagnose dependency and config issues
npx expo install --fix      # fix incompatible package versions
```

Run lint and typecheck before declaring any task done.

## Navigation & Routing

- Use **Expo Router** for all navigation. Routes live in `src/app/` — every file there is a screen, `_layout.tsx` files define navigators. Keep non-route code (components, hooks, utils) outside `src/app/`.
- Import `Link`, `router`, and `useLocalSearchParams` from `expo-router`.
- Docs: https://docs.expo.dev/router/introduction.md

## Building with EAS

Use EAS to build, sign, and submit the app in the cloud (`eas build`, `eas submit`) and to ship over-the-air updates (`eas update`) — no local Xcode or Android Studio required. Run EAS CLI as `bunx eas-cli <command>` in Bun projects, or `npx eas-cli@latest <command>` otherwise; substitute that for bare `eas` in docs examples.
Docs: https://docs.expo.dev/eas/index.md

## Rules

- If `ios/` and `android/` directories do not exist, they are generated (Continuous Native Generation). Never create or edit them by hand — configure native behavior in `app.json` and config plugins.
- Expo Go only includes its bundled native modules. After adding a library with native code, the app needs a development build: `npx expo run:ios|android` locally, or `eas build --profile development`.
- Prefer recommended Expo modules over third-party libraries, and check your available skills before adding dependencies. Docs: https://docs.expo.dev/versions/latest/index.md

## Versiones y capturas (reglas del proyecto)

- La versión está en `app.json` y `package.json` (`1.6.5`…). Solo sube con un paquete grande de cambios; los arreglos pequeños mantienen la versión.
- Cada versión nueva se apunta **al principio de `CHANGELOG.md`** (y en la tabla «Versiones» y la línea «Versión actual» del principio del `README.md`) y, al fusionar en `main`, se crea su etiqueta `vX.Y` (o `vX.Y.Z`) en ese commit y su **Release separada** en GitHub con las mismas notas y el enlace «compare» con la versión anterior.
- Cada vez que se mejora algo visible, se **rehacen las capturas** de `docs/capturas` (390×844 a 2x = 780×1688, con los datos de ejemplo) y se suben con el mismo cambio.
- **En cada cambio de versión**, sin esperar a que se pida, se aplica la habilidad `/improve-codebase-architecture` (plugin de Matt Pocock, abajo): se revisa el código, se aplican las mejoras claras que no cambian nada visible (con sus tests) y se apunta el resultado en [`docs/arquitectura/README.md`](docs/arquitectura/README.md), incluido lo descartado y por qué, para no volver a proponerlo.
- **Toda actualización que se publique añade su entrada** en `src/features/novedades/novedades.ts` (número siguiente, versión de `app.json`, 1 a 6 cambios en palabras sencillas, con `t()` y su inglés): al abrir, la app la enseña una vez en el móvil y en el ordenador. Un test falla si la versión de `app.json` no tiene entrada.
- Los nombres de almacenamiento y todo lo que distingue la app real de la de prueba (`EXPO_PUBLIC_ENTORNO=prueba`) están en `src/compartido/entorno.ts` (y `web-app/entorno.js`).
- Nunca cambies los nombres internos de almacenamiento (`cuentas-claras-datos`, `auric-boveda`, `auric-preferencias`, los contextos `auric-*-v1`, la marca `"app": "cuentas-claras"` de las copias ni `cuentasclaras` en `app.json`): los datos guardados de los usuarios dejarían de abrirse.

## Plugins de Claude Code

- `.claude/settings.json` activa el plugin `mattpocock-skills@claude-plugins-official` (las skills de Matt Pocock: `/grill-me`, `/tdd`, `/to-spec`, `/code-review`…) para todas las sesiones de Claude Code que trabajen en este repositorio.
- En una terminal, si no se instala solo, se instala con `claude plugin install mattpocock-skills@claude-plugins-official --scope project`.
- En Claude Code web, lo más fiable es activarlo también en la cuenta de claude.ai (directorio de plugins, «Skills For Real Engineers»), porque los plugins de la cuenta se cargan en las sesiones en la nube.
