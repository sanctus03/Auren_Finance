// Punto de entrada de la app.
// Primero se recoge lo que trae el enlace (invitación o correo): tiene que ser antes de que Expo Router lea la dirección.
import './src/features/sincronizacion/direccionEntrada';
// Y después, la entrada normal de Expo Router (las pantallas están en src/app).
import 'expo-router/entry';
