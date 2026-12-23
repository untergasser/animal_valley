/*
 * Languages: English is in index.html and valley.js, the others are here.
 *
 * A new language needs an entry in LANGUAGES, in TRANSLATIONS and in the list in index.html.
 * The page loads this file first, so that nobody sees it in the wrong language.
 */
'use strict';

const LANGUAGES = {                 // lang: for screen readers and fonts, numbers: format
  de: { lang: 'de', numbers: 'de-DE' },
  en: { lang: 'en', numbers: 'en-GB' },
  es: { lang: 'es', numbers: 'es-ES' },
  fr: { lang: 'fr', numbers: 'fr-FR' },
  zh: { lang: 'zh-Hans', numbers: 'zh-CN' },
};
const FALLBACK_LANGUAGE = 'en';     // if the browser names none of these languages
let language = FALLBACK_LANGUAGE;

// The key is the English text. Words in braces like {number} are replaced by the script.
const TRANSLATIONS = {
  de: {
    // Page
    'Hare and Lynx': 'Hase und Luchs',
    'The valley is being built …': 'Das Tal wird aufgebaut …',
    'This device does not support WebGL. The 3D view needs it.':
      'Dieses Gerät zeigt kein WebGL. Die 3D-Ansicht braucht es.',
    '3D view of the valley. Drag to turn it, use two fingers to move and zoom.':
      '3D-Ansicht des Tals. Ziehen dreht, zwei Finger verschieben und zoomen.',
    // Numbers of animals
    '{time} minutes': '{time} Minuten',
    'Hares': 'Hasen',
    'Lynxes': 'Luchse',
    '{young} young, {pregnant} pregnant': '{young} jung, {pregnant} trächtig',
    'The hares died out after {time} minutes.': 'Die Hasen sind nach {time} Minuten ausgestorben.',
    'The lynxes died out after {time} minutes.':
      'Die Luchse sind nach {time} Minuten ausgestorben.',
    // Toolbar
    'Controls': 'Steuerung',
    'Playback': 'Wiedergabe',
    'Start': 'Start',
    'Pause': 'Pause',
    'Reset everything': 'Alles zurücksetzen',
    'Reset everything?': 'Alles zurücksetzen?',
    'Animals, curves and settings return to the start.':
      'Tiere, Kurven und Einstellungen kehren an den Anfang zurück.',
    'Cancel': 'Abbrechen',
    'Reset': 'Zurücksetzen',
    'Speed': 'Tempo',
    '{number} times as fast': '{number}-mal so schnell',
    'Thunderstorm: lightning kills half of all hares and half of all lynxes':
      'Gewitter: Blitze töten die Hälfte der Hasen und die Hälfte der Luchse',
    'Thunderstorm': 'Gewitter',
    'Curves': 'Kurven',
    'Background': 'Hintergrund',
    'Tutorial': 'Tutorial',
    'Legal notice': 'Impressum',
    'Privacy': 'Datenschutz',
    // Buttons that move the view
    'Moving the view': 'Ansicht bewegen',
    'Forward': 'Vor',
    'Back': 'Zurück',
    'Turn left': 'Nach links drehen',
    'Turn right': 'Nach rechts drehen',
    'Zoom in': 'Näher heran',
    'Zoom out': 'Weiter weg',
    // Curves
    'Measured curves': 'Gemessene Kurven',
    'Measured numbers of hares and lynxes': 'Gemessene Zahl der Hasen und Luchse',
    'Time course': 'Verlauf',
    'Phase diagram': 'Phasendiagramm',
    'Copy the readings': 'Messwerte kopieren',
    'Copied': 'Kopiert',
    'Copying is not allowed': 'Kopieren nicht erlaubt',
    'Tap the curve to read it.': 'Zum Ablesen auf die Kurve tippen.',
    '{time} minutes: {hares} hares, {lynxes} lynxes':
      '{time} Minuten: {hares} Hasen, {lynxes} Luchse',
    'The dot is now, the strong line shows the last 6 minutes.':
      'Der Punkt ist jetzt, die kräftige Linie zeigt die letzten 6 Minuten.',
    '{number} min': '{number} min',
    'Time in s': 'Zeit in s',
    // Settings
    'Settings': 'Einstellungen',
    'Version': 'Version',
    'Language': 'Sprache',
    'Close': 'Schließen',
    'General': 'Allgemein',
    'Interventions': 'Eingriffe',
    'Test': 'Test',
    'Buttons and keys': 'Knöpfe und Tasten',
    'Start and pause': 'Start und Pause',
    'Thunderstorm, kills half of all animals': 'Gewitter, tötet die Hälfte aller Tiere',
    'Show or hide the curves': 'Kurven ein- und ausblenden',
    'Show or hide the settings': 'Einstellungen ein- und ausblenden',
    'Forward and back': 'Vor und zurück',
    'Turn left and right': 'Nach links und rechts drehen',
    'Zoom in and out': 'Näher heran und weiter weg',
    'Show or hide all windows': 'Alle Fenster ein- und ausblenden',
    'The arrows, + and − are also buttons at the bottom right.':
      'Pfeile, + und − gibt es auch als Knöpfe unten rechts.',
    'Hare': 'Hase',
    'Lynx': 'Luchs',
    'Valley': 'Tal',
    'After a restart': 'Beim Neustart',
    'Young per litter, at most': 'Junge pro Wurf, höchstens',
    'The better she has eaten, the more': 'Je besser sie gefressen hat, desto mehr',
    'Sees a mate up to': 'Sieht Partner bis',
    'Sees hares up to': 'Sieht Hasen bis',
    'As far as it runs in this time': 'So weit, wie er in dieser Zeit läuft',
    'Starves without grass after': 'Verhungert ohne Gras nach',
    'Starves without hares after': 'Verhungert ohne Hasen nach',
    'Eaten grass grows again in': 'Gefressenes Gras wächst nach in',
    'Hiding places in one bush': 'Verstecke in einem Busch',
    'So many hares can hide in it at the same time':
      'So viele Hasen können sich gleichzeitig darin verstecken',
    'no limit': 'unbegrenzt',
    '({value})': '({value})',
    'Intervention: trapping': 'Eingriff: Fallenjagd',
    'Affects hares and lynxes equally': 'Trifft Hasen und Luchse gleich stark',
    'Immigrants over the pass': 'Einwanderer über den Pass',
    'For each species': 'Je Tierart',
    'Dead animals and skeletons stay for': 'Tote Tiere und Skelette bleiben',
    'Hares at the start': 'Hasen am Anfang',
    'Lynxes at the start': 'Luchse am Anfang',
    'Bushes to hide in': 'Büsche als Versteck',
    '{number} s': '{number} s',
    '{number} per minute': '{number} pro Minute',
    'Restart': 'Neu starten',
    'Another random run': 'Anderer Zufall',
    'Default values': 'Standardwerte',
    // Hunting mode
    'Shot: hares {hares}, lynxes {lynxes}': 'Erlegt: Hasen {hares}, Luchse {lynxes}',
    'Hunting': 'Jagd',
    'Hunting mode': 'Jagdmodus',
    'Tap an animal to shoot it': 'Ein Tier antippen, um es zu erlegen',
    'Hunters shoot hares': 'Jäger erlegen Hasen',
    'Hunters shoot lynxes': 'Jäger erlegen Luchse',
    // God mode
    'God mode': 'Gott-Modus',
    'Minus: lightning strikes so many animals, without rain.':
      'Minus: So viele Tiere trifft der Blitz, ohne Regen.',
    'Plus: so many animals rise out of the ground anywhere on the meadow.':
      'Plus: So viele Tiere erheben sich irgendwo auf der Wiese aus dem Boden.',
    'Lightning strikes so many hares': 'So viele Hasen trifft der Blitz',
    'So many hares rise out of the ground': 'So viele Hasen erheben sich aus dem Boden',
    'Lightning strikes so many lynxes': 'So viele Luchse trifft der Blitz',
    'So many lynxes rise out of the ground': 'So viele Luchse erheben sich aus dem Boden',
    // Device test
    'Device test': 'Gerätetest',
    'Measures how fast the graphics are and how many animals this device shows smoothly.':
      'Misst, wie schnell die Grafik ist und wie viele Tiere dieses Gerät flüssig zeigt.',
    'Takes about half a minute.': 'Dauert etwa eine halbe Minute.',
    'First close other programs and, on an iPad, switch off Low Power Mode.':
      'Vorher andere Programme schließen und auf dem iPad den Stromsparmodus ausschalten.',
    'Start the test': 'Test starten',
    'Measuring the graphics …': 'Messe die Grafik …',
    'Testing {number} animals …': 'Teste {number} Tiere …',
    'Graphics: about {number} frames/s at {width} × {height} pixels.':
      'Grafik: etwa {number} Bilder/s bei {width} × {height} Pixeln.',
    'Smooth up to about {smooth} animals.': 'Flüssig bis etwa {smooth} Tiere.',
    'Usable up to about {usable} animals.': 'Brauchbar bis etwa {usable} Tiere.',
    'Even {number} animals are smooth on this device.':
      'Selbst {number} Tiere zeigt dieses Gerät flüssig.',
    'Even {number} animals are not smooth on this device.':
      'Schon {number} Tiere ruckeln auf diesem Gerät.',
    'Animals': 'Tiere',
    'Frames/s': 'Bilder/s',
    'Computing time per frame': 'Rechenzeit je Bild',
  },

  es: {
    'Hare and Lynx': 'Liebre y lince',
    'The valley is being built …': 'Se está creando el valle…',
    'This device does not support WebGL. The 3D view needs it.':
      'Este dispositivo no admite WebGL. La vista 3D lo necesita.',
    '3D view of the valley. Drag to turn it, use two fingers to move and zoom.':
      'Vista 3D del valle. Arrastrar para girarla, usar dos dedos para moverla y ampliarla.',
    '{time} minutes': '{time} minutos',
    'Hares': 'Liebres',
    'Lynxes': 'Linces',
    '{young} young, {pregnant} pregnant': 'crías:\u00a0{young}, preñadas:\u00a0{pregnant}',
    'The hares died out after {time} minutes.':
      'Las liebres se extinguieron después de {time} minutos.',
    'The lynxes died out after {time} minutes.':
      'Los linces se extinguieron después de {time} minutos.',
    'Controls': 'Controles',
    'Playback': 'Reproducción',
    'Start': 'Iniciar',
    'Pause': 'Pausa',
    'Reset everything': 'Restablecer todo',
    'Reset everything?': '¿Restablecer todo?',
    'Animals, curves and settings return to the start.':
      'Los animales, las curvas y los ajustes vuelven al inicio.',
    'Cancel': 'Cancelar',
    'Reset': 'Restablecer',
    'Speed': 'Velocidad',
    '{number} times as fast': '{number} veces más rápido',
    'Thunderstorm: lightning kills half of all hares and half of all lynxes':
      'Tormenta: los rayos matan a la mitad de las liebres y a la mitad de los linces',
    'Thunderstorm': 'Tormenta',
    'Curves': 'Curvas',
    'Background': 'Fundamentos',
    'Tutorial': 'Tutorial',
    'Legal notice': 'Aviso legal',
    'Privacy': 'Privacidad',
    'Moving the view': 'Mover la vista',
    'Forward': 'Adelante',
    'Back': 'Atrás',
    'Turn left': 'Girar a la izquierda',
    'Turn right': 'Girar a la derecha',
    'Zoom in': 'Acercar',
    'Zoom out': 'Alejar',
    'Measured curves': 'Curvas medidas',
    'Measured numbers of hares and lynxes': 'Número medido de liebres y linces',
    'Time course': 'Evolución',
    'Phase diagram': 'Diagrama de fases',
    'Copy the readings': 'Copiar mediciones',
    'Copied': 'Copiado',
    'Copying is not allowed': 'Copia no permitida',
    'Tap the curve to read it.': 'Tocar la curva para leer los valores.',
    '{time} minutes: {hares} hares, {lynxes} lynxes':
      '{time} minutos: {hares} liebres, {lynxes} linces',
    'The dot is now, the strong line shows the last 6 minutes.':
      'El punto es ahora; la línea intensa muestra los últimos 6 minutos.',
    '{number} min': '{number} min',
    'Time in s': 'Tiempo en s',
    'Settings': 'Ajustes',
    'Version': 'Versión',
    'Language': 'Idioma',
    'Close': 'Cerrar',
    'General': 'General',
    'Interventions': 'Intervenciones',
    'Test': 'Prueba',
    'Buttons and keys': 'Botones y teclas',
    'Start and pause': 'Iniciar y pausar',
    'Thunderstorm, kills half of all animals': 'Tormenta, mata a la mitad de los animales',
    'Show or hide the curves': 'Mostrar u ocultar las curvas',
    'Show or hide the settings': 'Mostrar u ocultar los ajustes',
    'Forward and back': 'Adelante y atrás',
    'Turn left and right': 'Girar a la izquierda y a la derecha',
    'Zoom in and out': 'Acercar y alejar',
    'Show or hide all windows': 'Mostrar u ocultar todas las ventanas',
    'The arrows, + and − are also buttons at the bottom right.':
      'Las flechas, + y − también son botones abajo a la derecha.',
    'Hare': 'Liebre',
    'Lynx': 'Lince',
    'Valley': 'Valle',
    'After a restart': 'Al reiniciar',
    'Young per litter, at most': 'Crías por camada, como máximo',
    'The better she has eaten, the more': 'Cuanto mejor ha comido, más crías',
    'Sees a mate up to': 'Ve parejas hasta',
    'Sees hares up to': 'Ve liebres hasta',
    'As far as it runs in this time': 'Tan lejos como corre en ese tiempo',
    'Starves without grass after': 'Muere de hambre sin hierba tras',
    'Starves without hares after': 'Muere de hambre sin liebres tras',
    'Eaten grass grows again in': 'La hierba comida vuelve a crecer en',
    'Hiding places in one bush': 'Escondites en un arbusto',
    'So many hares can hide in it at the same time':
      'Tantas liebres pueden esconderse en él a la vez',
    'no limit': 'sin límite',
    '({value})': '({value})',
    'Intervention: trapping': 'Intervención: caza con trampas',
    'Affects hares and lynxes equally': 'Afecta por igual a liebres y linces',
    'Immigrants over the pass': 'Inmigrantes por el paso de montaña',
    'For each species': 'Por especie',
    'Dead animals and skeletons stay for': 'Animales muertos y esqueletos permanecen',
    'Hares at the start': 'Liebres al inicio',
    'Lynxes at the start': 'Linces al inicio',
    'Bushes to hide in': 'Arbustos como escondite',
    '{number} s': '{number} s',
    '{number} per minute': '{number} por minuto',
    'Restart': 'Reiniciar',
    'Another random run': 'Otra serie al azar',
    'Default values': 'Valores predeterminados',
    'Shot: hares {hares}, lynxes {lynxes}': 'Abatidos: liebres {hares}, linces {lynxes}',
    'Hunting': 'Caza',
    'Hunting mode': 'Modo de caza',
    'Tap an animal to shoot it': 'Tocar un animal para abatirlo',
    'Hunters shoot hares': 'Cazadores abaten liebres',
    'Hunters shoot lynxes': 'Cazadores abaten linces',
    // God mode
    'God mode': 'Modo dios',
    'Minus: lightning strikes so many animals, without rain.':
      'Menos: un rayo alcanza a tantos animales, sin lluvia.',
    'Plus: so many animals rise out of the ground anywhere on the meadow.':
      'Más: tantos animales surgen del suelo en cualquier lugar de la pradera.',
    'Lightning strikes so many hares': 'Un rayo alcanza a tantas liebres',
    'So many hares rise out of the ground': 'Tantas liebres surgen del suelo',
    'Lightning strikes so many lynxes': 'Un rayo alcanza a tantos linces',
    'So many lynxes rise out of the ground': 'Tantos linces surgen del suelo',
    'Device test': 'Prueba del dispositivo',
    'Measures how fast the graphics are and how many animals this device shows smoothly.':
      'Mide la velocidad de los gráficos y cuántos animales muestra este dispositivo con fluidez.',
    'Takes about half a minute.': 'Dura aproximadamente medio minuto.',
    'First close other programs and, on an iPad, switch off Low Power Mode.':
      'Cerrar antes otros programas y, en un iPad, desactivar el modo de bajo consumo.',
    'Start the test': 'Iniciar la prueba',
    'Measuring the graphics …': 'Midiendo los gráficos…',
    'Testing {number} animals …': 'Probando {number} animales…',
    'Graphics: about {number} frames/s at {width} × {height} pixels.':
      'Gráficos: unos {number} fotogramas/s con {width} × {height} píxeles.',
    'Smooth up to about {smooth} animals.': 'Fluido hasta unos {smooth} animales.',
    'Usable up to about {usable} animals.': 'Aceptable hasta unos {usable} animales.',
    'Even {number} animals are smooth on this device.':
      'Este dispositivo muestra con fluidez incluso {number} animales.',
    'Even {number} animals are not smooth on this device.':
      'Este dispositivo ya va a tirones con {number} animales.',
    'Animals': 'Animales',
    'Frames/s': 'Fotogramas/s',
    'Computing time per frame': 'Tiempo de cálculo por fotograma',
  },

  fr: {
    'Hare and Lynx': 'Lièvre et lynx',
    'The valley is being built …': 'La vallée se construit…',
    'This device does not support WebGL. The 3D view needs it.':
      'Cet appareil ne prend pas en charge WebGL. La vue 3D en a besoin.',
    '3D view of the valley. Drag to turn it, use two fingers to move and zoom.':
      'Vue 3D de la vallée. Glisser pour la tourner, deux doigts pour la déplacer et zoomer.',
    '{time} minutes': '{time} minutes',
    'Hares': 'Lièvres',
    'Lynxes': 'Lynx',
    '{young} young, {pregnant} pregnant':
      'jeunes\u00a0:\u00a0{young}, gestantes\u00a0:\u00a0{pregnant}',
    'The hares died out after {time} minutes.':
      'Les lièvres ont disparu au bout de {time} minutes.',
    'The lynxes died out after {time} minutes.':
      'Les lynx ont disparu au bout de {time} minutes.',
    'Controls': 'Commandes',
    'Playback': 'Lecture',
    'Start': 'Démarrer',
    'Pause': 'Pause',
    'Reset everything': 'Tout réinitialiser',
    'Reset everything?': 'Tout réinitialiser\u00a0?',
    'Animals, curves and settings return to the start.':
      'Animaux, courbes et réglages reviennent au départ.',
    'Cancel': 'Annuler',
    'Reset': 'Réinitialiser',
    'Speed': 'Vitesse',
    '{number} times as fast': '{number} fois plus vite',
    'Thunderstorm: lightning kills half of all hares and half of all lynxes':
      'Orage\u00a0: la foudre tue la moitié des lièvres et la moitié des lynx',
    'Thunderstorm': 'Orage',
    'Curves': 'Courbes',
    'Background': 'Contexte',
    'Tutorial': 'Tutoriel',
    'Legal notice': 'Mentions légales',
    'Privacy': 'Confidentialité',
    'Moving the view': 'Déplacer la vue',
    'Forward': 'Avancer',
    'Back': 'Reculer',
    'Turn left': 'Tourner à gauche',
    'Turn right': 'Tourner à droite',
    'Zoom in': 'Rapprocher',
    'Zoom out': 'Éloigner',
    'Measured curves': 'Courbes mesurées',
    'Measured numbers of hares and lynxes': 'Nombre mesuré de lièvres et de lynx',
    'Time course': 'Évolution',
    'Phase diagram': 'Portrait de phase',
    'Copy the readings': 'Copier les mesures',
    'Copied': 'Copié',
    'Copying is not allowed': 'Copie non autorisée',
    'Tap the curve to read it.': 'Toucher la courbe pour lire les valeurs.',
    '{time} minutes: {hares} hares, {lynxes} lynxes':
      '{time} minutes\u00a0: {hares} lièvres, {lynxes} lynx',
    'The dot is now, the strong line shows the last 6 minutes.':
      'Le point est maintenant, le trait soutenu montre les 6 dernières minutes.',
    '{number} min': '{number} min',
    'Time in s': 'Temps en s',
    'Settings': 'Réglages',
    'Version': 'Version',
    'Language': 'Langue',
    'Close': 'Fermer',
    'General': 'Général',
    'Interventions': 'Interventions',
    'Test': 'Test',
    'Buttons and keys': 'Boutons et touches',
    'Start and pause': 'Démarrer et mettre en pause',
    'Thunderstorm, kills half of all animals': 'Orage, tue la moitié des animaux',
    'Show or hide the curves': 'Afficher ou masquer les courbes',
    'Show or hide the settings': 'Afficher ou masquer les réglages',
    'Forward and back': 'Avancer et reculer',
    'Turn left and right': 'Tourner à gauche et à droite',
    'Zoom in and out': 'Rapprocher et éloigner',
    'Show or hide all windows': 'Afficher ou masquer toutes les fenêtres',
    'The arrows, + and − are also buttons at the bottom right.':
      'Les flèches, + et − sont aussi des boutons en bas à droite.',
    'Hare': 'Lièvre',
    'Lynx': 'Lynx',
    'Valley': 'Vallée',
    'After a restart': 'Au redémarrage',
    'Young per litter, at most': 'Petits par portée, au maximum',
    'The better she has eaten, the more': 'Mieux elle a mangé, plus elle en a',
    'Sees a mate up to': 'Voit un partenaire jusqu’à',
    'Sees hares up to': 'Voit les lièvres jusqu’à',
    'As far as it runs in this time': 'Aussi loin qu’il court pendant ce temps',
    'Starves without grass after': 'Meurt de faim sans herbe après',
    'Starves without hares after': 'Meurt de faim sans lièvre après',
    'Eaten grass grows again in': 'L’herbe broutée repousse en',
    'Hiding places in one bush': 'Cachettes dans un buisson',
    'So many hares can hide in it at the same time':
      'Autant de lièvres peuvent s’y cacher en même temps',
    'no limit': 'sans limite',
    '({value})': '({value})',
    'Intervention: trapping': 'Intervention\u00a0: piégeage',
    'Affects hares and lynxes equally': 'Touche autant les lièvres que les lynx',
    'Immigrants over the pass': 'Immigrants par le col',
    'For each species': 'Par espèce',
    'Dead animals and skeletons stay for': 'Animaux morts et squelettes restent',
    'Hares at the start': 'Lièvres au début',
    'Lynxes at the start': 'Lynx au début',
    'Bushes to hide in': 'Buissons pour se cacher',
    '{number} s': '{number} s',
    '{number} per minute': '{number} par minute',
    'Restart': 'Redémarrer',
    'Another random run': 'Autre tirage au hasard',
    'Default values': 'Valeurs par défaut',
    'Shot: hares {hares}, lynxes {lynxes}': 'Abattus\u00a0: lièvres {hares}, lynx {lynxes}',
    'Hunting': 'Chasse',
    'Hunting mode': 'Mode chasse',
    'Tap an animal to shoot it': 'Toucher un animal pour l’abattre',
    'Hunters shoot hares': 'Des chasseurs abattent des lièvres',
    'Hunters shoot lynxes': 'Des chasseurs abattent des lynx',
    // God mode
    'God mode': 'Mode dieu',
    'Minus: lightning strikes so many animals, without rain.':
      'Moins\u00a0: la foudre frappe autant d’animaux, sans pluie.',
    'Plus: so many animals rise out of the ground anywhere on the meadow.':
      'Plus\u00a0: autant d’animaux sortent du sol n’importe où dans la prairie.',
    'Lightning strikes so many hares': 'La foudre frappe autant de lièvres',
    'So many hares rise out of the ground': 'Autant de lièvres sortent du sol',
    'Lightning strikes so many lynxes': 'La foudre frappe autant de lynx',
    'So many lynxes rise out of the ground': 'Autant de lynx sortent du sol',
    'Device test': 'Test de l’appareil',
    'Measures how fast the graphics are and how many animals this device shows smoothly.':
      'Mesure la vitesse des graphismes et combien d’animaux cet appareil affiche de façon fluide.',
    'Takes about half a minute.': 'Dure environ une demi-minute.',
    'First close other programs and, on an iPad, switch off Low Power Mode.':
      'Fermer d’abord les autres programmes et, sur iPad, désactiver le mode économie d’énergie.',
    'Start the test': 'Lancer le test',
    'Measuring the graphics …': 'Mesure des graphismes…',
    'Testing {number} animals …': 'Test avec {number} animaux…',
    'Graphics: about {number} frames/s at {width} × {height} pixels.':
      'Graphismes\u00a0: environ {number} images/s en {width} × {height} pixels.',
    'Smooth up to about {smooth} animals.': 'Fluide jusqu’à environ {smooth} animaux.',
    'Usable up to about {usable} animals.': 'Utilisable jusqu’à environ {usable} animaux.',
    'Even {number} animals are smooth on this device.':
      'Cet appareil affiche de façon fluide même {number} animaux.',
    'Even {number} animals are not smooth on this device.':
      'L’image saccade déjà avec {number} animaux sur cet appareil.',
    'Animals': 'Animaux',
    'Frames/s': 'Images/s',
    'Computing time per frame': 'Temps de calcul par image',
  },

  zh: {
    'Hare and Lynx': '雪兔与猞猁',
    'The valley is being built …': '正在生成山谷……',
    'This device does not support WebGL. The 3D view needs it.':
      '此设备不支持 WebGL，而三维视图需要它。',
    '3D view of the valley. Drag to turn it, use two fingers to move and zoom.':
      '山谷的三维视图。拖动可旋转，用两根手指可移动和缩放。',
    '{time} minutes': '{time} 分钟',
    'Hares': '雪兔',
    'Lynxes': '猞猁',
    '{young} young, {pregnant} pregnant': '幼崽 {young}，怀孕 {pregnant}',
    'The hares died out after {time} minutes.': '雪兔在 {time} 分钟后灭绝了。',
    'The lynxes died out after {time} minutes.': '猞猁在 {time} 分钟后灭绝了。',
    'Controls': '控制',
    'Playback': '播放',
    'Start': '开始',
    'Pause': '暂停',
    'Reset everything': '全部重置',
    'Reset everything?': '全部重置？',
    'Animals, curves and settings return to the start.':
      '动物、曲线和设置将恢复到初始状态。',
    'Cancel': '取消',
    'Reset': '重置',
    'Speed': '速度',
    '{number} times as fast': '{number} 倍速',
    'Thunderstorm: lightning kills half of all hares and half of all lynxes':
      '雷暴：闪电杀死一半雪兔和一半猞猁',
    'Thunderstorm': '雷暴',
    'Curves': '曲线',
    'Background': '背景知识',
    'Tutorial': '教程',
    'Legal notice': '法律信息',
    'Privacy': '隐私政策',
    'Moving the view': '移动视图',
    'Forward': '前进',
    'Back': '后退',
    'Turn left': '向左转',
    'Turn right': '向右转',
    'Zoom in': '放大',
    'Zoom out': '缩小',
    'Measured curves': '测得的曲线',
    'Measured numbers of hares and lynxes': '测得的雪兔和猞猁数量',
    'Time course': '随时间变化',
    'Phase diagram': '相图',
    'Copy the readings': '复制测量值',
    'Copied': '已复制',
    'Copying is not allowed': '不允许复制',
    'Tap the curve to read it.': '点按曲线可读取数值。',
    '{time} minutes: {hares} hares, {lynxes} lynxes':
      '{time} 分钟：雪兔 {hares} 只，猞猁 {lynxes} 只',
    'The dot is now, the strong line shows the last 6 minutes.':
      '圆点表示现在，醒目的线表示最近 6 分钟。',
    '{number} min': '{number} 分',
    'Time in s': '时间（秒）',
    'Settings': '设置',
    'Version': '版本',
    'Language': '语言',
    'Close': '关闭',
    'General': '通用',
    'Interventions': '干预',
    'Test': '测试',
    'Buttons and keys': '按钮和按键',
    'Start and pause': '开始和暂停',
    'Thunderstorm, kills half of all animals': '雷暴，杀死一半的动物',
    'Show or hide the curves': '显示或隐藏曲线',
    'Show or hide the settings': '显示或隐藏设置',
    'Forward and back': '前进和后退',
    'Turn left and right': '向左和向右转',
    'Zoom in and out': '放大和缩小',
    'Show or hide all windows': '显示或隐藏所有窗口',
    'The arrows, + and − are also buttons at the bottom right.':
      '方向键、+ 和 − 也是右下角的按钮。',
    'Hare': '雪兔',
    'Lynx': '猞猁',
    'Valley': '山谷',
    'After a restart': '重新开始后生效',
    'Young per litter, at most': '每胎幼崽数上限',
    'The better she has eaten, the more': '吃得越饱，幼崽越多',
    'Sees a mate up to': '能看到配偶的距离',
    'Sees hares up to': '能看到雪兔的距离',
    'As far as it runs in this time': '相当于它在这段时间内跑的距离',
    'Starves without grass after': '没有草时饿死所需时间',
    'Starves without hares after': '没有雪兔时饿死所需时间',
    'Eaten grass grows again in': '被吃掉的草重新长出所需时间',
    'Hiding places in one bush': '一丛灌木里的藏身位',
    'So many hares can hide in it at the same time': '同时能藏这么多只雪兔',
    'no limit': '不限',
    '({value})': '（{value}）',
    'Intervention: trapping': '人为干预：陷阱捕猎',
    'Affects hares and lynxes equally': '对雪兔和猞猁的影响相同',
    'Immigrants over the pass': '经山口迁入的动物',
    'For each species': '每个物种',
    'Dead animals and skeletons stay for': '死亡动物和骨架保留',
    'Hares at the start': '开始时的雪兔',
    'Lynxes at the start': '开始时的猞猁',
    'Bushes to hide in': '可藏身的灌木',
    '{number} s': '{number} 秒',
    '{number} per minute': '每分钟 {number}',
    'Restart': '重新开始',
    'Another random run': '换一组随机数',
    'Default values': '默认值',
    'Shot: hares {hares}, lynxes {lynxes}': '已猎杀：雪兔 {hares}，猞猁 {lynxes}',
    'Hunting': '狩猎',
    'Hunting mode': '狩猎模式',
    'Tap an animal to shoot it': '点按动物即可猎杀',
    'Hunters shoot hares': '猎人猎杀雪兔',
    'Hunters shoot lynxes': '猎人猎杀猞猁',
    // God mode
    'God mode': '上帝模式',
    'Minus: lightning strikes so many animals, without rain.':
      '减号：闪电击中这么多只动物，不下雨。',
    'Plus: so many animals rise out of the ground anywhere on the meadow.':
      '加号：这么多只动物从草地上任意位置的地下钻出来。',
    'Lightning strikes so many hares': '闪电击中这么多只雪兔',
    'So many hares rise out of the ground': '这么多只雪兔从地下钻出来',
    'Lightning strikes so many lynxes': '闪电击中这么多只猞猁',
    'So many lynxes rise out of the ground': '这么多只猞猁从地下钻出来',
    'Device test': '设备测试',
    'Measures how fast the graphics are and how many animals this device shows smoothly.':
      '测量图形速度，以及此设备能流畅显示多少只动物。',
    'Takes about half a minute.': '大约需要半分钟。',
    'First close other programs and, on an iPad, switch off Low Power Mode.':
      '请先关闭其他程序；在 iPad 上还请关闭低电量模式。',
    'Start the test': '开始测试',
    'Measuring the graphics …': '正在测量图形速度……',
    'Testing {number} animals …': '正在测试 {number} 只动物……',
    'Graphics: about {number} frames/s at {width} × {height} pixels.':
      '图形：{width} × {height} 像素时约 {number} 帧/秒。',
    'Smooth up to about {smooth} animals.': '大约 {smooth} 只动物以内流畅。',
    'Usable up to about {usable} animals.': '大约 {usable} 只动物以内可用。',
    'Even {number} animals are smooth on this device.':
      '此设备显示 {number} 只动物时仍然流畅。',
    'Even {number} animals are not smooth on this device.':
      '此设备显示 {number} 只动物时就已卡顿。',
    'Animals': '动物',
    'Frames/s': '帧/秒',
    'Computing time per frame': '每帧计算时间',
  },
};


