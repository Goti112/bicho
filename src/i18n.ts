/** Todos los textos, en español y en inglés. Para añadir un idioma: otro objeto `Texts` y su código en `pick`; TypeScript avisa de lo que falte. */
const es = {
  locale: 'es-ES', comma: ',',
  // página
  tagline: 'Dibuja un bicho y mira cómo aprende a andar.', canvas: 'Lienzo para dibujar', color: 'Color', undo: 'Deshacer', clear: 'Borrar', joints: 'Mover articulaciones', alive: '¡Que viva!',
  beforeBirth: 'Antes de nacer', whatName: '¿Cómo se llama?', otherName: 'Otro nombre', whereLearn: '¿Dónde aprende?', back: 'Volver', toRace: 'A la carrera',
  inside: 'Ver por dentro', world: 'Mundo', retouch: 'Retocar', share: 'Compartir', mine: 'Mis bichos', options: 'Opciones', ranking: 'Clasificación', exit: 'Salir', again: 'Repetir',
  lab: 'Laboratorio', brain: 'Cerebro', muscles: 'Músculos', evolution: 'Evolución', family: 'Familia', xray: 'Rayos X', close: 'Cerrar', chart: 'Gráfico en directo. La explicación está debajo.',
  clones: 'Clones', ghost: 'Fantasma', slow: 'Cámara lenta', sound: 'Sonido', push: 'Empujar', nextRound: 'Siguiente ronda', language: 'English',
  raceAll: 'Carrera entre todos', drawAnother: 'Dibujar otro', shareHelp: 'Quien abra este enlace verá correr a tu bicho y tendrá que dibujar uno que le gane.', shareLink: 'Enlace del reto',
  shareLocal: 'Este enlace todavía no le abre a nadie más: la web aún no está publicada.', film: 'Hacer un vídeo', send: 'Enviar', copy: 'Copiar enlace', download: 'Descargar',
  noWebgl: 'Tu navegador no puede dibujar esto: hace falta WebGL2. Prueba a actualizarlo o a activar la aceleración gráfica.',
  // dibujar
  draw: 'Dibuja un bicho', drawRival: (n: string) => `Dibuja un rival para ${n}`, run: '¡A correr!',
  hintStart: 'Un círculo es un cuerpo. Las líneas son patas.', hintLegs: 'Ponle alguna pata, que así no va a ninguna parte.', hintMany: 'Demasiadas piezas. Deshaz alguna.', hintSmall: 'Hazlo un poco más grande.',
  hintNew: (n: string) => `Cuerpo nuevo: aprenderá de cero. ${n} se queda guardado.`, hintTweakKnown: 'Arrastra los puntos. No olvidará lo que sabe.', hintTweak: 'Arrastra los puntos para colocar huesos y rodillas.',
  hintKnown: 'Muévele las articulaciones o ponle más patas.', hintSimple: 'Listo para vivir. Con tantas piezas, las patas van sin rodilla.', hintReady: 'Listo para vivir. Ponle más patas si quieres.',
  examples: { Perro: 'Perro', Pollo: 'Pollo', Araña: 'Araña', Gusano: 'Gusano' } as Record<string, string>,
  skins: { menta: 'Menta', lima: 'Lima', limon: 'Limón', mandarina: 'Mandarina', uva: 'Uva', cielo: 'Cielo' },
  names: ['Trueno', 'Paco', 'Señor Patas', 'Croqueta', 'Turbo', 'Manolo', 'Bestia', 'Churro', 'Lentejo', 'Pantuflo', 'Rayo', 'Gominola', 'Don Pepe', 'Chispas', 'Albóndiga', 'Tornado', 'Calcetín', 'Mofli', 'Zancudo', 'Berberecho'], unnamed: 'Sin nombre',
  worlds: { llano: 'Llano', montana: 'Montaña', hielo: 'Hielo', luna: 'Luna' }, about: { llano: 'Para empezar', montana: 'Cuestas serias', hielo: 'Resbala muchísimo', luna: 'Saltos enormes' },
  place: { llano: 'el Llano', montana: 'la Montaña', hielo: 'el Hielo', luna: 'la Luna' },
  // entrenar
  gen: (n: string) => `Generación ${n}`, tries: (n: string) => `${n} intentos`, gensTrained: (n: string) => `${n} generaciones entrenando`, hatching: 'Naciendo…', best: (m: string) => `Récord ${m} m`, began: (m: string) => `Empezó en ${m} m`,
  cantSave: 'Este navegador no deja guardar. Si cierras la pestaña, se pierde.', pullHint: 'Tira de él para empujarlo', noPushTrial: 'En los experimentos no se empuja',
  newborn: 'Acaba de nacer. No sabe ni que tiene patas.', knew: 'Prueba con lo que ya sabía', resume: '¿Por dónde íbamos?', resumeBest: (m: string) => `Su récord: ${m} m. ¡A por más!`, tryRetouch: 'A ver qué tal con el retoque', newFamily: '¡Una familia nueva toma el relevo!',
  brainTrial: 'Cerebro tocado contra cerebro entero', ranLike: (n: number) => `Así corría en la generación ${n}`, newRecord: '¡Nuevo récord!', record: 'récord', firstTry: 'primer intento', noPush: 'sin empujón', wholeBrain: 'cerebro entero', nowOne: 'el de ahora', oldBody: 'antes del retoque',
  tie: 'Empata con el de antes.', ahead: (m: string) => `Le saca ${m} m al de antes.`, behind: (m: string) => `Le faltan ${m} m para alcanzar al de antes.`,
  cantGetUp: 'Todavía no sabe levantarse', staysDown: 'De esta no se levanta', unmoved: '¡Ni se inmuta!', recovered: (s: string) => `¡Recuperado en ${s} s!`, pushVoid: 'Con empujones no cuenta',
  pushCost: (m: string) => `Le cuesta ${m} m. Esta no cuenta`, pushGift: (m: string) => `Le regala ${m} m. Esta no cuenta`, versusWhole: (a: string, b: string) => `${a} m. Entero: ${b} m`, versusNow: (a: string, b: string) => `${a} m. El de ahora: ${b} m`,
  beatFoe: (n: string) => `¡Le ganas a ${n}!`, sinceBirth: (m: string, more: string) => `${m} m: ${more} más que al nacer`, awayRight: (n: string, m: string) => `${n} a ${m} m →`, awayLeft: (n: string, m: string) => `← ${n} a ${m} m`,
  // avisos
  dared: (n: string, place: string, m: string) => `${n} te reta en ${place}: ${m} m en 10 segundos.`, whatIsThis: 'Dibuja un bicho y aprenderá solo a andar.', notNow: 'Ahora no', pickMine: 'Elegir uno mío', drawFoe: 'Dibujar un rival',
  blocked: 'Aquí el navegador no deja entrenar. Prueba a abrir el juego en otra pestaña o en otro navegador.', broken: 'Hay que volver a cargar la página para seguir entrenando.', reload: 'Volver a cargar',
  growing: 'Así ha ido aprendiendo, a cámara rápida.', skip: 'Saltar', proud: (a: string, b: string, g: string) => `De ${a} a ${b} m en ${g} generaciones. ¡Que lo vea alguien!`,
  won: (n: string, m: string) => `¡Has ganado a ${n} por ${m} m!`, against: (n: string, m: string) => `Contra ${n}: ${m} m.`, missing: (n: string, m: string) => `Te faltan ${m} m para ganar a ${n}.`, keepTraining: 'Seguir entrenando', finish: 'Terminar', dropDuel: 'Dejar el reto', dareBack: 'Devolver el reto',
  adapting: 'Se está adaptando al retoque.', moreRounds: 'Dale unas rondas más.', backToOld: 'Volver al de antes', keepIt: 'Me lo quedo', resting: 'Se ha ganado un descanso: lleva mucho rato sin batir su marca.',
  // compartir y vídeo
  does: (n: string, m: string, place: string) => `${n} hace ${m} m en ${place}`, canYou: '¿Le ganas?', copied: '¡Copiado!', copyByHand: 'Cópialo a mano', filming: 'Haciendo el vídeo…', filmFailed: 'No se ha podido hacer el vídeo. Prueba otra vez.', done: '¡Listo!', justBorn: 'Recién nacido', in10: 'en 10 segundos',
  badLink: 'Ese enlace llega roto. Pide que te lo manden otra vez.', gpuLost: 'La tarjeta gráfica no responde. Cierra otras pestañas y vuelve a cargar la página.',
  noMark: 'Aún sin marca', remove: 'Borrar', sure: '¿Seguro?', erase: (n: string) => `Borrar a ${n}`, eraseSure: (n: string) => `Confirmar: borrar a ${n}`,
  ariaDraw: 'Lienzo para dibujar con el ratón o el dedo. Debajo hay bichos ya hechos.', ariaFamily: 'Carrera contra sus antepasados', ariaDerby: 'Carrera entre tus bichos', ariaRunning: (n: string) => `${n} corriendo`, ariaLearning: (n: string, place: string) => `${n} aprendiendo a andar en ${place}`,
  // anatomía
  senses: ['Ritmo A', 'Ritmo B', 'Ritmo rápido A', 'Ritmo rápido B', 'Inclinación', 'Giro', 'Apoyo detrás', 'Apoyo delante', 'Cuesta aquí', 'Cuesta delante'], body: 'Cuerpo', leg: 'Pata', neck: 'Cuello', tail: 'Cola', feeler: 'Antena', head: 'Cabeza', nape: 'Nuca',
  vertebra: (n: number) => `Vértebra ${n}`, legParts: ['Cadera', 'Rodilla', 'Tobillo'], toe: (n: number) => `Dedo ${n}`, parts: ['Base', 'Medio', 'Punta'], section: (n: number) => `Tramo ${n}`, angle: (j: string) => `Ángulo ${j}`,
  clock: 'Velocidad del ritmo', neuron: (n: number) => `Neurona ${n}`, bias: (x: string) => `${x}: tendencia propia`, toNeuron: (x: string, n: number) => `${x} → neurona ${n}`,
  sides: ['hacia atrás', 'hacia atrás y arriba', 'hacia arriba', 'hacia delante y arriba', 'hacia delante'],
  // laboratorio
  and: ' y ', testing: 'Midiendo cuánto aguanta…', endures: (n: number, of: number, was: number | null) => `Aguanta ${n} de ${of} empujones${was === null ? '' : ` (antes del retoque, ${was})`}`, unbeatable: ': no hay quien lo tumbe.', worst: (side: string) => `; lo que peor lleva es que lo empujen ${side}.`,
  theNeuron: (n: number) => `la neurona ${n}`, usedBy: (x: string) => `Lo usan sobre todo ${x}.`, hears: (x: string, y: string) => `Escucha sobre todo ${x}. Mueve ${y}.`, ordered: (x: string) => `Le dan órdenes sobre todo ${x}.`,
  measuring: 'Midiendo cuánto hace falta…', lossMore: (m: string) => `Sin esto corre ${m} m menos.`, lossLess: (m: string) => `Sin esto correría ${m} m más.`, lossNone: 'Si falta, casi no se nota.',
  racesWhole: 'Corre contra el mismo cerebro entero.', wholeBehind: (m: string) => `Ha quedado a ${m} m por detrás del cerebro entero.`, wholeAhead: (m: string) => `Ha quedado a ${m} m por delante del cerebro entero.`,
  off: 'apagado', offMore: (n: number) => `apagado, con ${n} más`, piecesOff: (n: number) => n === 1 ? '1 pieza apagada' : `${n} piezas apagadas`, reacting: 'Reaccionando al empujón', reacted: (a: string, b: string, c: string) => `Lo que más ha cambiado frente a su gemelo sin empujar: ${a}, ${b} y ${c}.`,
  links: (n: string) => `${n} conexiones`, linksHelp: 'Toca una pieza para saber qué hace, y apágala a ver qué pasa. El anillo mide los metros que se pierden sin ella.', turnOn: 'Encender', turnOff: 'Apagar', allOn: 'Encender todo',
  gait: (steps: string, air: number, lean: number) => `${steps} pasos por segundo · ${air} % del tiempo sin apoyar ninguna punta · ${lean}° de inclinación media.`,
  kinMore: (m: string, gap: boolean) => `Corre ${m} m más que ${gap ? 'el anterior del mapa' : 'su antepasado'}.`, kinLess: (m: string) => `Corre ${m} m menos: no todos los pasos son hacia delante.`, kinSame: 'Corre casi lo mismo.', kinTitle: (n: number, m: string) => `Generación ${n}: ${m} m`,
  kinRandom: 'Nació con un cerebro al azar. De aquí viene toda la familia.', kinSaved: 'Llegó sabiendo lo que aprendió otro día.', kinGap: (n: number) => `Entre los dos hubo ${n} más.`, kinCross: (a: string, b: string) => `Mezcla de dos: uno hacía ${a} m y el otro ${b}.`, kinChanged: (n: number) => `Nació con ${n} ${n === 1 ? 'gen cambiado' : 'genes cambiados'}.`,
  watchRun: 'Verlo correr', kinCount: (n: number) => n === 1 ? 'El primero de su familia' : `${n} generaciones de familia`, mutations: (n: number) => `${n} ${n === 1 ? 'mutación' : 'mutaciones'}`, crosses: (n: number) => `${n} ${n === 1 ? 'cruce' : 'cruces'}`, moves: (n: number) => `${n} ${n === 1 ? 'mudanza' : 'mudanzas'} de grupo`,
  raceKin: 'Carrera de todos', kinThinned: (n: number) => `Aquí están los ${n} que más cambiaron la marca. Toca a uno para conocerlo.`, untilNow: (x: string) => `${x} hasta el de ahora.`, tapKin: 'Toca a un antepasado para conocerlo.', backToNow: 'Volver al de ahora',
  eraVsNow: (n: number) => `Generación ${n} contra la de ahora`, ghostIsNow: 'El fantasma es el mejor de ahora.', eraBehind: (m: string) => `La de entonces se queda a ${m} m por detrás.`, eraAhead: (m: string) => `La de entonces se queda a ${m} m por delante.`, bestOf: (n: number) => `El mejor de la generación ${n}`, did: (m: string) => `Hacía ${m} m en 10 segundos.`,
  genes: (n: number) => `${n} genes`, genesHelp: (p: number) => `El mejor conserva ${p} % de los del primer intento. Cada cuadro es uno. Toca la curva para volver a ver a un campeón antiguo.`,
  feels: 'Siente', thinks: 'Piensa', does2: 'Mueve', groups: ['Ritmo', 'Equilibrio', 'Apoyos', 'Cuesta', 'Ángulos'], whiteLine: 'Blanco: lo que haría la cadera sin el empujón.', stepsHelp: 'Líneas: fuerza de cada músculo. Banda: la punta toca el suelo.', now: 'ahora', aPush: 'empujón',
  ago: (limb: string, s: string) => `${limb}, hace ${s} s`, touching: 'Tocando el suelo', inAir: 'En el aire', dots: 'Cada punto, un intento. La línea, el que va ganando.', genLow: (n: number) => `generación ${n}`, weight: (v: string) => `Peso: ${v}`, winning: (m: string) => `Va ganando: ${m} m`, typical: (m: string) => `Intento típico: ${m} m`,
  origin: 'Origen', mutation: 'Mutación', cross: 'Cruce de dos', group: (n: number) => `Grupo ${n}`, groupShort: (n: number) => `Gr. ${n}`, genShort: 'gen.',
};
export type Texts = typeof es;
const en: Texts = {
  locale: 'en-US', comma: '.',
  tagline: 'Draw a creature and watch it learn to walk.', canvas: 'Drawing canvas', color: 'Color', undo: 'Undo', clear: 'Clear', joints: 'Move joints', alive: 'Bring it to life!',
  beforeBirth: 'Before it hatches', whatName: "What's its name?", otherName: 'Another name', whereLearn: 'Where will it learn?', back: 'Back', toRace: 'Start running',
  inside: 'Look inside', world: 'World', retouch: 'Tweak', share: 'Share', mine: 'My creatures', options: 'Options', ranking: 'Ranking', exit: 'Exit', again: 'Run again',
  lab: 'Lab', brain: 'Brain', muscles: 'Muscles', evolution: 'Evolution', family: 'Family', xray: 'X-ray', close: 'Close', chart: 'Live chart. The explanation is below.',
  clones: 'Clones', ghost: 'Ghost', slow: 'Slow motion', sound: 'Sound', push: 'Push', nextRound: 'Next round', language: 'Español',
  raceAll: 'Race them all', drawAnother: 'Draw another', shareHelp: 'Whoever opens this link will watch your creature run, then draw one to beat it.', shareLink: 'Challenge link',
  shareLocal: "This link won't open for anyone else yet: the site isn't published.", film: 'Make a video', send: 'Send', copy: 'Copy link', download: 'Download',
  noWebgl: "Your browser can't draw this: it needs WebGL2. Try updating it or turning on graphics acceleration.",
  draw: 'Draw a creature', drawRival: n => `Draw a rival for ${n}`, run: 'Go run!',
  hintStart: 'A circle is a body. Lines are legs.', hintLegs: "Give it some legs, or it won't get anywhere.", hintMany: 'Too many pieces. Undo a few.', hintSmall: 'Make it a bit bigger.',
  hintNew: n => `New body: it will learn from scratch. ${n} stays saved.`, hintTweakKnown: "Drag the dots. It won't forget what it knows.", hintTweak: 'Drag the dots to place bones and knees.',
  hintKnown: 'Move its joints or give it more legs.', hintSimple: 'Ready to live. With this many pieces, legs have no knees.', hintReady: 'Ready to live. Add more legs if you like.',
  examples: { Perro: 'Dog', Pollo: 'Chicken', Araña: 'Spider', Gusano: 'Worm' },
  skins: { menta: 'Mint', lima: 'Lime', limon: 'Lemon', mandarina: 'Tangerine', uva: 'Grape', cielo: 'Sky' },
  names: ['Thunder', 'Bob', 'Mr. Legs', 'Nugget', 'Turbo', 'Kevin', 'Beast', 'Noodle', 'Slowpoke', 'Slipper', 'Bolt', 'Gumdrop', 'Sir Trips', 'Sparky', 'Meatball', 'Tornado', 'Sock', 'Wobbles', 'Stilts', 'Pickle'], unnamed: 'Nameless',
  worlds: { llano: 'Plains', montana: 'Mountain', hielo: 'Ice', luna: 'Moon' }, about: { llano: 'Start here', montana: 'Serious slopes', hielo: 'Very slippery', luna: 'Huge jumps' },
  place: { llano: 'the Plains', montana: 'the Mountain', hielo: 'the Ice', luna: 'the Moon' },
  gen: n => `Generation ${n}`, tries: n => `${n} attempts`, gensTrained: n => `Trained for ${n} generations`, hatching: 'Hatching…', best: m => `Best ${m} m`, began: m => `Started at ${m} m`,
  cantSave: "This browser won't let me save. Close the tab and it's gone.", pullHint: 'Drag it to push it', noPushTrial: 'No pushing during experiments',
  newborn: "Just born. Doesn't even know it has legs.", knew: 'Trying what it already knew', resume: 'Where were we?', resumeBest: m => `Its best: ${m} m. Let's beat it!`, tryRetouch: "Let's see how the tweak does", newFamily: 'A new family takes the lead!',
  brainTrial: 'Altered brain vs. whole brain', ranLike: n => `How it ran in generation ${n}`, newRecord: 'New record!', record: 'record', firstTry: 'first try', noPush: 'not pushed', wholeBrain: 'whole brain', nowOne: 'current best', oldBody: 'before the tweak',
  tie: 'Tied with the old one.', ahead: m => `${m} m ahead of the old one.`, behind: m => `${m} m short of the old one.`,
  cantGetUp: "Can't get back up yet", staysDown: "It's not getting up", unmoved: "Didn't even flinch!", recovered: s => `Recovered in ${s} s!`, pushVoid: "Pushed runs don't count",
  pushCost: m => `That cost it ${m} m. Doesn't count`, pushGift: m => `That gave it ${m} m. Doesn't count`, versusWhole: (a, b) => `${a} m. Whole brain: ${b} m`, versusNow: (a, b) => `${a} m. Current best: ${b} m`,
  beatFoe: n => `You beat ${n}!`, sinceBirth: (m, more) => `${m} m: ${more} more than at birth`, awayRight: (n, m) => `${n}, ${m} m ahead →`, awayLeft: (n, m) => `← ${n}, ${m} m behind`,
  dared: (n, place, m) => `${n} challenges you on ${place}: ${m} m in 10 seconds.`, whatIsThis: 'Draw a creature and it will teach itself to walk.', notNow: 'Not now', pickMine: 'Use one of mine', drawFoe: 'Draw a rival',
  blocked: "The browser won't allow training here. Try opening the game in another tab or browser.", broken: 'Reload the page to keep training.', reload: 'Reload',
  growing: 'How it has been learning, sped up.', skip: 'Skip', proud: (a, b, g) => `From ${a} to ${b} m in ${g} generations. Show someone!`,
  won: (n, m) => `You beat ${n} by ${m} m!`, against: (n, m) => `Against ${n}: ${m} m.`, missing: (n, m) => `${m} m to go to beat ${n}.`, keepTraining: 'Keep training', finish: 'Finish', dropDuel: 'Drop the challenge', dareBack: 'Challenge back',
  adapting: 'Getting used to the tweak.', moreRounds: 'Give it a few more rounds.', backToOld: 'Go back to the old one', keepIt: 'Keep it', resting: "It has earned a rest: no new record in a long while.",
  does: (n, m, place) => `${n} runs ${m} m on ${place}`, canYou: 'Can you beat it?', copied: 'Copied!', copyByHand: 'Copy it by hand', filming: 'Making the video…', filmFailed: "Couldn't make the video. Try again.", done: 'Done!', justBorn: 'Newborn', in10: 'in 10 seconds',
  badLink: 'That link arrived broken. Ask them to send it again.', gpuLost: "The graphics card isn't responding. Close other tabs and reload the page.",
  noMark: 'No record yet', remove: 'Delete', sure: 'Sure?', erase: n => `Delete ${n}`, eraseSure: n => `Confirm: delete ${n}`,
  ariaDraw: 'Canvas to draw on with a mouse or finger. Ready-made creatures are below.', ariaFamily: 'Race against its ancestors', ariaDerby: 'Race between your creatures', ariaRunning: n => `${n} running`, ariaLearning: (n, place) => `${n} learning to walk on ${place}`,
  senses: ['Rhythm A', 'Rhythm B', 'Fast rhythm A', 'Fast rhythm B', 'Tilt', 'Spin', 'Rear contact', 'Front contact', 'Slope here', 'Slope ahead'], body: 'Body', leg: 'Leg', neck: 'Neck', tail: 'Tail', feeler: 'Antenna', head: 'Head', nape: 'Nape',
  vertebra: n => `Vertebra ${n}`, legParts: ['Hip', 'Knee', 'Ankle'], toe: n => `Toe ${n}`, parts: ['Base', 'Middle', 'Tip'], section: n => `Section ${n}`, angle: j => `Angle of ${j}`,
  clock: 'Rhythm speed', neuron: n => `Neuron ${n}`, bias: x => `${x}: own bias`, toNeuron: (x, n) => `${x} → neuron ${n}`,
  sides: ['backwards', 'up and backwards', 'upwards', 'up and forwards', 'forwards'],
  and: ' and ', testing: 'Measuring how tough it is…', endures: (n, of, was) => `Survives ${n} of ${of} pushes${was === null ? '' : ` (${was} before the tweak)`}`, unbeatable: ': nothing knocks it down.', worst: side => `; its weak spot is being pushed ${side}.`,
  theNeuron: n => `neuron ${n}`, usedBy: x => `Mostly used by ${x}.`, hears: (x, y) => `Mostly listens to ${x}. Moves ${y}.`, ordered: x => `Mostly takes orders from ${x}.`,
  measuring: 'Measuring how much it matters…', lossMore: m => `Without it, it runs ${m} m less.`, lossLess: m => `Without it, it would run ${m} m more.`, lossNone: 'Barely noticeable if missing.',
  racesWhole: 'Racing against the same brain, whole.', wholeBehind: m => `Finished ${m} m behind the whole brain.`, wholeAhead: m => `Finished ${m} m ahead of the whole brain.`,
  off: 'off', offMore: n => `off, plus ${n} more`, piecesOff: n => n === 1 ? '1 piece off' : `${n} pieces off`, reacting: 'Reacting to the push', reacted: (a, b, c) => `What changed most compared with its unpushed twin: ${a}, ${b} and ${c}.`,
  links: n => `${n} connections`, linksHelp: 'Tap a piece to see what it does, then turn it off to see what happens. The ring shows the meters lost without it.', turnOn: 'Turn on', turnOff: 'Turn off', allOn: 'Turn everything on',
  gait: (steps, air, lean) => `${steps} steps per second · ${air}% of the time with no foot down · ${lean}° average tilt.`,
  kinMore: (m, gap) => `Runs ${m} m more than ${gap ? 'the previous one shown' : 'its ancestor'}.`, kinLess: m => `Runs ${m} m less: not every step is a step forward.`, kinSame: 'Runs about the same.', kinTitle: (n, m) => `Generation ${n}: ${m} m`,
  kinRandom: 'Born with a random brain. The whole family comes from here.', kinSaved: 'Arrived knowing what it learned another day.', kinGap: n => `There were ${n} more in between.`, kinCross: (a, b) => `A mix of two: one ran ${a} m and the other ${b}.`, kinChanged: n => `Born with ${n} changed ${n === 1 ? 'gene' : 'genes'}.`,
  watchRun: 'Watch it run', kinCount: n => n === 1 ? 'The first of its family' : `${n} generations of family`, mutations: n => `${n} ${n === 1 ? 'mutation' : 'mutations'}`, crosses: n => `${n} ${n === 1 ? 'crossover' : 'crossovers'}`, moves: n => `${n} group ${n === 1 ? 'move' : 'moves'}`,
  raceKin: 'Race them all', kinThinned: n => `These are the ${n} that changed the record most. Tap one to meet it.`, untilNow: x => `${x} up to the current one.`, tapKin: 'Tap an ancestor to meet it.', backToNow: 'Back to the current one',
  eraVsNow: n => `Generation ${n} vs. now`, ghostIsNow: 'The ghost is the current best.', eraBehind: m => `The old one finishes ${m} m behind.`, eraAhead: m => `The old one finishes ${m} m ahead.`, bestOf: n => `Best of generation ${n}`, did: m => `It ran ${m} m in 10 seconds.`,
  genes: n => `${n} genes`, genesHelp: p => `The best one keeps ${p}% of the genes from the first try. Each square is one. Tap the curve to watch an old champion again.`,
  feels: 'Feels', thinks: 'Thinks', does2: 'Moves', groups: ['Rhythm', 'Balance', 'Contact', 'Slope', 'Angles'], whiteLine: 'White: what the hip would do without the push.', stepsHelp: 'Lines: force of each muscle. Band: the tip touches the ground.', now: 'now', aPush: 'push',
  ago: (limb, s) => `${limb}, ${s} s ago`, touching: 'Touching the ground', inAir: 'In the air', dots: 'Each dot is an attempt. The line is the current leader.', genLow: n => `generation ${n}`, weight: v => `Weight: ${v}`, winning: m => `Leading: ${m} m`, typical: m => `Typical attempt: ${m} m`,
  origin: 'Origin', mutation: 'Mutation', cross: 'Crossover', group: n => `Group ${n}`, groupShort: n => `Gr. ${n}`, genShort: 'gen.',
};

