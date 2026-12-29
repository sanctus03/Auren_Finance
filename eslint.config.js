// https://docs.expo.dev/guides/using-eslint/
const { defineConfig } = require('eslint/config');
const expoConfig = require('eslint-config-expo/flat');

module.exports = defineConfig([
  expoConfig,
  {
    ignores: ['dist/*'],
  },
  {
    rules: {
      // Nadie debe usar useColorScheme: en la web se queda con el valor antiguo en las pestañas ocultas.
      'no-restricted-imports': [
        'error', // Es un fallo, no un aviso.
        {
          paths: [
            {
              name: 'react-native', // Paquete vigilado.
              importNames: ['useColorScheme'], // Solo se prohíbe este gancho.
              message: 'Usa useModoSistema() de @/compartido/modoSistema (o useTema()).', // Qué usar en su lugar.
            },
          ],
        },
      ],
    },
  },
]);
