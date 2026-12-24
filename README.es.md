# Bicho

**Dibuja un bicho y mira cómo aprende a andar.**

![Un bicho dibujado a mano se cae y luego aprende a correr](.github/demo.webp)

### [▶ Jugar ahora](https://bicho-inky.vercel.app)

[![CI](https://github.com/Goti112/bicho/actions/workflows/ci.yml/badge.svg)](https://github.com/Goti112/bicho/actions/workflows/ci.yml) · [English](README.md)

Un círculo es un cuerpo y las líneas son patas. El dibujo se convierte en un esqueleto con músculos y un cerebro pequeño que empieza al azar. En unos segundos pasa de caerse a correr. Todo ocurre en el navegador: no hay servidor, cuentas ni base de datos.

## Qué se puede hacer

- **Entrenar** en cuatro mundos: Llano, Montaña, Hielo y Luna.
- **Ver cómo aprende:** nada más nacer se repasan sus primeras etapas, y su primer intento corre a su lado como un fantasma.
- **Retocar** el cuerpo sin que olvide lo aprendido, y comparar con el de antes.
- **Abrir el laboratorio:** ver el cerebro en directo, apagar neuronas o músculos, seguir la evolución y verlo correr contra sus propios antepasados.
- **Empujarlo** con el dedo y ver si se levanta, qué le ha costado frente a su gemelo sin empujar y qué partes del cerebro han reaccionado.
- **Retar** a alguien con un enlace que lleva dentro el bicho entero, o hacer un vídeo vertical con sonido.
- **Jugar sin conexión** e instalarlo como aplicación.

Está en español y en inglés.

## Cómo funciona

| Pieza | Qué hace | Dónde |
|---|---|---|
| Del garabato al esqueleto | Distingue cuerpos de patas, busca las rodillas y une las piezas | [`skeleton.ts`](src/core/skeleton.ts), [`rig.ts`](src/core/rig.ts) |
| Física | Barras rígidas y músculos resueltos por posición, 4 subpasos a 60 Hz | [`sim.ts`](src/core/sim.ts) |
| Física rápida | Lo mismo en WebAssembly SIMD, de dos en dos bichos | [`src/train/fast/`](src/train/fast) |
| Cerebro | Red de una capa con 10 neuronas: siente reloj, equilibrio, apoyos, cuesta y ángulos | [`sim.ts`](src/core/sim.ts) |
| Aprendizaje | Neuroevolución por grupos, uno por hilo: el primero afina al campeón y los demás, si se atascan, lo conocen o empiezan de cero | [`evolve.ts`](src/core/evolve.ts), [`src/train/`](src/train) |
| Dibujo | WebGL2 con shaders propios, sin librerías | [`src/view/`](src/view) |
| Laboratorio, vídeo y guardado | Interfaz sin framework y un MP4 escrito a mano | [`src/ui/`](src/ui) |

### Una carrera da siempre lo mismo

Los retos solo tienen sentido si el bicho corre igual en todos los navegadores. Por eso el seno, el arcotangente y la tangente hiperbólica son propios, el paso de tiempo es fijo y los genes son enteros de 8 bits en pasos de 1/32: el cerebro que se entrena es exactamente el que cabe en el enlace.

La física existe dos veces, en TypeScript y en AssemblyScript, y las dos tienen que dar el mismo resultado bit a bit. [`test/fast.test.ts`](test/fast.test.ts) lo comprueba. **Si cambias una, cambia la otra**, ejecuta `npm run fast` y pasa los tests.

### Qué se premia

Distancia en 10 segundos, multiplicada por ir erguido y no dar volteretas. Aguantar sin caerse suma, pero solo si avanza: sin esa condición, los bichos de una pata aprendían a quedarse quietos.

## Tests

`npm test` ejecuta 124 tests con Vitest, y el CI los pasa junto con la compilación en cada push. Entre otras cosas, comprueban que:

- entrenar mejora claramente a un bicho en cada uno de los cuatro mundos;
- las dos versiones de la física coinciden bit a bit, y entrenar con una u otra lleva al mismo campeón;
- un bicho sobrevive al viaje dentro de un enlace, y los enlaces dañados o imposibles se rechazan;
- el MP4 exportado está bien formado, con sonido y sin él;
- los textos en español y en inglés no tienen huecos.

## Ponerlo en marcha

```sh
npm install
npm run dev      # desarrollo
npm test         # tests
npm run build    # web lista para publicar, en dist/
npm run fast     # recompila la física rápida
```

Es una web estática: basta con subir `dist/`. Para que WhatsApp enseñe la portada, la dirección tiene que conocerse al compilar: en Vercel se coge sola y en otro sitio se pasa con `SITE_URL=https://… npm run build`. `vercel.json` lleva las cabeceras de seguridad y de caché.

## Contribuir

Se aceptan issues y pull requests. Los comentarios del código están en español; escribe los tuyos en cualquiera de los dos idiomas.

Para añadir un idioma, traduce el objeto `Texts` de `src/i18n.ts` y añade su código a `pick`. TypeScript avisa de lo que falte.

## Límites conocidos

- 40 puntos y 16 músculos por bicho. Los dibujos con más piezas se simplifican solos.
- Los bichos se guardan en el navegador: si se borran sus datos, se pierden.
- Probado en Chrome y Firefox de escritorio. En Safari y en móviles de verdad, todavía no.

## Licencia

[MIT](LICENSE)