export type Lang = 'es' | 'en';
export const TEXTS: Record<Lang, Texts> = { es, en };
/** Lo elegido a mano manda; si no, español para quien lo tenga como primer idioma y, para el resto, inglés. */
export const pick = (saved: string | null, languages: readonly string[]): Lang => saved === 'es' || saved === 'en' ? saved : /^es\b/i.test(languages[0] ?? '') ? 'es' : 'en';
const KEY = 'bicho:lang';
function detect(): Lang {
  if (typeof document === 'undefined') return 'es'; // tests y workers: no enseñan texto a nadie
  let saved: string | null = null; try { saved = localStorage.getItem(KEY); } catch { /* sin almacenamiento */ }
  return pick(saved, navigator.languages ?? [navigator.language]);
}
export const lang = detect(), T = TEXTS[lang];
/** Guarda el otro idioma. Devuelve false si el navegador no deja. */
export function swap(): boolean { try { localStorage.setItem(KEY, lang === 'es' ? 'en' : 'es'); return true; } catch { return false; } }
export const count = (n: number) => n.toLocaleString(T.locale);
export const decimal = (v: number, digits = 1) => v.toFixed(digits).replace('.', T.comma);
/** Rellena los textos fijos de la página: `data-t` es el contenido y `data-label`, el nombre para lectores de pantalla. */
export function translate() {
  document.documentElement.lang = lang; const text = (k: string | undefined) => T[k as keyof Texts] as string;
  for (const e of document.querySelectorAll<HTMLElement>('[data-t]')) e.textContent = text(e.dataset.t);
  for (const e of document.querySelectorAll<HTMLElement>('[data-label]')) e.setAttribute('aria-label', text(e.dataset.label));
}
