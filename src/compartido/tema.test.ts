// Pruebas automáticas de las ayudas de color del tema (funciones puras).

// Funciones y paletas a probar.
import { alfa, blancoTranslucido, capsulaTranslucida, circuloTranslucido, hexAlfa, paletaClara, paletaOscura, sombraTarjetaDeColor, tarjetaDeColor } from './tema';

// Opciones de ejemplo de una tarjeta de color.
const OPCIONES = {
  color: '#0A7D5A', // Verde.
  reflejo: 0.16, // Velo de arriba.
  contacto: '0 1px 2px rgba(0, 0, 0, 0.12)', // Contacto.
  sombra: { y: 18, difuminado: 36, dispersion: -14, alfa: 'FF' }, // Sombra de color.
};

// Transparencia en hexadecimal.
describe('hexAlfa y alfa', () => {
  // 0,55 son 140 de 255 (8C); los extremos se limitan.
  it('convierte la opacidad en dos cifras hexadecimales', () => {
    expect(hexAlfa(0.55)).toBe('8C');
    expect(hexAlfa(1)).toBe('FF');
    expect(hexAlfa(0)).toBe('00');
    expect(hexAlfa(2)).toBe('FF');
    expect(hexAlfa(-1)).toBe('00');
  });
  // Se añade al final del color.
  it('añade la transparencia al color', () => {
    expect(alfa('#112233', 0.55)).toBe('#1122338C');
  });
});

// Blanco translúcido y las formas que lo usan.
describe('blanco translúcido', () => {
  // Formato rgba con la opacidad dada.
  it('escribe el blanco con su opacidad', () => {
    expect(blancoTranslucido(0.14)).toBe('rgba(255, 255, 255, 0.14)');
  });
  // El círculo es redondo y del lado pedido.
  it('el círculo tiene el lado y la opacidad pedidos', () => {
    const c = circuloTranslucido(32, 0.2);
    expect(c.width).toBe(32);
    expect(c.height).toBe(32);
    expect(c.backgroundColor).toBe('rgba(255, 255, 255, 0.2)');
  });
  // La cápsula pone icono y texto en fila.
  it('la cápsula va en fila y con la opacidad pedida', () => {
    const c = capsulaTranslucida(0.18);
    expect(c.flexDirection).toBe('row');
    expect(c.backgroundColor).toBe('rgba(255, 255, 255, 0.18)');
  });
});

// Tarjeta de color.
describe('tarjetaDeColor', () => {
  // El reflejo va siempre el primero (encima) y las capas propias debajo.
  it('pone el reflejo del 40 % de arriba encima de las capas propias', () => {
    const estilo = tarjetaDeColor(paletaClara, { ...OPCIONES, degradado: 'linear-gradient(135deg, #000 0%, #fff 100%)' });
    expect(estilo.backgroundImage).toBe('linear-gradient(180deg, rgba(255, 255, 255, 0.16) 0%, rgba(255, 255, 255, 0) 40%), linear-gradient(135deg, #000 0%, #fff 100%)');
    expect(estilo.backgroundColor).toBe('#0A7D5A');
  });
  // Sin capas propias, solo el reflejo.
  it('sin capas propias solo lleva el reflejo', () => {
    expect(tarjetaDeColor(paletaClara, OPCIONES).backgroundImage).toBe('linear-gradient(180deg, rgba(255, 255, 255, 0.16) 0%, rgba(255, 255, 255, 0) 40%)');
  });
  // Claro: la sombra grande es del color de la tarjeta.
  it('en claro la sombra es del color', () => {
    const sombra = tarjetaDeColor(paletaClara, OPCIONES).boxShadow as string;
    expect(sombra.startsWith('inset 0 1px 0 rgba(255, 255, 255, 0.30), 0 1px 2px rgba(0, 0, 0, 0.12), ')).toBe(true);
    expect(sombra).toContain('0 18px 36px -14px #0A7D5AFF');
  });
  // Oscuro: la sombra grande es negra con un toque tenue del color.
  it('en oscuro la sombra es negra con un toque tenue del color', () => {
    const sombra = tarjetaDeColor(paletaOscura, OPCIONES).boxShadow as string;
    expect(sombra).not.toContain('#0A7D5AFF');
    expect(sombra).toContain(paletaOscura.sombraAmbiente);
    expect(sombra).toContain('#0A7D5A33');
  });
  // El color de la sombra puede ser otro distinto del fondo.
  it('usa el color de sombra si se indica', () => {
    expect(sombraTarjetaDeColor(paletaClara, { ...OPCIONES, colorSombra: '#123456' })).toContain('#123456FF');
  });
  // Esquinas grandes y recorte.
  it('tiene esquinas grandes y recorta lo de dentro', () => {
    const estilo = tarjetaDeColor(paletaClara, OPCIONES);
    expect(estilo.borderRadius).toBe(32);
    expect(estilo.overflow).toBe('hidden');
  });
});