// ----- Texts and numbers in the chosen language -----

/** An English text in the chosen language. values are the words in braces: { number: 3 }. */
function translate(english, values = {}) {
  let text = english;
  if (language !== 'en') {
    text = TRANSLATIONS[language][english] ?? english;
  }
  for (const [name, value] of Object.entries(values)) {
    text = text.replace('{' + name + '}', value);
  }
  return text;
}

/** A number as the language writes it, with at most this many decimal places. */
function numberText(number, digits = 0) {
  return number.toLocaleString(LANGUAGES[language].numbers, { maximumFractionDigits: digits });
}

/** A share between 0 and 1 in percent. */
function percentText(share, digits = 0) {
  return share.toLocaleString(LANGUAGES[language].numbers, {
    style: 'percent',
    maximumFractionDigits: digits,
  });
}


// ----- Choosing the language -----

/** Translates what is marked in the page: texts with data-text, labels for screen readers with
    data-label. At the first time, the English text is stored there. */
function translatePage() {
  document.documentElement.lang = LANGUAGES[language].lang;
  document.title = translate('Hare and Lynx');
  for (const element of document.querySelectorAll('[data-text]')) {
    if (element.dataset.text === '') {
      element.dataset.text = element.textContent.trim().replace(/\s+/g, ' ');
    }
    element.textContent = translate(element.dataset.text);
  }
  for (const element of document.querySelectorAll('[data-label]')) {
    if (element.dataset.label === '') {
      element.dataset.label = element.getAttribute('aria-label').replace(/\s+/g, ' ');
    }
    element.setAttribute('aria-label', translate(element.dataset.label));
    if (element.title !== '') {         // the mouse shows the same text
      element.title = translate(element.dataset.label);
    }
  }
  for (const link of document.querySelectorAll('[data-folder]')) {        // about/de.html, ...
    link.href = link.dataset.folder + '/' + language + '.html';
  }
}

/** The first language from the browser settings that exists here. */
function preferredLanguage() {
  for (const wish of navigator.languages) {
    const code = wish.toLowerCase().split('-')[0];
    if (code in LANGUAGES) {
      return code;
    }
  }
  return FALLBACK_LANGUAGE;
}

/** Shows the page in the language with this code (de, en, es, fr, zh). */
function chooseLanguage(code) {
  language = code;
  document.getElementById('language').value = code;
  translatePage();
}

// valley.js listens as well and renews all texts with numbers
document.getElementById('language').addEventListener('change', (event) => {
  chooseLanguage(event.target.value);
});
chooseLanguage(preferredLanguage());
