import { TranslationDictionary } from '../types';

export const PT_BRUSHES: TranslationDictionary = {
  // ===========================================================================
  // 1. Contextual Disambiguation Keys
  // ===========================================================================
  'pressure::linear': 'Linear',
  'pressure::soft': 'Suave',
  'pressure::hard': 'Duro',
  'pressure::G-Pen': 'Pena G',
  'pressure::Firm': 'Firme',

  'pressureShort::Lin': 'Lin',
  'pressureShort::G': 'G',
  'pressureShort::Soft': 'Suave',
  'pressureShort::Firm': 'Firme',
  'pressureShort::Hard': 'Duro',

  'renderMode::stamp': 'Carimbo',
  'renderMode::bristle-ribbon': 'Fita de cerdas',
  'renderMode::bristle-hybrid': 'Cerdas híbridas',

  'bristleProfile::round': 'Redondo',
  'bristleProfile::flat': 'Chato',
  'bristleProfile::filbert': 'Língua de gato (filbert)',
  'bristleProfile::fan': 'Leque',
  'bristleProfile::rake': 'Pente (rake)',
  'bristleProfile::knife': 'Espátula',
  'bristleProfile::custom': 'Personalizado',

  'angleDynamics::Stroke': 'Direção do traço',
  'flip::Alt': 'Alternado',
  'flip::Rand': 'Aleatório',
  'grainMap::Flow': 'Segue o traço',
  'textureMode::Compare': 'Comparar densidade',
  'textureMode::Height': 'Altura',
  'textureMode::Outline': 'Contorno',
  'dualBlend::Lin Burn': 'Superexp. linear',
  'dualBlend::Col Burn': 'Superexp. cores',

  'mixingMode::Blend': 'Mistura',
  'mixingMode::Running': 'Escorrido',
  'mixingMode::Smear': 'Arraste',
  'mixingMode::Impasto': 'Impasto',

  'brushCategory::pen': 'Caneta',
  'brushCategory::sketch': 'Lápis e esboço',
  'brushCategory::brush': 'Pincel',
  'brushCategory::blend': 'Mistura e desfoque',
  'brushCategory::natural-paint': 'Pintura natural',
  'brushCategory::texture-fx': 'Textura e efeitos',
  'brushCategory::deco-background': 'Fundo',
  'brushCategory::deco-clothing': 'Roupas e rendas',
  'brushCategory::deco-effect': 'Efeitos',
  'brushCategory::custom': 'Importados e personalizados',
  'brushCategory::eraser': 'Borracha',

  'blendMode::Behind': 'Atrás',
  'blendMode::Clear': 'Limpar',
  'blendMode::Compare Density': 'Comparar densidade',

  'fill::Scale': 'Escala',
  'gradientType::linear': 'Linear',
  'gradientType::radial': 'Radial',
  'gradientType::mesh': 'Malha',

  'shapeDrawMode::stroke': 'Contorno',
  'shapeDrawMode::fill': 'Preenchimento',
  'shapeDrawMode::both': 'Contorno e preenchimento',
  'shapeDrawMode::Stroke': 'Contorno',

  'penMode::draw': 'Desenhar',
  'penMode::edit': 'Editar nós',

  'lineCap::Round': 'Arredondada',
  'lineCap::Flat': 'Reta',
  'lineCap::Square': 'Quadrada',

  'lineJoin::Sharp': 'Angular',
  'lineJoin::Round': 'Arredondada',
  'lineJoin::Bevel': 'Chanfrada',

  'tool::brush': 'Pincel',
  'tool::eraser': 'Borracha',
  'tool::decoration': 'Decoração',
  'tool::eyedropper': 'Conta-gotas',
  'tool::hand': 'Mão',
  'tool::zoom': 'Zoom',
  'tool::rotate': 'Girar',
  'tool::move': 'Mover camada',
  'tool::fill': 'Preenchimento',
  'tool::gradient': 'Degradê',
  'tool::retouch': 'Retoque',
  'tool::pen': 'Caneta vetorial',
  'tool::shape': 'Forma',
  'tool::liquify': 'Liquefazer',
  'tool::select-rect': 'Seleção retangular',
  'tool::select-lasso': 'Seleção com laço',
  'tool::select-wand': 'Varinha mágica',
  'tool::select-pen': 'Caneta de seleção',
  'tool::select-eraser': 'Borracha de seleção',
  'tool::text': 'Texto',
  'tool::transform': 'Transformar',
  'tool::object': 'Objeto',
  'tool::frame': 'Borda de quadro',
  'tool::3d': '3D',
  'tool::ruler': 'Régua',
  'tool::perspective-ruler': 'Régua de perspectiva',
  'tool::symmetry': 'Régua de simetria',
  'tool::crop': 'Cortar',

  // ===========================================================================
  // 2. Built-in Brush Sections, Categories, Badges & Group Tag Swatches
  // ===========================================================================
  Pen: 'Caneta',
  Sketch: 'Lápis e esboço',
  Brush: 'Pincel',
  Blend: 'Mistura',
  'Natural Paint': 'Pintura natural',
  Natural: 'Natural',
  Paint: 'Pintura',
  'Texture & FX': 'Textura e efeitos',
  FX: 'Efeitos',
  Background: 'Fundo',
  Clothing: 'Roupas e rendas',
  Effect: 'Efeito',
  Imported: 'Importados',
  'Imported / Custom': 'Importados e personalizados',
  Favorites: 'Favoritos',
  Eraser: 'Borracha',
  'Standard Eraser Tool': 'Ferramenta Borracha padrão',

  // Badges
  'brushBadge::Sketch': 'Esboço',
  Oil: 'Óleo',
  Dry: 'Seco',
  Acrylic: 'Acrílica',
  Knife: 'Espátula',
  Matte: 'Fosco',
  Water: 'Aquarela',
  Pastel: 'Pastel',
  Ribbon: 'Fita',
  Fan: 'Leque',
  Ink: 'Tinta',
  Foliage: 'Folhagem',
  Portrait: 'Retrato',
  Texture: 'Textura',
  Sky: 'Azul-celeste',
  Glow: 'Brilho',
  Lineart: 'Lineart',
  Blender: 'Esfumador',
  Everyday: 'Uso diário',
  Charcoal: 'Carvão',
  Chalk: 'Giz',
  Splash: 'Respingo',
  Glaze: 'Veladura',
  Detail: 'Detalhe',
  'Dry Blend': 'Mistura seca',
  Concept: 'Conceito',
  Atmosphere: 'Atmosfera',
  Patina: 'Pátina',
  Impasto: 'Impasto',

  // Group Tag Swatches & Quick Colors
  Default: 'Padrão',
  Indigo: 'Índigo',
  Emerald: 'Esmeralda',
  Amber: 'Âmbar',
  Rose: 'Rosa',
  Violet: 'Violeta',
  White: 'Branco',
  Black: 'Preto',
  'Soft White': 'Branco suave',
  Red: 'Vermelho',

  // ===========================================================================
  // 3. Built-in Preset Brushes (presetBrushes.ts — 34 Presets)
  // ===========================================================================
  'G-Pen': 'Pena G',
  'Classic CSP G-Pen — Razor-Sharp Pressure Taper & Pen Tilt Swell':
    'Pena G clássica do CSP: afinamento nítido por pressão e engrossamento pela inclinação da caneta',

  'Real G-Pen': 'Pena G realista',
  'Authentic CSP Dip-Pen Nib — Jagged Porous Mask, Concave J-Curve & Pressure Nib Spread':
    'Bico de pena autêntico do CSP: máscara porosa irregular, curva em J côncava e abertura do bico por pressão',

  'Textured Pen': 'Caneta texturizada',
  'Authentic CSP Textured Pen — Random-Rotated Elliptical Nib with Compare-Density Edge Tooth':
    'Caneta texturizada autêntica do CSP: ponta elíptica com rotação aleatória e dente de borda por comparação de densidade',

  'Rough Pen': 'Caneta áspera',
  'CSP Ribbon Rough Ink Pen — Organic Tiling Ink Strand with Pressure, Tilt & Velocity Dynamics':
    'Caneta de tinta áspera em fita do CSP: fio de tinta orgânico repetido, com dinâmica de pressão, inclinação e velocidade',

  'Dot Pen': 'Caneta de pontos',
  '1-Bit Pixel Crisp Binary Pen (Zero Anti-Aliasing)':
    'Caneta binária de pixel nítido de 1 bit (sem antisserrilhamento)',

  Calligraphy: 'Caligrafia',
  'Broad-Edge Angled Chisel Nib with Thick/Thin Directional Contrast':
    'Bico chanfrado inclinado de borda larga, com contraste direcional entre traços grossos e finos',

  'Mechanical Pencil': 'Lapiseira',
  'Firm 0.5mm Lead — Thin, Tilt-Independent, Crisp Edge & Minimal Grain':
    'Grafite firme de 0,5 mm: fino, independente da inclinação, borda nítida e grão mínimo',

  'HB / 2B Pencil': 'Lápis HB / 2B',
  'Classic Graphite — Moderate Tooth, Smooth Pressure Flow & Gentle Tilt Shading':
    'Grafite clássico: dente moderado, fluxo suave com a pressão e sombreado delicado ao inclinar',

  '6B / 8B Pencil': 'Lápis 6B / 8B',
  'Rich Soft Graphite — Strong Paper Tooth, Heavy-Pressure Clog & Broad Tilt Edge':
    'Grafite macio e denso: dente de papel marcante, acúmulo sob pressão forte e borda larga ao inclinar',

  'Charcoal Pencil': 'Lápis de carvão',
  'Deep Matte Dry Carbon — Jagged Edge, Aggressive Tooth, Edge Crumbs & Tilt Shading':
    'Carvão seco fosco e profundo: borda irregular, dente agressivo, farelos nas bordas e sombreado ao inclinar',

  'Standard Chalk': 'Giz',
  'Powdery Dry Chalk Stick — Heavy Mineral Tooth & Tilt Shading':
    'Bastão de giz seco e empoeirado: dente mineral pesado e sombreado ao inclinar',

  'Alla-Prima Oil Flat': 'Chato a óleo alla prima',
  'Asymmetric Flat Hog-Bristle — Crisp Architectural Edge & Feathered Tail for Lost-and-Found Planes':
    'Chato assimétrico de cerda de porco: borda arquitetônica nítida e cauda esfumada para planos perdidos e encontrados',

  'Loaded Impasto Oil': 'Óleo impasto carregado',
  'Chiseled Multi-Tuft Hog-Bristle Filbert — Bold Impasto Ridges & Rich Directional Color Drag':
    'Língua de gato de cerda de porco chanfrada com vários tufos: cristas de impasto marcadas e arraste direcional rico da cor',

  'Dry Bristle Rake': 'Pente de cerdas secas',
  'Separated Organic Bristle Clusters — Expressive Dry Highlights, Cheek Scratches, Hair & Fabric Tooth':
    'Grupos de cerdas orgânicos e separados: realces secos expressivos, riscos nas bochechas, cabelo e dente de tecido',

  'Concept Matte Chalk / Gouache': 'Giz fosco / guache para conceito',
  'Sculptural Chipped Square Chalk + Mineral Dual Brush — Crisp Concept-Art Planes & Velvety Matte Tooth':
    'Giz quadrado lascado escultural com pincel duplo mineral: planos nítidos de arte conceitual e dente fosco aveludado',

  'Silky Portrait Round': 'Redondo sedoso para retrato',
  'Creamy Organic Portrait Round — Luminous Skin Glazing, Rose Petals & Velvety Pigment Blend':
    'Redondo orgânico e cremoso para retrato: veladuras luminosas na pele, pétalas de rosa e mistura de pigmento aveludada',

  'Canvas Scumble / Old Master': 'Esfregaço sobre tela / mestres antigos',
  'Multi-Tip Dry-Oil Scumble — Broken-Color Tweed, Umber Grounds & Linen Peak Patina':
    'Esfregaço de óleo seco com várias pontas: tweed de cor quebrada, fundos de terra de sombra e pátina nas cristas do linho',

  'Soft Glaze Airbrush': 'Aerógrafo de veladura suave',
  'Silky Zero-Banding Airbrush — Atmospheric Halation, Soft Shadow Glazes & Luminous Glow':
    'Aerógrafo sedoso sem faixas visíveis: halação atmosférica, veladuras de sombra suaves e brilho luminoso',

  'Atmospheric Grain Shader': 'Sombreador de grão atmosférico',
  'Organic Mineral-Cloud Stipple — Dusty Skies, Painterly Film Grain & Textured Mist':
    'Pontilhado orgânico de nuvem mineral: céus empoeirados, granulação de filme pictórica e névoa texturizada',

  'Detail & Specular Liner': 'Liner de detalhes e brilhos',
  'Springy Tapered Sable Detail Filbert — Crisp Gold Filigree, Eyelashes & Glowing Specular Glints':
    'Língua de gato de marta para detalhes, elástica e afinada: filigrana dourada nítida, cílios e reflexos especulares brilhantes',

  'Velvet Skin Blend': 'Mistura de pele aveludada',
  'Silky Optical Skin Blender — Soft CSP Blur Diffusion & Kubelka-Munk Tonal Harmony':
    'Esfumador óptico sedoso para pele: difusão suave de desfoque ao estilo do CSP e harmonia tonal Kubelka-Munk',

  'Oil Bristle Smudge': 'Borrar com cerdas a óleo',
  'Directional Flat Bristle Smudger — Pulls & Blends Wet Oil While Keeping Brushwork Alive':
    'Pincel de borrar direcional de cerdas chatas: arrasta e mistura óleo úmido sem perder a pincelada',

  'Matte Chalk Blender': 'Esfumador de giz fosco',
  'Velvety Concept-Art Chalk Blender — Melts Hard Planes into Soft Matte Gradients with Tooth Intact':
    'Esfumador de giz aveludado para arte conceitual: funde planos duros em degradês foscos suaves sem perder o dente',

  'Rake Hair & Fur Smear': 'Pente para cabelo e pelagem',
  'Fine Multi-Strand Rake Blender — Pulls Wispy Hair, Mane, Fur & Feather Threads Across Edges':
    'Esfumador fino de pente com vários fios: puxa mechas soltas, crinas, pelagem e fios de pena pelas bordas',

  'Canvas Scumble Melter': 'Fusão de textura de tela',
  'Porous Dry-Bristle Scumble Blender — Dissolves Hard Edges Directly into Authentic Canvas Grain':
    'Esfumador de cerdas secas porosas: dissolve bordas duras direto no grão autêntico da tela',

  'Wet Finger Tip': 'Ponta de dedo úmida',
  'CSP Finger Tip Smudger — Firm Directional Paint Pulling for Flowing Hair, Mist & Long Trails':
    'Ponta de dedo para borrar do CSP: arrasto firme e direcional da tinta para cabelo fluido, névoa e rastros longos',

  'Impasto Bristle Oil': 'Óleo de cerdas em impasto',
  'Thick Tactile Oil Paint with Pronounced 3D Bristle Ridges, Specular Sheen & Linen Weave Fringes':
    'Tinta a óleo espessa e tátil, com cristas de cerdas em 3D acentuadas, brilho especular e franjas da trama do linho',

  'Creamy Oil Filbert': 'Língua de gato a óleo cremosa',
  'Buttery Oil Filbert with Per-Bristle Spatial Color Pickup & Vibrant Multi-Color Curved Streaks':
    'Língua de gato a óleo amanteigada, com coleta espacial de cor por cerda e estrias curvas multicoloridas vibrantes',

  'Stiff Separated Bristles with Crisp Parallel Tracks, Paint Exhaustion & Linen Weave Breakup':
    'Cerdas rígidas e separadas, com trilhas paralelas nítidas, esgotamento de tinta e quebra da trama do linho',

  'Heavy Body Acrylic': 'Acrílica encorpada',
  'Opaque Springy Flat Bristle Acrylic with Crisp Edges, Satin Relief & Controlled Wet Blending':
    'Acrílica opaca de cerdas chatas elásticas, com bordas nítidas, relevo acetinado e mistura úmida controlada',

  'Palette Knife': 'Espátula',
  'Sharp-Edged Painting Knife with Heavy Border Paint Ridges & Bold Spatial Scraping':
    'Espátula de pintura de borda afiada, com cristas grossas de tinta nas bordas e raspagem espacial marcada',

  'Velvet Gouache': 'Guache aveludado',
  'Smooth Matte Opaque Gouache with Gentle Wet Reactivation & Fine Gesso Tooth':
    'Guache opaco fosco e suave, com reativação úmida delicada e dente fino de gesso',

  'Granulating Watercolor': 'Aquarela granulada',
  'Translucent Watercolor Glaze with Wet Edge Rim & Pigment Settling into Cold-Press Valleys':
    'Veladura de aquarela translúcida, com borda úmida e pigmento que se acumula nos vales do papel prensado a frio',

  'Dry Bristle Blender': 'Esfumador de cerdas secas',
  'Zero-Load Physical Fan Bristle Blender — Pulls & Harmonizes Paint with Relief Grooves Intact':
    'Esfumador físico de cerdas em leque sem carga: arrasta e harmoniza a tinta preservando os sulcos do relevo',

  'Soft Oil Pastel': 'Pastel oleoso macio',
  'Creamy Oil Pastel with Broad Stylus Tilt Shading & Crisp Coverage Across Rough Paper Peaks':
    'Pastel oleoso cremoso, com sombreado amplo ao inclinar a caneta e cobertura nítida sobre as cristas do papel áspero',

  // ===========================================================================
  // 3b. Pro & Blender Expanded Built-in Preset Brushes (28 New Presets)
  // ===========================================================================
  'Clean Lineart Inker': 'Pincel de arte-final limpo',
  'Ultra-Predictable Pointed Kolinsky Drop — Silky Tapered Manga & Anime Lineart':
    'Gota de marta Kolinsky pontuda e muito previsível: lineart sedosa de mangá e anime com afinamento',

  'Rough Ink Pen': 'Caneta de tinta áspera',
  'Expressive Hand-Cut Rough Nib — Dynamic Ink-Bleed Tooth for Comics & Concept Lines':
    'Bico áspero cortado à mão e expressivo: dente dinâmico com sangramento de tinta para HQs e linhas de conceito',

  'Chisel Marker': 'Marcador chanfrado',
  'Beveled Felt Chisel Marker — Layered Translucent Multiply Glaze for Copic-Style Shading':
    'Marcador chanfrado de feltro: veladura translúcida em camadas com multiplicação, para sombreado ao estilo Copic',

  'Bold Concept Marker': 'Marcador de conceito grosso',
  'Wide Opaque Chisel Marker — Bold Graphic Silhouette & Thumbnail Blocking':
    'Marcador chanfrado largo e opaco: silhueta gráfica marcada e blocagem de thumbnails',

  'Silky Sketcher': 'Lápis de esboço sedoso',
  'Forgiving Everyday Graphite Pencil — Smooth Pressure Response & Warm Cotton Tooth':
    'Lápis de grafite tolerante para o dia a dia: resposta suave à pressão e dente quente de algodão',

  'Textured Graphite Pencil': 'Lápis de grafite texturizado',
  'Classic 2B/4B Wooden Pencil — Responsive Pen-Tilt Broad Shading Over Crisp Tooth':
    'Lápis de madeira 2B/4B clássico: sombreado amplo sensível à inclinação da caneta sobre um dente nítido',

  'Soft 6B Shading Pencil': 'Lápis de sombreado 6B macio',
  'Rich Velvety 6B Graphite Lead — Expressive Life Drawing, Hatching & Deep Tonal Shadows':
    'Grafite 6B denso e aveludado: desenho de observação expressivo, hachura e sombras tonais profundas',

  'Academic Charcoal Stick': 'Bastão de carvão acadêmico',
  'Broad Snapped Charcoal Bar — Sweeping Side-of-Stick Figure Shading Over Rough Paper Tooth':
    'Barra de carvão larga e quebrada: sombreado amplo de figura com a lateral do bastão sobre o dente do papel áspero',

  'Compressed Charcoal': 'Carvão prensado',
  'Crisp Compressed Charcoal Point — Razor Anatomy Construction Lines & Deep Core Shadows':
    'Ponta de carvão prensado nítida: linhas de construção anatômica precisas e sombras profundas no núcleo',

  'White Chalk Scumble': 'Esfregaço de giz branco',
  'Worn Beveled Conte & Chalk Wedge — Luminous Opaque Highlights Across Toned Paper Grain':
    'Cunha gasta e chanfrada de conté e giz: realces opacos luminosos sobre o grão do papel tonalizado',

  'Planar Clay Strip': 'Tira de argila em planos',
  'Chamfered Sculptural Clay Strip — Architectural Planes, Portrait Blocking & Clean Form Facets':
    'Tira de argila escultural chanfrada: planos arquitetônicos, blocagem de retrato e facetas de forma limpas',

  'Lost & Found Edge': 'Borda perdida e encontrada',
  'Half-Hard / Half-Soft Crescent Wedge — Carve Razor Silhouettes & Soft Form Shadows in One Stroke':
    'Cunha em meia-lua meio dura, meio macia: esculpe silhuetas precisas e sombras suaves de forma em um único traço',

  'Soft Sculpt Paint': 'Pintura de modelagem suave',
  'Buttery Soft Velvet Shader — Effortless Forgiving Tonal Modeling with Zero Digital Banding':
    'Sombreador de veludo macio e amanteigado: modelagem tonal fácil e tolerante, sem faixas digitais',

  'Comfy Flat Gouache': 'Guache chato confortável',
  'Creamy Opaque Matte Gouache — Dual-Brush Mineral Tooth for Vibrant Everyday Illustration':
    'Guache fosco opaco e cremoso: dente mineral de pincel duplo para ilustração vibrante do dia a dia',

  'Alla Prima Portrait Flat': 'Chato de retrato alla prima',
  'Expressive Hog-Bristle Portrait Flat — Crisp Leading Edge, Feathered Tail & Pigment Mixing':
    'Chato expressivo de cerda de porco para retrato: borda de ataque nítida, cauda esfumada e mistura de pigmento',

  'Classical Oil Filbert': 'Língua de gato a óleo clássica',
  'Loaded Multi-Tuft Hog Filbert — Lush Parallel Oil Ridges & Creamy Running-Color Blending':
    'Língua de gato de cerda de porco carregada, com vários tufos: cristas de óleo paralelas e exuberantes e mistura cremosa de cor escorrida',

  'Splash Speed Rake': 'Pente de respingo veloz',
  'Multi-Tine Organic Bristle Rake — Dramatic Hair Streaks, Hatching & Sweeping Motion Energy':
    'Pente de cerdas orgânicas com várias pontas: mechas de cabelo dramáticas, hachura e energia de movimento amplo',

  'Old Master Sfumato Glaze': 'Veladura sfumato dos mestres antigos',
  'Whisper-Soft Velvety Airbrush Glaze — Luminous Atmospheric Rim Glow & Banding-Free Shadows':
    'Veladura de aerógrafo aveludada e suavíssima: brilho atmosférico luminoso no contorno e sombras sem faixas',

  'Kolinsky Detail Sable': 'Marta Kolinsky de detalhe',
  'Needle-Pointed Kolinsky Sable — Precision Highlights, Eyelashes, Filigree & Final Polish':
    'Marta Kolinsky com ponta de agulha: realces precisos, cílios, filigrana e acabamento final',

  'Painterly Oil Smear': 'Arraste a óleo pictórico',
  'Directional Oil-Bristle Smear — Pushes Thick Wet Paint in Tactile Trails Without Mush':
    'Arraste direcional de cerdas a óleo: empurra tinta espessa e úmida em rastros táteis sem empastar',

  'Feathered Soften Mop': 'Mop de penas suavizador',
  'Fanned Goat-Hair Feather Mop — Melts Hard Edges Into Gossamer Hair, Wings & Ethereal Blur':
    'Mop de pelo de cabra em leque: funde bordas duras em cabelo vaporoso, asas e desfoque etéreo',

  'Charcoal Tortillon': 'Esfuminho para carvão',
  'Rolled Paper Blending Stump — Velvety Charcoal & Chalk Shading Preserving Paper Grain':
    'Esfuminho de papel enrolado: sombreado aveludado de carvão e giz preservando o grão do papel',

  'Hair & Fur Rake Smudge': 'Pente de borrar para cabelo e pelagem',
  'Multi-Strand Fine Hair Rake — Pulls Wispy Curls, Feathers, Fur & Painterly Edge Breakup':
    'Pente fino de cabelo com vários fios: puxa cachos soltos, penas, pelagem e quebras pictóricas nas bordas',

  'Craggy Rock & Cliff': 'Rocha e penhasco',
  'Fractured Angular Cliff Shards — Instant Environment Silhouettes & Weathered Stone Facets':
    'Lascas angulares fraturadas de penhasco: silhuetas de cenário instantâneas e facetas de pedra desgastada',

  'Eclipse Smoke & Mist': 'Fumaça e névoa de eclipse',
  'Billowing Multi-Lobed Cloud & Smoke Puffs — Volumetric Mist, Fog & Backlit Atmosphere':
    'Baforadas de nuvem e fumaça com vários lóbulos: névoa volumétrica, neblina e atmosfera em contraluz',

  'Ember & Dust Spatter': 'Brasas e poeira',
  'Organic Multi-Drop Flick Spatter — Glowing Embers, Dust Motes, Sea Spray & Paint Specks':
    'Respingo orgânico de várias gotas: brasas incandescentes, partículas de poeira, borrifos do mar e pontos de tinta',

  'Raw Canvas Scumble': 'Esfregaço sobre tela crua',
  'Broken-Color Old Master Canvas Scumble — Mottled Stone Wash & Painterly Ground Patina':
    'Esfregaço de tela dos mestres antigos com cor quebrada: aguada de pedra mosqueada e pátina pictórica de fundo',

  'Gilded Trowel Knife': 'Espátula trolha dourada',
  'Pointed Diamond Trowel Blade — Crisp Metallic Impasto Scrapes & Sculptural Specular Flecks':
    'Lâmina trolha em losango pontiaguda: raspagens de impasto metálico nítidas e pontos especulares esculturais',

  // ===========================================================================
  // 3c. v6 Expanded Chalk, Realistic Pencil & Master Painterly Catalog
  // ===========================================================================
  'Mechanical Drafting 0.3mm': 'Lapiseira técnica 0,3 mm',
  'Precision 0.3mm Polymer Graphite — Crisp Technical Drafting Lines & Subtle Paper Tooth':
    'Grafite polimérico de precisão de 0,3 mm: linhas técnicas nítidas e dente de papel sutil',

  'Fine HB Graphite': 'Grafite HB fino',
  'Classic Studio HB Wooden Pencil — Crisp Tapered Construction Lines & Natural Tooth Buildup':
    'Lápis de madeira HB clássico de ateliê: linhas de construção nítidas e afinadas e acúmulo natural de dente',

  'Soft 2B Sketching Pencil': 'Lápis de esboço 2B macio',
  'Hand-Sharpened 2B Artist Pencil — Crisp Upright Sketching & Broad Side-of-Lead Tilt Shading':
    'Lápis de artista 2B apontado à mão: esboço nítido na vertical e sombreado amplo inclinando a lateral do grafite',

  'Velvety 6B Shading Pencil': 'Lápis de sombreado 6B aveludado',
  'Lush Velvety 6B Graphite Lead — Broad Side-of-Lead Shading, Hatching & Deep Tonal Shadows':
    'Grafite 6B exuberante e aveludado: sombreado amplo com a lateral do grafite, hachura e sombras tonais profundas',

  'Charcoal & Conté Pencil': 'Lápis de carvão e conté',
  'Dense Velvety Conté & Wax Pencil — Rich Matte Darks Catching Sanded Paper Tooth':
    'Lápis denso e aveludado de conté e cera: escuros foscos ricos que pegam o dente do papel lixado',

  'Dry Vine Charcoal': 'Carvão de videira seco',
  'Snapped Vine Charcoal Bar — Airy Velvety Figure Blocking Over Laid Paper Tooth':
    'Barra de carvão de videira quebrada: blocagem de figura leve e aveludada sobre o dente do papel vergê',

  'Crisp Compressed Charcoal Point — Razor Anatomy Lines & Deep Core Shadows':
    'Ponta de carvão prensado nítida: linhas anatômicas precisas e sombras profundas no núcleo',

  'Dusty Sidewalk Chalk': 'Giz de calçada empoeirado',
  'Porous Fractured Calcium Chalk — Airy Mineral Tooth, Crumble Edges & Progressive Pressure Fill':
    'Giz de cálcio poroso e fraturado: dente mineral leve, bordas esfareladas e preenchimento progressivo com a pressão',

  'Compressed Pastel Chalk': 'Giz pastel prensado',
  'Velvety Artist Pastel Chalk — Creamy Dense Pigment Laydown Catching Sanded Board Peaks':
    'Giz pastel de artista aveludado: aplicação de pigmento denso e cremoso que pega as cristas da placa lixada',

  'Square Conté Chalk Stick': 'Bastão de conté quadrado',
  'Chamfered Square Conté Block — Crisp Architectural Edge Lines Upright & Wide Planar Shading on Tilt':
    'Bloco de conté quadrado chanfrado: linhas de borda arquitetônicas nítidas na vertical e sombreado plano amplo ao inclinar',

  'Textured Chalk Lay-in': 'Base de giz texturizada',
  'Broad Broken-Tooth Chalk Bar — Sweeping Tonal Planes & Chiaroscuro Atmospheric Underlays':
    'Barra de giz larga com dente quebrado: planos tonais amplos e bases atmosféricas de claro-escuro',

  'Worn Beveled Chalk Wedge — Luminous Opaque Highlights Across Toned Paper Grain':
    'Cunha de giz gasta e chanfrada: realces opacos luminosos sobre o grão do papel tonalizado',

  'Alla-Prima Portrait Hog Flat': 'Chato de cerda de porco alla prima para retrato',
  'Directional Hog-Bristle Portrait Flat — Confident Anatomical Planes, Splayed Bristle Edges & Wet Mixing':
    'Chato direcional de cerda de porco para retrato: planos anatômicos seguros, bordas de cerdas abertas e mistura úmida',

  'Loaded Multi-Tuft Hog Filbert — Buttery Parallel Oil Ridges & Luminous Wet-Into-Wet Flesh Shifts':
    'Língua de gato de cerda de porco carregada, com vários tufos: cristas de óleo paralelas e amanteigadas e transições luminosas de carnação úmido sobre úmido',

  'Woven-Linen Dry Scumble': 'Esfregaço seco sobre linho',
  'Frayed Dry-Brush Scumble Tuft — Airy Broken Highlights Catching Raised Portrait Linen Weave':
    'Tufo desfiado de esfregaço com pincel seco: realces quebrados e leves que pegam a trama em relevo do linho de retrato',

  'Luminous Translucent Classical Glaze — Silky Multi-Pass Flesh Warmth & Deep Umbers Over Linen Tooth':
    'Veladura clássica luminosa e translúcida: calor sedoso da carnação em várias passadas e terras de sombra profundas sobre o dente do linho',

  'Planar Gouache Bright': 'Guache chato curto em planos',
  'Crisp Matte Gouache Bright Chisel — Angular Realist Planes & Velvet Opaque Body on Primed Panel':
    'Chanfrado chato curto de guache fosco nítido: planos realistas angulares e corpo opaco aveludado sobre painel preparado',

  'Silky Feathered Hair & Wisp': 'Cabelo sedoso e mechas finas',
  'Tapered Multi-Strand Sable Wisp — Expressive Stray Curls, Eyelashes, Brows & Feathered Hair Edges':
    'Mecha de marta com vários fios e afinamento: cachos soltos expressivos, cílios, sobrancelhas e bordas de cabelo esfumadas',

  'Needle-Pointed Kolinsky Sable — Precision Highlights, Crisp Accents, Filigree & Final Polish':
    'Marta Kolinsky com ponta de agulha: realces precisos, acentos nítidos, filigrana e acabamento final',

  'Chalk Grain Blender': 'Esfumador de grão de giz',
  'Folded Chamois Chalk Blender — Smoothly Blends Pastel & Chalk Transitions While Preserving Dry Tooth':
    'Esfumador de giz de camurça dobrada: mistura com suavidade as transições de pastel e giz preservando o dente seco',

  'Charcoal & Chalk Tortillon': 'Esfuminho para carvão e giz',
  'Rolled Paper Blending Stump — Tooth-Preserving Dry Smudge for Charcoal, Graphite & Pastel':
    'Esfuminho de papel enrolado: borrado seco que preserva o dente, para carvão, grafite e pastel',

  'Velvet Chamois Softener': 'Suavizador de camurça aveludado',
  'Supple Suede Chamois Pad — Delicate Tonal Graphite & Portrait Chalk Blending on Sketch Paper':
    'Almofada de camurça macia: mistura delicada de grafite tonal e giz de retrato sobre papel de esboço',

  'Luminous Sfumato Mop': 'Mop sfumato luminoso',
  'Fanned Goat-Hair Sfumato Mop — Melts Hard Edges Into Seamless Classical Skin & Atmospheric Glow':
    'Mop sfumato de pelo de cabra em leque: funde bordas duras em pele clássica contínua e brilho atmosférico',

  'Sculptural Impasto Oil': 'Óleo impasto escultural',
  'Creamy Alla-Prima Oil Impasto — Tactile 3D Bristle Ridges, Matte-Satin Sheen & Portrait Linen Tooth':
    'Impasto a óleo alla prima cremoso: cristas de cerdas táteis em 3D, brilho fosco acetinado e dente do linho de retrato',

  'Buttery Portrait Oil Filbert — Velvety Wet-Into-Wet Temperature Shifts & Soft Satin Bristle Flow':
    'Língua de gato a óleo amanteigada para retrato: variações de temperatura aveludadas úmido sobre úmido e fluxo suave e acetinado das cerdas',

  'Stiff Separated Bristles — Crisp Parallel Tracks, Paint Exhaustion & Classical Linen Breakup':
    'Cerdas rígidas e separadas: trilhas paralelas nítidas, esgotamento de tinta e quebra clássica do linho',

  'Opaque Springy Flat Bristle Acrylic — Crisp Planar Edges, Low-Glare Satin Relief & Primed Panel Tooth':
    'Acrílica opaca de cerdas chatas elásticas: bordas planas nítidas, relevo acetinado de pouco brilho e dente de painel preparado',

  'Broken Palette Knife': 'Espátula quebrada',
  'Sharp-Edged Painting Knife — Clean Impasto Ridges, Painterly Edge Break & Tactile Satin Scrape':
    'Espátula de pintura de borda afiada: cristas de impasto limpas, quebra pictórica da borda e raspagem acetinada tátil',

  'Smooth Matte Opaque Gouache — Gentle Wet Reactivation & Velvety Primed Panel Finish':
    'Guache opaco fosco e suave: reativação úmida delicada e acabamento aveludado sobre painel preparado',

  'Granulating Watercolor Bloom': 'Eflorescência de aquarela granulada',
  'Translucent Watercolor Bloom — Delicate Wet-Edge Rim & Organic Pigment Settling into Cold-Press Valleys':
    'Eflorescência de aquarela translúcida: borda úmida delicada e assentamento orgânico do pigmento nos vales do papel prensado a frio',

  'Woven-Canvas Oil Pastel': 'Pastel oleoso sobre tela tecida',
  'Creamy Artist Oil Pastel — Rich Toothy Drag Across Woven Portrait Linen with Broad Tilt Shading':
    'Pastel oleoso cremoso de artista: arraste rico e granulado sobre linho de retrato tecido, com sombreado amplo ao inclinar',

  'Alla-Prima Hog Flat': 'Chato de cerda de porco alla prima',
  'Broad Chiseled Alla-Prima Hog Flat — Bold Matte-Satin Oil Planes & Tactile Canvas Weave':
    'Chato largo e chanfrado de cerda de porco alla prima: planos a óleo marcados em fosco acetinado e trama de tela tátil',

  'Velvety Zero-Gloss Casein Illustration Paint — Opaque Creamy Coverage & Primed Panel Scumble':
    'Tinta de caseína para ilustração, aveludada e sem brilho: cobertura opaca e cremosa e esfregaço sobre painel preparado',

  'Pointed Diamond Trowel Blade — Sculptural Impasto Ridges & Tasteful Satin Highlight Scrapes':
    'Lâmina trolha em losango pontiaguda: cristas de impasto esculturais e raspagens discretas de realce acetinado',

  'Organic Sponge Stipple': 'Pontilhado de esponja natural',
  'Porous Natural Sea-Sponge Stipple — Organic Foliage, Skin Texture, Mottled Washes & Patina':
    'Pontilhado de esponja marinha natural porosa: folhagem orgânica, textura de pele, aguadas mosqueadas e pátina',

  'Painterly Pigment Spatter': 'Respingo de pigmento pictórico',
  'Organic Multi-Drop Flick Spatter — Glowing Embers, Paint Flecks, Sea Spray & Dust Motes':
    'Respingo orgânico de várias gotas: brasas incandescentes, pontos de tinta, borrifos do mar e partículas de poeira',

  'Broken-Color Old Master Canvas Scumble — Mottled Stone Wash & Painterly Linen Ground Patina':
    'Esfregaço de tela dos mestres antigos com cor quebrada: aguada de pedra mosqueada e pátina pictórica de fundo de linho',

  'Chalk Dust Atmosphere': 'Atmosfera de pó de giz',
  'Airy Powdery Chalk Haze — Soft Scattered Pastel Grain for Sunbeams, Atmospheric Depth & Soft Vignettes':
    'Névoa leve de giz em pó: grão de pastel suave e disperso para raios de sol, profundidade atmosférica e vinhetas suaves',

  // ===========================================================================
  // 4. Built-in Pro Preset Brushes (proPresetBrushes.ts — 36 Presets)
  // ===========================================================================
  'Soft Tapered Liner': 'Liner suave afinado',
  'Silky Painted-Ink Sable Nib — Razor Start/End Taper for Hair Wisps, Glasses & Painterly Lineart':
    'Bico de marta sedoso para tinta a pincel: afinamento preciso no início e no fim para mechas de cabelo, óculos e lineart pictórica',

  'Sumi Brush Pen': 'Caneta pincel sumi',
  'Expressive Wolf-Hair Fude Brush — Juicy Ink Pools with Organic Dry-Paper Bristle Breakup':
    'Pincel fude de pelo de lobo expressivo: poças de tinta generosas com quebra orgânica das cerdas em papel seco',

  'Silk Thread Multi-Line': 'Multilinha de fio de seda',
  'Flowing 5-Filament Embroidery Ribbon — Curved Gold Veil Patterns, Filigree & Hair Ribbons':
    'Fita de bordado fluida de 5 filamentos: padrões curvos de véu dourado, filigrana e fitas de cabelo',

  'Hair Strand & Lash': 'Fio de cabelo e cílio',
  'Gossamer 3-Filament Hair Liner — Natural Flyaway Strands, Wispy Bangs, Brows & Eyelashes':
    'Liner de cabelo de 3 filamentos, vaporoso: fios soltos naturais, franjas leves, sobrancelhas e cílios',

  'Vine Charcoal Wash': 'Aguada de carvão de videira',
  'Velvety Soft Willow Charcoal — Sweeping Chiaroscuro Value Washes & Smoky Portrait Grounds':
    'Carvão de salgueiro macio e aveludado: aguadas amplas de valor em claro-escuro e fundos esfumaçados de retrato',

  'Flat Charcoal Block': 'Bloco de carvão chato',
  'Snapped Square Carbon Stick — Razor Chisel Corner for Planes & Broad Matte Tilt Shading':
    'Bastão de carvão quadrado quebrado: canto chanfrado preciso para planos e sombreado fosco amplo ao inclinar',

  'Conté Crayon': 'Crayon conté',
  'Old Master Wax-Mineral Crayon — Creamy Life-Drawing Buildup & Crisp Gesso Tooth':
    'Crayon de cera e mineral dos mestres antigos: acúmulo cremoso em desenho de observação e dente nítido de gesso',

  'Animation Sketch Pencil': 'Lápis de esboço de animação',
  'Smooth Waxy Col-Erase Rough Pencil — Effortless Gesture Lines, Character Roughs & Clean Tooth':
    'Lápis Col-Erase de rascunho, suave e ceroso: linhas de gesto fluidas, rascunhos de personagem e dente limpo',

  'Hard Square Block-In': 'Blocagem quadrada dura',
  'Architectural Chisel Square — Crisp Facial Planes, Cast Shadows & Faceted Metallic Reflections':
    'Quadrado chanfrado arquitetônico: planos faciais nítidos, sombras projetadas e reflexos metálicos facetados',

  'Painterly Gouache Flat': 'Chato de guache pictórico',
  'Layered Opaque-Watercolor Flat — Overlapping Translucent Cloth Folds with Subtle Wet-Edge Pooling':
    'Chato de aquarela opaca em camadas: dobras de tecido translúcidas sobrepostas, com sutil acúmulo na borda úmida',

  'Hard Round Pressure Painter': 'Redondo duro sensível à pressão',
  'Pro Digital Painting Workhorse — Crisp Tapered Oval with Smooth Pressure Opacity & Perceptual Glazing':
    'Pincel versátil para pintura digital profissional: oval nítido e afinado com opacidade suave por pressão e veladuras perceptivas',

  'Silky Hair & Fur Locks': 'Mechas sedosas de cabelo e pelagem',
  'Tapered Multi-Strand Sable Hair Brush — Glossy Layered Bangs, Flowing Locks & Soft Fur':
    'Pincel de marta com vários fios e afinamento: franjas brilhantes em camadas, mechas fluidas e pelagem macia',

  'Dry-Brush Hair Sheen': 'Brilho de cabelo com pincel seco',
  'Textured Flat Highlight Bristle + Mineral Dual Brush — Luminous Crown Hair Sheen & Silk Shimmer':
    'Cerdas chatas texturizadas para realces com pincel duplo mineral: brilho luminoso no topo da cabeça e cintilação de seda',

  'Expressive Concept Bristle': 'Cerdas expressivas de conceito',
  '4-Tip Fractured Hog-Bristle + Dual Tooth — Sweeping Fantasy Cloaks, Moody Skies & Bold Concept Strokes':
    'Cerda de porco fraturada de 4 pontas com dente duplo: capas de fantasia amplas, céus sombrios e traços de conceito marcados',

  'Wedge & Chisel Painter': 'Pincel de cunha e chanfrado',
  'Asymmetric Diagonal Bevel Wedge — Razor Architectural Leading Corner & Soft Feathered Gouache Heel':
    'Cunha diagonal chanfrada assimétrica: canto de ataque arquitetônico preciso e calcanhar de guache suave e esfumado',

  'Soft Watercolor Wash': 'Aguada de aquarela suave',
  'Organic Translucent Mop Glaze — Wet-Edge Pigment Pooling & Delicate Cold-Press Bloom':
    'Veladura orgânica translúcida com mop: acúmulo de pigmento na borda úmida e eflorescência delicada em papel prensado a frio',

  'Silky Blush & Skin Airbrush': 'Aerógrafo de blush e pele',
  'Perceptual Subsurface Skin Airbrush — Luminous Cheek Blush, Nose Warmth & Silky Atmospheric Halos':
    'Aerógrafo de pele com subsuperfície perceptiva: blush luminoso nas bochechas, calor no nariz e halos atmosféricos sedosos',

  'Metallic & Gold Impasto': 'Impasto metálico e dourado',
  'Crisp Hammered-Facet Lozenge — Gold Coins, Chrome Chokers, Wet Lip Highlights & Eye Catchlights':
    'Losango nítido facetado martelado: moedas de ouro, gargantilhas cromadas, brilhos úmidos nos lábios e reflexos nos olhos',

  'Charcoal Blending Stump': 'Esfuminho de carvão',
  'Rolled-Paper Tortillon Stump — Rubs Charcoal & Graphite into Velvety Shadows While Keeping Paper Tooth':
    'Esfuminho de papel enrolado: esfrega carvão e grafite em sombras aveludadas sem perder o dente do papel',

  'Painterly Gouache Melter': 'Fusão de guache pictórica',
  'Feathered Flat Gouache Blender — Softens Hard Folds & Hair-to-Skin Transitions Without Plastic Blur':
    'Esfumador chato de guache com bordas suaves: suaviza dobras duras e transições de cabelo para pele sem desfoque plástico',

  'Atmospheric Mist & Smoke Smudge': 'Borrar névoa e fumaça atmosféricas',
  'Turbulent Cloud-Wisp Smudger — Pulls Paint into Curling Dark Smoke, Magic Vapor & Drifting Fog':
    'Pincel de borrar com fiapos de nuvem turbulentos: arrasta a tinta em fumaça escura ondulante, vapor mágico e neblina à deriva',

  'Palette Knife Smudge': 'Borrar com espátula',
  'Sharp-Edged Knife Scraper Blender — Pulls Crisp Architectural Paint Planes, Water & Cloth Streaks':
    'Esfumador raspador de espátula de borda afiada: arrasta planos de tinta arquitetônicos nítidos, água e estrias de tecido',

  'Wide Hog-Bristle Flat': 'Chato largo de cerda de porco',
  'Broad Chiseled Alla-Prima Hog Flat — Bold Architectural 3D Oil Planes with Crisp Paint Ridges':
    'Chato largo e chanfrado de cerda de porco alla prima: planos a óleo tridimensionais e marcados, com cristas de tinta nítidas',

  'Splayed Bristle Fan': 'Leque de cerdas abertas',
  'Wide Splayed Physical Fan Brush — Organic Foliage, Pine Needles, Grass & Expressive Hair Sweeps':
    'Pincel leque físico largo e aberto: folhagem orgânica, agulhas de pinheiro, grama e varridas expressivas de cabelo',

  'Sumi Ink Wash': 'Aguada de tinta sumi',
  'Fluid East Asian Sumi Bristle — Rich Wet-Edge Paper Bloom with Dry Flying-White Exhaustion':
    'Cerdas sumi fluidas do leste asiático: eflorescência rica de borda úmida no papel, com esgotamento de branco voado a seco',

  'Matte Casein & Tempera': 'Caseína e têmpera foscas',
  'Velvety Zero-Gloss Casein Illustration Paint — Opaque Creamy Coverage & Dry Gesso Scumble':
    'Tinta de caseína para ilustração, aveludada e sem brilho: cobertura opaca e cremosa e esfregaço seco de gesso',

  'Painterly Canopy Leaves': 'Folhas de copa pictóricas',
  '4-Tip Hand-Painted Botanical Leaves — Scattered Forest Canopies with Subtle Sunlight Color Jitter':
    'Folhas botânicas pintadas à mão com 4 pontas: copas de floresta espalhadas, com sutil tremulação de cor da luz do sol',

  'Bokeh Soft Leaves': 'Folhas suaves em bokeh',
  'Out-of-Focus Depth-of-Field Leaves — Cinematic Foreground Framing & Drifting Wind-Blown Foliage':
    'Folhas fora de foco por profundidade de campo: enquadramento cinematográfico em primeiro plano e folhagem levada pelo vento',

  'Skin Freckles & Pores': 'Sardas e poros',
  '4-Tip Organic Micro-Constellations — Realistic Portrait Freckles, Nose-Bridge Speckle & Skin Pores':
    'Microconstelações orgânicas de 4 pontas: sardas realistas de retrato, salpicos no nariz e poros da pele',

  'Dark Smoke & Vapor': 'Fumaça escura e vapor',
  '4-Tip Domain-Warped Turbulent Smoke + Dual Erosion Mask — Necrotic Tendrils, Fog & Magic Mist':
    'Fumaça turbulenta com distorção de domínio de 4 pontas e máscara de erosão dupla: tentáculos necróticos, neblina e névoa mágica',

  'Craggy Rock & Weathered Bone': 'Rocha e osso desgastado',
  '4-Tip Fractured Mineral Shards + Dual Tooth — Jagged Mountains, Skull Pauldrons & Ancient Metal':
    'Lascas minerais fraturadas de 4 pontas com dente duplo: montanhas recortadas, ombreiras de caveira e metal antigo',

  'Ash, Embers & Ink Spatter': 'Cinzas, brasas e respingos de tinta',
  '4-Tip Organic Splatter Constellations — Swirling Fire Embers, Volcanic Ash, Snow & Ink Spray':
    'Constelações orgânicas de respingos de 4 pontas: brasas de fogo rodopiantes, cinzas vulcânicas, neve e borrifos de tinta',

  'Painterly Cumulus Clouds': 'Nuvens cúmulo pictóricas',
  '4-Tip Sculpted Sky Puffs — Crisp Sunlit Upper Billows & Soft Atmospheric Bases for Epic Skies':
    'Nuvens esculpidas de 4 pontas: topos nítidos iluminados pelo sol e bases atmosféricas suaves para céus épicos',

  'Woven Cloth & Brocade Grain': 'Tecido e brocado',
  'Cross-Woven Textile & Twill Pad — Embroidered Sleeves, Medieval Cloaks & Tapestry Weave Highlights':
    'Almofada de tecido entrelaçado e sarja: mangas bordadas, capas medievais e realces de trama de tapeçaria',

  'Luminous Magic & Rim Glow': 'Magia luminosa e brilho de recorte',
  'Optical Add-Glow Point-Spread Bloom — Glowing Magic Lanterns, Backlit Rim Light & Sunbeams':
    'Brilho de dispersão de pontos com adição óptica: lanternas mágicas brilhantes, luz de recorte em contraluz e raios de sol',

  'Fine Film & Stipple Dust': 'Granulação fina de filme e pó pontilhado',
  '3-Tip Stochastic Micro-Stipple Dust — Tactile Portrait Film Grain, Dust Motes & Subtle Finish':
    'Pó de micropontilhado estocástico de 3 pontas: granulação de filme tátil para retrato, partículas de poeira e acabamento sutil',

  // ===========================================================================
  // 5. Built-in Decoration Brushes (decorationBrushes.ts — 26 Presets)
  // ===========================================================================
  Building: 'Edifícios',
  'Multi-tip manga cityscape buildings with primary outline and secondary fill':
    'Edifícios de paisagem urbana de mangá com várias pontas, com contorno principal e preenchimento secundário',

  Cloud: 'Nuvens',
  'Soft scattered cloud clusters for sky backgrounds':
    'Grupos de nuvens suaves e dispersas para fundos de céu',

  Grass: 'Grama',
  'Randomized grass tuft scatter for ground and foliage':
    'Tufos de grama dispersos aleatoriamente para solo e folhagem',

  Trees: 'Árvores e floresta',
  'Multi-tip tree silhouettes for instant forest backgrounds':
    'Silhuetas de árvores com várias pontas para fundos de floresta instantâneos',

  'Star Lace': 'Renda de estrelas',
  'Continuous ribbon star-pattern lace trim':
    'Barrado de renda contínuo em fita com padrão de estrelas',

  'Sakura Lace': 'Renda de sakura',
  'Continuous ribbon cherry-petal lace trim':
    'Barrado de renda contínuo em fita com padrão de pétalas de cerejeira',

  'Cross Lace': 'Renda de cruzes',
  'Continuous ribbon gothic cross lace trim':
    'Barrado de renda contínuo em fita com padrão gótico de cruzes',

  'Rope Ribbon': 'Fita de corda',
  'Dual-tone twisted rope ribbon trim':
    'Barrado de fita de corda torcida em dois tons',

  'Sheer Scallop': 'Festonê translúcido',
  'Dual-tone delicate sheer scalloped lace ribbon':
    'Fita de renda festonê delicada e translúcida em dois tons',

  'Scallop Trim Lace': 'Renda com barrado festonê',
  'Dual-tone scalloped trim lace ribbon':
    'Fita de renda com barrado festonê em dois tons',

  'Scallop Lace': 'Renda festonê',
  'Dual-tone classic scallop lace ribbon':
    'Fita de renda festonê clássica em dois tons',

  'Ornate Scallop': 'Festonê ornamentado',
  'Dual-tone ornate scalloped lace ribbon':
    'Fita de renda festonê ornamentada em dois tons',

  'Simple Lace': 'Renda simples',
  'Dual-tone clean simple lace trim ribbon':
    'Fita de barrado de renda simples e limpa em dois tons',

  'Decorative Rope': 'Corda decorativa',
  'Dual-tone braided decorative cord ribbon':
    'Fita de cordão decorativo trançado em dois tons',

  'Rose Trim': 'Barrado de rosas',
  'Dual-tone rose floral lace trim ribbon':
    'Fita de barrado de renda floral de rosas em dois tons',

  'Standard Lace 1': 'Renda padrão 1',
  'Detailed eyelet ribbon lace trim':
    'Barrado de renda em fita detalhado com padrão de ilhós',

  'Standard Lace 2': 'Renda padrão 2',
  'Wide floral scallop ribbon lace':
    'Renda em fita larga com festonê floral',

  'Standard Lace 3': 'Renda padrão 3',
  'Fine scalloped border ribbon lace':
    'Renda em fita com borda festonê fina',

  'Standard Lace 4': 'Renda padrão 4',
  'Ornate embroidery ribbon lace':
    'Renda em fita com bordado ornamentado',

  'Standard Lace 5': 'Renda padrão 5',
  'Delicate frill border ribbon lace':
    'Renda em fita com borda de babados delicada',

  'Standard Lace 6': 'Renda padrão 6',
  'Layered crochet ribbon lace':
    'Renda em fita de crochê em camadas',

  'Classic Lace': 'Renda clássica',
  'Classic frilled ribbon lace':
    'Renda em fita clássica com babados',

  Bloodstain: 'Manchas de sangue',
  'Multi-tip directional splatter and bloodstain spray':
    'Respingo direcional e borrifo de manchas de sangue com várias pontas',

  Cherry: 'Pétalas de cerejeira',
  'Dual-tone fluttering cherry blossom petals':
    'Pétalas de flor de cerejeira esvoaçantes em dois tons',

  Feather: 'Difusão',
  'Multi-tip floating feathers with gentle spray scatter':
    'Penas flutuantes com várias pontas e dispersão suave de borrifo',

  Roses: 'Rosas',
  'Multi-tip dual-tone blooming roses scatter':
    'Rosas desabrochando com várias pontas e dois tons, dispersas',

  // ===========================================================================
  // 6. Surface Texture Library, Gradient Presets, Pressure Curve & Font Labels
  // ===========================================================================
  'Linen Canvas': 'Tela de linho',
  'High-DPI woven primed Belgian linen with spun fibers & slubs':
    'Linho belga preparado e tecido em alta resolução, com fibras fiadas e nós',

  'Coarse Burlap': 'Juta grossa',
  'Heavy twisted-yarn rustic canvas weave with deep valleys':
    'Trama rústica de tela de fio grosso torcido, com vales profundos',

  'Fine Cotton': 'Tela de algodão fina',
  'Smooth tight-weave primed cotton duck with gesso micro-tooth':
    'Lona de algodão preparada de trama fechada e lisa, com microdente de gesso',

  'Cold-Press Paper': 'Papel prensado a frio',
  'Domed cotton fibers with granulating micro-valleys':
    'Fibras de algodão abauladas com microvales que granulam o pigmento',

  'Rough Pastel': 'Papel pastel áspero',
  'Toothy laid charcoal and pastel paper with crisp ridges':
    'Papel vergê com dente para carvão e pastel, de cristas nítidas',
  'Toothy laid charcoal and pastel paper with organic hand-drifted ribs':
    'Papel vergê com dente para carvão e pastel, com nervuras orgânicas feitas à mão',

  'Gesso Board': 'Placa com gesso',
  'Cross-brushed primed wood panel with fine bristle striations':
    'Painel de madeira preparado com pincelada cruzada e finas estrias de cerdas',

  'Stipple Grain': 'Grão pontilhado',
  'Organic high-DPI mineral & fine film grain':
    'Grão mineral e de filme fino em alta resolução, de aspecto orgânico',

  'Sketch Tooth': 'Papel de esboço',
  'Natural dual-scale cold-press cotton graphite drawing paper':
    'Papel de desenho de algodão prensado a frio com dente natural de dupla escala, para grafite',

  'Sanded Pastel': 'Papel pastel lixado',
  'Fine mineral-grit sanded chalk and pastel board with crisp micro-peaks':
    'Placa lixada de grão mineral fino para giz e pastel, com microcristas nítidas',

  'Portrait Linen': 'Linho para retrato',
  'Tight classical portrait linen with organic hand-loomed weave':
    'Linho clássico para retrato, de trama fechada e tecelagem orgânica feita à mão',

  'Primed Panel': 'Painel de madeira preparado',
  'Gessoed vertical wood painting panel with subtle luminous grain':
    'Painel vertical de madeira para pintura, com gesso e sutil grão luminoso',

  'Surface Texture': 'Textura de superfície',

  // Gradient Presets
  'FG to BG': 'Principal para fundo',
  'FG to Clear': 'Principal para transparente',
  Sunset: 'Pôr do sol',
  Chrome: 'Interface',
  Spectrum: 'Espectro',

  // Pressure Curve Preset Labels
  'G-Pen S-Curve': 'Pena G, curva em S',
  'Soft Touch': 'Toque suave',
  'Firm Nib': 'Bico firme',
  'Steep Threshold': 'Limiar acentuado',

  // Text Font Preset Labels
  'Sans Clean': 'Sem serifa limpa',
  'Segoe UI / System': 'Segoe UI / sistema',
  'Arial / Helvetica': 'Arial / Helvetica',
  'Georgia Serif': 'Georgia serifada',
  'Manga / Comic': 'Mangá / HQ',
  'Impact (SFX)': 'Impact (onomatopeias)',
  Monospace: 'Monoespaçada',
  'Japanese Gothic (游ゴシック)': 'Gótica japonesa (游ゴシック)',
  'Japanese Mincho (游明朝)': 'Mincho japonesa (游明朝)',
  'Japanese UI Sans (BIZ UDゴシック)': 'Sem serifa japonesa para interface (BIZ UDゴシック)',
  'Japanese Manga (明朝・縦書き)': 'Mangá japonês (明朝・縦書き)',

  // ===========================================================================
  // 7. Sub-Tool List, Groups, Drag & Drop, Context Menus & Shortcuts
  // ===========================================================================
  'Sub Tool': 'Subferramenta',
  'Sub Tool Group': 'Grupo de subferramentas',
  'Sub Tool Shortcut': 'Atalho de subferramenta',
  'Sub Tool options for {name} (move group, shortcut, export)':
    'Opções de subferramenta para {name} (mover grupo, atalho, exportar)',
  '+ Group': '+ Grupo',
  '+ Add Sub Tools': '+ Adicionar subferramentas',
  '+ Create New Group': '+ Criar novo grupo',
  'New Group': 'Novo grupo',
  'New Group with Brush...': 'Novo grupo com pincel...',
  'Custom Group {n}': 'Grupo personalizado {n}',
  'Create Custom Sub Tool Group': 'Criar grupo de subferramentas personalizado',
  'Create Custom Sub Tool Group (click or drag any brush here)':
    'Criar grupo de subferramentas personalizado (clique ou arraste um pincel aqui)',
  'Created Sub Tool group "{name}"': 'Grupo de subferramentas "{name}" criado',
  'Created "{group}" with "{brush}"': 'Grupo "{group}" criado com "{brush}"',
  'Rename Group': 'Renomear grupo',
  'Delete Group': 'Excluir grupo',
  'Delete Sub Tool Group': 'Excluir grupo de subferramentas',
  'Delete custom group "{name}"?': 'Excluir o grupo personalizado "{name}"?',
  'Deleted group "{name}"': 'Grupo "{name}" excluído',
  'This removes the empty custom Sub Tool group.':
    'Isso remove o grupo personalizado de subferramentas vazio.',
  'Its 1 sub tool will safely return to their default sections.':
    'Sua única subferramenta voltará com segurança para a seção padrão.',
  'Its {count} sub tools will safely return to their default sections.':
    'Suas {count} subferramentas voltarão com segurança para as seções padrão.',
  'Cancel creating group': 'Cancelar criação do grupo',
  'Group Shortcut': 'Atalho do grupo',
  'Group Tag Color': 'Cor da etiqueta do grupo',
  'Group shortcut: {shortcut}': 'Atalho do grupo: {shortcut}',
  'Group: {name}': 'Grupo: {name}',
  'Tag:': 'Etiqueta:',
  'Color {label}': 'Cor {label}',
  'Move Group Left': 'Mover grupo para a esquerda',
  'Move Group Right': 'Mover grupo para a direita',
  'Move to Sub Tool Group': 'Mover para grupo de subferramentas',
  'Move to {group}': 'Mover para {group}',
  'Moved "{name}" to "{group}"': 'Pincel "{name}" movido para "{group}"',
  'Return to Default Section': 'Voltar para a seção padrão',
  'Returned "{name}" to default section': 'Pincel "{name}" devolvido à seção padrão',
  'Add or manage brushes in "{name}"': 'Adicionar ou gerenciar pincéis em "{name}"',
  'Assign brushes to “{name}”': 'Atribuir pincéis a “{name}”',
  'Drag any brush here or add sub tools':
    'Arraste um pincel para cá ou adicione subferramentas',
  'Drag any brush here to add to {label}':
    'Arraste um pincel para cá para adicioná-lo a {label}',
  'Show all Sub Tool groups': 'Mostrar todos os grupos de subferramentas',
  'Show all Decoration sub tools': 'Mostrar todas as subferramentas de decoração',
  '{label} sub tools — Drag any brush here to move it into {label}':
    'Subferramentas de {label} — arraste um pincel para cá para movê-lo para {label}',
  '{label} decoration brushes — Drag any brush here to move it into {label}':
    'Pincéis de decoração de {label} — arraste um pincel para cá para movê-lo para {label}',
  'Imported & custom brushes — Drag any brush here to move it into Imported':
    'Pincéis importados e personalizados — arraste um pincel para cá para movê-lo para Importados',
  '{name} (double-click to rename, right-click for options)':
    '{name} (clique duas vezes para renomear, clique com o botão direito para ver opções)',
  '{name}{shortcut} — Drag brushes here or right-click for options':
    '{name}{shortcut} — arraste pincéis para cá ou clique com o botão direito para ver opções',
  '{name} — {desc}{shortcut} · Drag to move or reorder':
    '{name} — {desc}{shortcut} · Arraste para mover ou reordenar',
  '{name}{shortcut} · Drag to move or reorder':
    '{name}{shortcut} · Arraste para mover ou reordenar',
  'Reorder (before)': 'Reordenar (antes)',
  'Reorder (after)': 'Reordenar (depois)',
  '{badge} brush': 'Pincel {badge}',
  'Options for "{name}"': 'Opções de "{name}"',
  'Options for {name}': 'Opções de {name}',
  'Create New Brush in Brush Studio': 'Criar novo pincel no Estúdio de pincéis',
  'Edit Active Brush in Brush Studio': 'Editar pincel ativo no Estúdio de pincéis',
  'Edit in Brush Studio': 'Editar no Estúdio de pincéis',
  'Open Brush Studio': 'Abrir Estúdio de pincéis',
  'Open Full Brush Studio': 'Abrir Estúdio de pincéis completo',
  'New Natural Brush': 'Novo pincel natural',
  'New Decoration Brush': 'Novo pincel de decoração',
  'Custom Brush': 'Pincel personalizado',
  '{name} Copy': 'Cópia de {name}',
  'Duplicate Active Brush': 'Duplicar pincel ativo',
  'Reset Brush to Default': 'Redefinir pincel para o padrão',
  'Reset Active Brush to Default': 'Redefinir pincel ativo para o padrão',
  'Reset brush to default': 'Redefinir pincel para o padrão',
  'Brush reset to default': 'Pincel redefinido para o padrão',
  'Delete Brush': 'Excluir pincel',
  'Delete brush': 'Excluir pincel',
  'Are you sure you want to delete this brush?': 'Tem certeza de que deseja excluir este pincel?',
  'This permanently removes the brush from your library and cannot be undone.':
    'Isso remove o pincel permanentemente da sua biblioteca e não pode ser desfeito.',
  'Import Brush': 'Importar pincel',
  'Import Brush...': 'Importar pincel...',
  'Import Brush (.inkb, .sut)': 'Importar pincel (.inkb, .sut)',
  'Drop .inkb / .sut': 'Solte um .inkb / .sut',
  'Importing...': 'Importando...',
  'Import failed': 'Falha na importação',
  'Brush Import Failed': 'Falha ao importar o pincel',
  'Failed to import brush file.': 'Não foi possível importar o arquivo de pincel.',
  'Import warning': 'Aviso de importação',
  'Imported custom brush': 'Pincel personalizado importado',
  'Imported "{name}"': 'Pincel "{name}" importado',
  'Imported brush "{name}"': 'Pincel "{name}" importado',
  'Imported "{name}" into "{group}"': 'Pincel "{name}" importado em "{group}"',
  'Imported "{name}" (Notice: {notice})': 'Pincel "{name}" importado (aviso: {notice})',
  'Imported "{name}" with {count} CSP import notices':
    'Pincel "{name}" importado com {count} avisos de importação do CSP',
  'Imported "{name}" with {count} CSP import notices — check inspector':
    'Pincel "{name}" importado com {count} avisos de importação do CSP — verifique o inspetor',
  '1 CSP import notice': '1 aviso de importação do CSP',
  '{count} CSP import notices': '{count} avisos de importação do CSP',
  'CSP Import Notices ({count})': 'Avisos de importação do CSP ({count})',
  'Export (.inkb)': 'Exportar (.inkb)',
  'Export .inkb': 'Exportar .inkb',
  'Export Brush (.inkb)': 'Exportar pincel (.inkb)',
  'Export Active Brush (.inkb)': 'Exportar pincel ativo (.inkb)',
  'Export {name} (.inkb)': 'Exportar {name} (.inkb)',
  'Exported {fileName}': '{fileName} exportado',
  'Export failed': 'Falha na exportação',
  'Brush Export Failed': 'Falha ao exportar o pincel',
  'Failed to export brush.': 'Não foi possível exportar o pincel.',
  'Saved brush "{fileName}"': 'Pincel "{fileName}" salvo',
  'Saved preset "{name}"': 'Predefinição "{name}" salva',

  // Sub-Tool Shortcut Modal
  'Set Shortcut...': 'Definir atalho...',
  'Set Shortcut for {target}': 'Definir atalho para {target}',
  'Close shortcut recorder': 'Fechar gravador de atalhos',
  'Current:': 'Atual:',
  'Press any key combination...': 'Pressione qualquer combinação de teclas...',
  'Supports Ctrl, {osKey}, Shift, Alt · Esc to cancel':
    'Aceita Ctrl, {osKey}, Shift e Alt · Esc para cancelar',
  '+ {osKey} Key': '+ tecla {osKey}',
  '+ {osKey} Key (Active)': '+ tecla {osKey} (ativa)',
  'Toggle {osKey} key modifier for the next key press':
    'Ativar/desativar a tecla modificadora {osKey} para o próximo pressionamento',
  '{shortcut} is already assigned to {targets}. Replace it?':
    '{shortcut} já está atribuído a {targets}. Substituir?',
  Replace: 'Substituir',
  'Clear Shortcut': 'Remover atalho',
  'Shortcut assigned: {shortcut}': 'Atalho atribuído: {shortcut}',
  'Shortcut cleared': 'Atalho removido',
  'Shortcut: {shortcut}': 'Atalho: {shortcut}',

  // ===========================================================================
  // 8. Quick Brush Panel & Settings
  // ===========================================================================
  'Quick Brush Panel': 'Painel de pincéis rápidos',
  'Quick-Access Brush Panel': 'Painel de pincéis de acesso rápido',
  'Quick Brush Panel Settings': 'Configurações do painel de pincéis rápidos',
  'Quick-Access Brush Panel Settings': 'Configurações do painel de pincéis de acesso rápido',
  'Close Quick Brush Settings': 'Fechar configurações de pincéis rápidos',
  'Show Quick-Access Brush Panel (Shift+B)': 'Mostrar painel de pincéis de acesso rápido (Shift+B)',
  'Hide Quick-Access Brush Panel (Shift+B)': 'Ocultar painel de pincéis de acesso rápido (Shift+B)',
  'Hide Quick Brush Panel': 'Ocultar painel de pincéis rápidos',
  'Hide Quick Brush Panel (Shift+B)': 'Ocultar painel de pincéis rápidos (Shift+B)',
  'Quick Brush Panel hidden (Shift+B to reopen)':
    'Painel de pincéis rápidos oculto (Shift+B para reabrir)',
  'Lock Quick Brush Panel': 'Bloquear painel de pincéis rápidos',
  'Unlock Quick Brush Panel': 'Desbloquear painel de pincéis rápidos',
  'Quick Brush Panel locked': 'Painel de pincéis rápidos bloqueado',
  'Quick Brush Panel unlocked': 'Painel de pincéis rápidos desbloqueado',
  'Lock Panel Position & Brushes': 'Bloquear posição do painel e pincéis',
  'Lock position & brush list': 'Bloquear posição e lista de pincéis',
  'Panel locked — unlock to drag or flip orientation':
    'Painel bloqueado — desbloqueie para arrastar ou inverter a orientação',
  'Drag to move panel • Double-click to flip Vertical / Horizontal':
    'Arraste para mover o painel • Clique duas vezes para alternar entre vertical e horizontal',
  'Panel Settings': 'Configurações do painel',
  'Panel Label': 'Rótulo do painel',
  'Panel Opacity': 'Opacidade do painel',
  'Show panel label (horizontal)': 'Mostrar rótulo do painel (horizontal)',
  'Show brush names': 'Mostrar nomes dos pincéis',
  'Category color accents': 'Destaques de cor por categoria',
  'Show Hide/Show UI button on bar': 'Mostrar botão de ocultar/mostrar interface na barra',
  'Keep visible when UI hidden (Tab)': 'Manter visível com a interface oculta (Tab)',
  'Stay on canvas when all palettes are hidden':
    'Permanecer na tela quando todas as paletas estiverem ocultas',
  'Show All Palettes': 'Mostrar todas as paletas',
  'Show All Palettes (Tab)': 'Mostrar todas as paletas (Tab)',
  'Hide All Other Palettes': 'Ocultar todas as outras paletas',
  'Hide All Other Palettes (Tab)': 'Ocultar todas as outras paletas (Tab)',
  'Snap to Edge': 'Encaixar na borda',
  'Reset Panel': 'Redefinir painel',
  'Quick Brush Panel reset to defaults': 'Painel de pincéis rápidos redefinido para o padrão',
  Orientation: 'Orientação',
  'Tile Size': 'Tamanho da miniatura',
  'Preview Style': 'Estilo de pré-visualização',
  'Stroke Curve': 'Curva do traço',
  'Pinned ({count})': 'Fixados ({count})',
  'Brushes ({count})': 'Pincéis ({count})',
  'Add Active': 'Adicionar ativo',
  'Active Pinned': 'Ativo já fixado',
  '+ Pin Eraser': '+ Fixar borracha',
  'Eraser Pinned': 'Borracha fixada',
  'Clear all pinned brushes': 'Limpar todos os pincéis fixados',
  'No brushes pinned yet. Pick any brush below or click the star in Sub Tool.':
    'Nenhum pincel fixado ainda. Escolha um pincel abaixo ou clique na estrela em Subferramenta.',
  'Add brushes to Quick-Access Brush Panel': 'Adicionar pincéis ao painel de pincéis de acesso rápido',
  'Add {name} to Quick Brush Panel': 'Adicionar {name} ao painel de pincéis rápidos',
  'Added "{name}" to Quick Brush Panel': 'Pincel "{name}" adicionado ao painel de pincéis rápidos',
  'Added "{name}" to Quick Brushes': 'Pincel "{name}" adicionado aos pincéis rápidos',
  '"{name}" is already in Quick Brushes': 'O pincel "{name}" já está nos pincéis rápidos',
  'Pin to Quick Brushes': 'Fixar nos pincéis rápidos',
  '+ Pin to Quick Brushes': '+ Fixar nos pincéis rápidos',
  'Unpin from Quick Brushes': 'Desafixar dos pincéis rápidos',
  'Remove from Quick Brushes': 'Remover dos pincéis rápidos',
  'Remove from Panel': 'Remover do painel',
  'Remove {name}': 'Remover {name}',
  'Remove {name} from Quick Brush Panel': 'Remover {name} do painel de pincéis rápidos',
  'Remove {name} from Quick Brushes': 'Remover {name} dos pincéis rápidos',
  'Removed "{name}" from Quick Brush Panel': 'Pincel "{name}" removido do painel de pincéis rápidos',
  'Removed "{name}" from Quick Brushes': 'Pincel "{name}" removido dos pincéis rápidos',
  'Manage Brushes...': 'Gerenciar pincéis...',
  'Search brushes...': 'Buscar pincéis...',
  'Search brushes to add...': 'Buscar pincéis para adicionar...',
  'Search brush presets': 'Buscar predefinições de pincel',
  'No matching brushes': 'Nenhum pincel correspondente',
  'Move Up': 'Mover para cima',
  'Move Down': 'Mover para baixo',
  'Move Left': 'Mover para a esquerda',
  'Move Right': 'Mover para a direita',
  'Move earlier': 'Mover para antes',
  'Move later': 'Mover para depois',

  // ===========================================================================
  // 9. Brush Size Palette, Floating Brush Pill, Pressure Curve & Pigment Blend
  // ===========================================================================
  'Brush Size': 'Tamanho do pincel',
  'Brush size [{name}]': 'Tamanho do pincel [{name}]',
  'Brush Size Options': 'Opções de tamanho do pincel',
  'Current: {size} px': 'Atual: {size} px',
  'Reset Size to Default': 'Redefinir tamanho para o padrão',
  'Brush Size ([ / ]): {size}px': 'Tamanho do pincel ([ / ]): {size}px',
  'Brush Size: {size}px (Drag · Shift for fine · Double-click to reset)':
    'Tamanho do pincel: {size}px (arraste · Shift para ajuste fino · clique duas vezes para redefinir)',
  'Opacity: {pct}% (Drag · Shift for fine · Double-click to reset)':
    'Opacidade: {pct}% (arraste · Shift para ajuste fino · clique duas vezes para redefinir)',
  'Strength: {pct}% (Drag · Shift for fine · Double-click to reset)':
    'Intensidade: {pct}% (arraste · Shift para ajuste fino · clique duas vezes para redefinir)',
  'Active Color (Click to swap Primary/Secondary)':
    'Cor ativa (clique para trocar principal/secundária)',
  'Swap Primary and Secondary Colors': 'Trocar cor principal e secundária',
  'Paint with Transparent Ink (C)': 'Pintar com tinta transparente (C)',
  'Erase Ink': 'Tinta transparente',
  'Color On': 'Tinta colorida',

  // Pressure Curve Editor
  'Global Pen Pressure Curve': 'Curva global de pressão da caneta',
  'Output Y / Input X': 'Saída Y / entrada X',
  'Input 0%': 'Entrada 0%',
  'In {inPct}% -> Out {outPct}%': 'Entrada {inPct}% -> saída {outPct}%',
  'Live Stylus Test Strip': 'Faixa de teste da caneta ao vivo',
  'Clear test strip': 'Limpar faixa de teste',
  'Draw with pen (or drag left-to-right with mouse) to test size & opacity':
    'Desenhe com a caneta (ou arraste com o mouse da esquerda para a direita) para testar tamanho e opacidade',
  'Click curve to add point, drag to adjust, double-click interior point to remove':
    'Clique na curva para adicionar um ponto, arraste para ajustar e clique duas vezes em um ponto intermediário para removê-lo',

  // Pigment Blend Control
  'Color Blending': 'Mistura de cores',
  Blending: 'Mistura',
  'Pigment Strength': 'Intensidade do pigmento',
  Pigment: 'Pigmento',
  Regular: 'RGB normal',
  'Blue + Yellow': 'Azul + amarelo',
  'Navy + White': 'Azul-marinho + branco',
  'Crimson + Yellow': 'Carmesim + amarelo',
  'FG + BG': 'Principal + fundo',
  '{pair} (Pigment {pct}%) — Click to cycle preview colors':
    '{pair} (Pigmento {pct}%) — clique para alternar as cores da pré-visualização',
  '{pair} (Regular RGB) — Click to cycle preview colors':
    '{pair} (RGB normal) — clique para alternar as cores da pré-visualização',

  // ===========================================================================
  // 10. Brush Studio Modal, Scratchpad, Primary & Secondary Tabs
  // ===========================================================================
  'Brush Studio': 'Estúdio de pincéis',
  'Brush Studio — {name}': 'Estúdio de pincéis — {name}',
  'Brush Studio Sections': 'Seções do Estúdio de pincéis',
  'Close Brush Studio (Esc)': 'Fechar Estúdio de pincéis (Esc)',
  'Shape & Bristles': 'Forma e cerdas',
  'Stroke & Taper': 'Traço e afinamento',
  'Texture & Grain': 'Textura e grão',
  'Dual Brush': 'Pincel duplo',
  'Impasto & Wet': 'Impasto e umidade',
  'Sensor Matrix': 'Matriz de sensores',
  'About & Presets': 'Sobre e predefinições',
  'Save New': 'Salvar novo',
  'Save New Preset': 'Salvar como nova predefinição',
  'Reset All Brush Settings': 'Redefinir todas as configurações do pincel',

  // Scratchpad
  'Sumi Ink': 'Tinta sumi',
  'Prussian Blue': 'Azul da Prússia',
  'Vermilion Red': 'Vermelhão',
  'Cadmium Yellow': 'Amarelo de cádmio',
  'Ultramarine Violet': 'Violeta ultramar',
  'Paper White Surface': 'Superfície branco papel',
  'Mid-Grey Surface': 'Superfície cinza médio',
  'Dark Studio Surface': 'Superfície escura de estúdio',
  'Scratchpad Surface': 'Superfície da área de teste',
  Grey: 'Cinza',
  'Test ink: {label}': 'Tinta de teste: {label}',
  'Use active foreground color': 'Usar a cor principal ativa',
  'Active foreground ink ({color})': 'Tinta principal ativa ({color})',
  'Clear Scratchpad': 'Limpar área de teste',
  'Wash dirty pigment off bristles': 'Lavar o pigmento sujo das cerdas',
  Clean: 'Lavar',
  '{surface} — Draw & overlap strokes': '{surface} — desenhe e sobreponha traços',
  '{pct}% spc': 'Espaç. {pct}%',
  '{pct}% load': 'Carga {pct}%',

  // Primary Tabs — Shape & Bristles
  'Engine & Tip Profile': 'Motor e perfil da ponta',
  'Render Mode': 'Modo de renderização',
  Stamp: 'Carimbo',
  'Bristle Ribbon': 'Fita de cerdas',
  'Bristle Hybrid': 'Cerdas híbridas',
  'Primary Tip Shape': 'Forma da ponta principal',
  'Upload Tip': 'Carregar ponta',
  'Use Rake Tip': 'Usar ponta de pente',
  'Multi-Tip Atlas': 'Atlas de várias pontas',
  'Combine up to 16 sequential or random tip shapes':
    'Combina até 16 formas de ponta em sequência ou aleatórias',
  '{count} tips': '{count} pontas',
  'Add Tip': 'Adicionar ponta',
  'Sub-Tip Order': 'Ordem das subpontas',
  Sequential: 'Sequencial',
  'Remove sub-tip {n}': 'Remover subponta {n}',
  'Bristle Architecture': 'Arquitetura das cerdas',
  '{count} strands': '{count} fios',
  'Brush Tip Profile': 'Perfil da ponta do pincel',
  Round: 'Redondo',
  Flat: 'Plano',
  Filbert: 'Língua de gato (filbert)',
  Rake: 'Pente (rake)',
  'Bristle Count': 'Número de cerdas',
  'Bristle Clumping': 'Aglomeração das cerdas',
  Stiffness: 'Rigidez',
  'Pressure / Tilt Splay': 'Abertura por pressão e inclinação',
  'Strand Irregularity': 'Irregularidade dos fios',
  'Tip Geometry & Orientation': 'Geometria e orientação da ponta',
  'Thickness (Aspect)': 'Espessura (proporção)',
  'Thickness Axis': 'Eixo da espessura',
  'Tip Angle': 'Ângulo da ponta',
  Tip: 'Ponta',
  '{label} active': 'Recurso ativo: {label}',
  'Angle Dynamics': 'Dinâmica de ângulo',
  'This brush rotates': 'Este pincel gira',
  'Rotate the brush cursor preview to track brush direction':
    'Gira a pré-visualização do cursor do pincel para acompanhar a direção do pincel',
  'Rotate the brush cursor silhouette as you move to track brush direction':
    'Gira a silhueta do cursor do pincel durante o movimento para acompanhar a direção do pincel',
  'Flip Horizontal': 'Inverter horizontalmente',
  'Flip Vertical': 'Inverter verticalmente',
  'Flip H': 'Inverter H',
  'Flip V': 'Inverter V',
  'Blend Tips': 'Mistura de pontas',

  // Primary Tabs — Stroke & Taper
  'Stroke Path & Smoothing': 'Trajetória e suavização do traço',
  'Gap (Spacing)': 'Intervalo (espaçamento)',
  'Brush Density': 'Densidade do pincel',
  'Adjust by Gap': 'Ajustar pelo intervalo',
  'Streamline / Stabilization': 'Estabilização do traço',
  'Post-Correction': 'Correção posterior',
  'Sharp Angles': 'Ângulos agudos',
  'Preserve crisp corners instead of rounding':
    'Preserva cantos nítidos em vez de arredondá-los',
  'Bezier Smoothing': 'Suavização Bézier',
  'Anti-Aliasing': 'Antisserrilhamento',
  'Anti-aliasing': 'Antisserrilhamento',
  'Anti-Alias': 'Antisserrilhamento',
  Weak: 'Fraco',
  Med: 'Média',
  Strong: 'Forte',
  'Taper In & Taper Out': 'Afinamento inicial e final',
  'Enable Taper In': 'Ativar afinamento inicial',
  'Taper In Length': 'Comprimento do afinamento inicial',
  'Start Sharpness': 'Nitidez inicial',
  'Enable Taper Out': 'Ativar afinamento final',
  'Taper Out Length': 'Comprimento do afinamento final',
  'End Sharpness': 'Nitidez final',
  'Taper In': 'Afinamento inicial',
  'Taper Out': 'Afinamento final',
  'Taper Length': 'Comprimento do afinamento',
  'Affect Size': 'Afetar tamanho',
  'Affect Density / Opacity': 'Afetar densidade/opacidade',
  'Affect Paint Load (Dry Tail)': 'Afetar carga de tinta (cauda seca)',
  'Spraying Effect': 'Efeito de spray',
  'Particle Size': 'Tamanho da partícula',
  'Spray Density': 'Densidade do spray',
  Spray: 'Spray',

  // Primary Tabs — Texture & Grain
  'Surface Texture Library': 'Biblioteca de texturas de superfície',
  '512 × 512 seamless grain': 'Grão contínuo de 512 × 512',
  '1024 × 1024 seamless grain': 'Grão contínuo de 1024 × 1024',
  'Upload PNG': 'Carregar PNG',
  'Grain & Paper Physics': 'Física do grão e do papel',
  'Grain Depth / Intensity': 'Profundidade/intensidade do grão',
  'Texture Scale': 'Escala da textura',
  'Texture Mode': 'Modo de textura',
  'Texture Blend Mode': 'Modo de mesclagem da textura',
  'Spatial Grain Mapping': 'Mapeamento espacial do grão',
  Fixed: 'Fixo à tela',
  'Dry-Brush Valley Cutoff': 'Corte de vales com pincel seco',
  'Valley Penetration Curve': 'Curva de penetração nos vales',
  'Invert Texture': 'Inverter textura',

  // Primary Tabs — Dual Brush
  'Dual Brush Compositing': 'Composição do pincel duplo',
  'Modulate primary tip with a secondary tip shape':
    'Modula a ponta principal com uma forma de ponta secundária',
  'Enable Dual Brush': 'Ativar pincel duplo',
  'Composite Blend Mode': 'Modo de mesclagem da composição',
  'Dual Tip': 'Ponta secundária',
  'Import PNG/WebP': 'Importar PNG/WebP',
  'Dual Scale': 'Escala do pincel duplo',
  'Dual Spacing': 'Espaçamento do pincel duplo',
  'Dual Scatter': 'Dispersão do pincel duplo',
  'Dual Angle': 'Ângulo do pincel duplo',
  'Secondary Dual Grain': 'Grão secundário do pincel duplo',
  'Dual Grain Depth': 'Profundidade do grão do pincel duplo',

  // Secondary Tabs — Natural Paint & Mixing
  'Natural Paint Engine': 'Motor de pintura natural',
  'Per-bristle pigment mixing, load capacity & dry-brush':
    'Mistura de pigmento por cerda, capacidade de carga e pincel seco',
  'Enable Natural Paint & Wet Mixing': 'Ativar pintura natural e mistura úmida',
  'Mixing Mode': 'Modo de mistura',
  'Pigment & Reservoir Physics': 'Física do pigmento e do reservatório',
  'Paint Load': 'Carga de tinta',
  'Wetness / Pickup': 'Umidade/coleta de cor',
  'Depletion Rate': 'Taxa de esgotamento',
  Viscosity: 'Viscosidade',
  'Charge per Pressure': 'Recarga por pressão',
  'Per-Bristle Spatial Mixing': 'Mistura espacial por cerda',
  'Each bristle picks up & drags local canvas color streaks':
    'Cada cerda coleta e arrasta estrias da cor local da tela',
  'Auto-Clean After Stroke': 'Limpar automaticamente após o traço',
  'Off keeps picked-up pigment on bristles across strokes':
    'Quando desativado, mantém o pigmento coletado nas cerdas entre os traços',
  'Optical Blend Blur': 'Desfoque de mistura óptica',
  'Isotropic smoothing on picked-up canvas color':
    'Suavização isotrópica da cor da tela coletada',
  'Optical Blur': 'Desfoque óptico',
  'Blur Strength': 'Intensidade do desfoque',
  'Blending & Mixing': 'Mistura e combinação',
  'Color Mixing': 'Mistura de cores',
  'Amount of Paint': 'Quantidade de tinta',
  'Density of Paint': 'Densidade da tinta',
  'Color Stretch': 'Arraste de cor',

  // Secondary Tabs — Impasto & Wet Edge
  '3D Impasto Relief': 'Relevo de impasto 3D',
  'Real-time paint heightmap with directional lighting & sheen':
    'Mapa de altura da tinta em tempo real, com iluminação direcional e brilho',
  'Enable 3D Impasto Relief': 'Ativar relevo de impasto 3D',
  'Impasto Depth': 'Profundidade do impasto',
  'Bristle Groove Relief': 'Relevo dos sulcos das cerdas',
  'Edge Ridge Buildup': 'Acúmulo de cristas na borda',
  'Gloss / Oil Sheen': 'Brilho/lustro oleoso',
  'Relief Lighting Contrast': 'Contraste da iluminação do relevo',
  'Watercolor Wet Edge & Granulation': 'Borda úmida e granulação da aquarela',
  'Watercolor Edge': 'Borda de aquarela',
  'Edge Width': 'Largura da borda',
  'Wet Edge Strength': 'Intensidade da borda úmida',
  'Wet Edge Radius': 'Raio da borda úmida',
  'Paper-Valley Granulation': 'Granulação nos vales do papel',

  // Secondary Tabs — Dynamics & Sensor Matrix
  'Sensor-to-Property Matrix': 'Matriz de sensores e propriedades',
  'Flow / Density': 'Fluxo/densidade',
  'Bristle Splay': 'Abertura das cerdas',
  'Grain Depth': 'Profundidade do grão',
  Scatter: 'Dispersão',
  'Stylus Pressure': 'Pressão da caneta',
  'Tilt Altitude': 'Inclinação (altitude)',
  'Tilt Azimuth': 'Inclinação (azimute)',
  'Stroke Velocity': 'Velocidade do traço',
  'Stroke Distance': 'Distância do traço',
  'Random Variance': 'Variação aleatória',
  'Minimum at Zero Pressure': 'Mínimo com pressão zero',
  'Response Curve': 'Curva de resposta',
  'Stamp & Color Jitter': 'Tremulação do carimbo e da cor',
  'Size Jitter': 'Tremulação do tamanho',
  'Angle Jitter': 'Tremulação do ângulo',
  'Roundness Jitter': 'Tremulação do arredondamento',
  'Flow Jitter': 'Tremulação do fluxo',
  'Scatter Both Axes': 'Dispersão nos dois eixos',
  'Color Jitter': 'Tremulação da cor',
  'Enable Color Dynamics': 'Ativar dinâmica de cor',
  'Hue Jitter': 'Tremulação do matiz',
  'Saturation Jitter': 'Tremulação da saturação',
  'Lightness Jitter': 'Tremulação da luminosidade',
  'Temperature Jitter': 'Tremulação da temperatura',
  'FG / BG Mix': 'Mistura principal/fundo',
  'FG/BG': 'Principal/fundo',

  // Secondary Tabs — About & Presets
  'Brush Identity': 'Identidade do pincel',
  'Brush Name': 'Nome do pincel',
  Category: 'Categoria',
  Description: 'Descrição',
  "Describe this brush's physical feel, bristle setup, or surface interaction...":
    'Descreva a sensação física deste pincel, a configuração das cerdas ou a interação com a superfície...',
  'Preset & File Actions': 'Ações de predefinições e arquivos',

  // Image/Brush Format Errors
  'Failed to read image file.': 'Não foi possível ler o arquivo de imagem.',
  'Unsupported or corrupted image file.': 'Arquivo de imagem não compatível ou corrompido.',
  'Ink Studio Brush': 'Pincel do Ink Studio',
  'Save Brush As': 'Salvar pincel como',
  'Invalid .inkb file: file is empty.': 'Arquivo .inkb inválido: o arquivo está vazio.',
  'Invalid .inkb file: exceeds 25 MB safety limit.':
    'Arquivo .inkb inválido: excede o limite de segurança de 25 MB.',
  'Invalid .inkb file: unrecognized format header.':
    'Arquivo .inkb inválido: cabeçalho de formato não reconhecido.',
  'Invalid .inkb file: corrupted archive.':
    'Arquivo .inkb inválido: arquivo compactado corrompido.',
  'Invalid .inkb file: missing or oversized brush.json.':
    'Arquivo .inkb inválido: brush.json ausente ou grande demais.',
  'Invalid .inkb file: payload too large.':
    'Arquivo .inkb inválido: dados grandes demais.',
  'Invalid .inkb file: malformed JSON payload.':
    'Arquivo .inkb inválido: dados JSON malformados.',
  'Invalid .inkb file: root must be an object.':
    'Arquivo .inkb inválido: a raiz deve ser um objeto.',
  'Unsupported .inkb brush version: {version}':
    'Versão de pincel .inkb não compatível: {version}',
  'Invalid .inkb file: missing brush definition.':
    'Arquivo .inkb inválido: definição do pincel ausente.',

  // ===========================================================================
  // 11. Tool Options Bar & Tool Property Inspector (All Tools)
  // ===========================================================================
  'Contextual Tool Options': 'Opções contextuais da ferramenta',
  'Hide Tool Options Bar': 'Ocultar barra de opções da ferramenta',
  'Hide Tool Options Bar (Window → Tool Options Bar)':
    'Ocultar barra de opções da ferramenta (Janela → Barra de opções da ferramenta)',
  'Active Brush: {name} — Click to switch preset':
    'Pincel ativo: {name} — clique para trocar de predefinição',
  'Close brush picker': 'Fechar seletor de pincéis',
  'Brush Blend Mode': 'Modo de mesclagem do pincel',
  Studio: 'Estúdio',
  Stab: 'Estab.',
  Stabilization: 'Estabilização',
  'Stabilization & Stroke': 'Estabilização e traço',
  'Brush Tip': 'Ponta do pincel',
  'Texture & Spray': 'Textura e spray',
  'Dynamics & Jitter': 'Dinâmica e tremulação',
  'Pen Pressure': 'Pressão da caneta',
  Pressure: 'Pressão',
  'Toggle Stylus Pressure Sensitivity': 'Ativar/desativar sensibilidade à pressão da caneta',
  'Toggle Bézier Stroke Smoothing': 'Ativar/desativar suavização Bézier do traço',
  Curve: 'Curva',
  'Min Width': 'Largura mínima',
  'Pressure Curve': 'Curva de pressão',
  'Stylus Tilt': 'Inclinação da caneta',
  'Pen Tilt': 'Inclinação da caneta',
  Tilt: 'Inclinação',
  'Barrel Twist': 'Giro do corpo da caneta',
  Twist: 'Giro',
  'Direction of Line': 'Direção da linha',
  'Initial Direction': 'Direção inicial',
  'Direction + Random': 'Direção + aleatório',
  Alternate: 'Alternado',
  'Velocity Dynamics': 'Dinâmica de velocidade',
  'Subtract (Valley Fill)': 'Subtrair (preencher vales)',
  'Texture Density': 'Densidade da textura',
  Gap: 'Intervalo',

  // Blend modes (extra labels in ToolOptionsBar arrays)
  Behind: 'Atrás',
  'Compare Density': 'Comparar densidade',
  Multiply: 'Multiplicação',
  Darken: 'Escurecer',
  'Color Burn': 'Superexposição de cores',
  'Linear Burn': 'Superexposição linear',
  Lighten: 'Clarear',
  Screen: 'Tela',
  'Add (Glow)': 'Adicionar (brilho)',
  'Color Dodge': 'Subexposição de cores',
  Overlay: 'Sobrepor',
  'Soft Light': 'Luz indireta',
  'Hard Light': 'Luz direta',
  'Vivid Light': 'Luz brilhante',
  Difference: 'Diferença',

  // Fill Tool
  'Fill Method': 'Método de preenchimento',
  'Bucket Fill': 'Preenchimento com lata de tinta',
  'Smart Line Fill': 'Preenchimento inteligente de linhas',
  'All Visible': 'Tudo visível',
  'Refer All Layers': 'Referenciar todas as camadas',
  'Active Layer': 'Camada ativa',
  'Reference Layer': 'Camada de referência',
  'Enclose and Fill': 'Cercar e preencher',
  'Enclose & Fill': 'Cercar e preencher',
  'Paint Unfilled Area': 'Pintar áreas não preenchidas',
  'Paint Unfilled': 'Pintar não preenchidas',
  'Lasso Fill': 'Preenchimento com laço',
  'Draw a lasso around complex line art to fill all closed areas inside without affecting the background':
    'Desenhe um laço ao redor de uma lineart complexa para preencher todas as áreas fechadas dentro dela sem afetar o fundo',
  'Brush over outlines to fill only tiny enclosed unfilled corners and crevices':
    'Passe o pincel sobre os contornos para preencher apenas pequenos cantos e frestas fechados ainda não preenchidos',
  'Draw a freehand shape to fill directly':
    'Desenhe uma forma à mão livre para preencher diretamente',
  'Transparent (Erase)': 'Transparente (apagar)',
  'Draw a closed shape on canvas to fill. Press Esc to cancel.':
    'Desenhe uma forma fechada na tela para preenchê-la. Pressione Esc para cancelar.',
  'Refer Source': 'Fonte de referência',
  Reference: 'Referência',
  'Target Area': 'Área de destino',
  'All Enclosed': 'Todas as áreas fechadas',
  'Unfilled Only': 'Somente não preenchidas',
  'Area Scaling': 'Escala da área',
  Tol: 'Tol.',
  'Lasso around line art (e.g. hair strands) to fill all closed areas inside without affecting the background. Press Esc to cancel.':
    'Contorne a lineart (por exemplo, fios de cabelo) com o laço para preencher todas as áreas fechadas dentro dela sem afetar o fundo. Pressione Esc para cancelar.',
  'Brush over outlines and tight corners to fill only tiny enclosed unfilled pixels. Press [ / ] to resize, Esc to cancel.':
    'Passe o pincel sobre contornos e cantos estreitos para preencher apenas pequenos pixels fechados não preenchidos. Pressione [ / ] para redimensionar e Esc para cancelar.',

  // Selection Tools
  Rect: 'Retângulo',
  Lasso: 'Laço',
  Wand: 'Varinha',
  Erase: 'Apagar',
  Contiguous: 'Contíguo',
  'Wand Refer Mode': 'Modo de referência da varinha',
  'Refer: All': 'Ref.: todas',
  'Refer: Active': 'Ref.: ativa',
  Ref: 'Ref.',
  'Expand +5px': 'Expandir +5px',
  'Expand 5px': 'Expandir 5px',
  'Expand Selection by 5px': 'Expandir seleção em 5px',
  'Contract 5px': 'Contrair 5px',
  'Feather 5px': 'Difusão de 5px',
  'Feather Selection (5px)': 'Aplicar difusão à seleção (5px)',
  'Cut Selection (Ctrl+X)': 'Recortar seleção (Ctrl+X)',
  'Copy Selection (Ctrl+C)': 'Copiar seleção (Ctrl+C)',
  'Paste to New Layer (Ctrl+V)': 'Colar em nova camada (Ctrl+V)',
  'Move Selected Section to New Layer (Ctrl+Shift+J)':
    'Mover seleção para nova camada (Ctrl+Shift+J)',
  'Move to New Layer': 'Mover para nova camada',
  'Delete Selected Section (Del)': 'Apagar seleção (Del)',
  'Delete Section': 'Apagar seleção',
  'Delete Outside Selected Section': 'Apagar fora da seleção',
  'Delete Outside': 'Apagar fora',
  'Invert Selection': 'Inverter seleção',
  'Transform Selection (Ctrl+T)': 'Transformar seleção (Ctrl+T)',
  'Deselect (Ctrl+D)': 'Desmarcar (Ctrl+D)',

  // Gradient Tool
  'Gradient Type': 'Tipo de degradê',
  Mesh: 'Malha',
  'Use FG / BG': 'Usar principal/fundo',
  'Stops ({count})': 'Marcadores ({count})',
  '+ Add': '+ Adicionar',
  'Stop {n} Position': 'Posição do marcador {n}',
  'Position: {pct}%': 'Posição: {pct}%',
  'Stop {n} Opacity': 'Opacidade do marcador {n}',
  'Stop Opacity %': 'Opacidade do marcador %',
  'Remove Stop': 'Remover marcador',
  Repeat: 'Repetir',
  'Gradient Repeat': 'Repetição do degradê',
  Clamp: 'Sem repetição',
  Reflect: 'Refletir',
  Mirror: 'Espelhado',
  Reverse: 'Inverter',
  'Gradient Blend Mode': 'Modo de mesclagem do degradê',
  Dither: 'Pontilhamento',
  Columns: 'Colunas',
  Rows: 'Linhas',
  'Rotate Mesh': 'Girar malha',
  'Vertices ({selected}/{total})': 'Vértices ({selected}/{total})',
  'Shift+Click or drag box to multi-select vertices':
    'Shift+clique ou arraste uma caixa para selecionar vários vértices',
  'Node #{n}': 'Nó nº {n}',
  '{count} Nodes': '{count} nós',
  '{count} Nodes (Mixed)': '{count} nós (mistos)',
  'Use FG': 'Usar cor principal',
  'Apply current foreground color to selected vertices':
    'Aplica a cor principal atual aos vértices selecionados',
  'Node Opacity': 'Opacidade do nó',
  'Nodes Opacity': 'Opacidade dos nós',
  'Create Mesh': 'Criar malha',
  'Reset Mesh': 'Redefinir malha',
  'Apply (Enter)': 'Aplicar (Enter)',
  'Cancel (Esc)': 'Cancelar (Esc)',

  // Retouch Tool
  'Retouch Mode': 'Modo de retoque',
  Smudge: 'Borrar',
  Blur: 'Desfoque',
  Dodge: 'Subexposição',
  Burn: 'Superexposição',
  'Clone Stamp': 'Carimbo',
  Exposure: 'Exposição',
  'Finger Painting': 'Pintura com o dedo',
  Range: 'Intervalo',
  'Tonal Range': 'Intervalo tonal',
  Shadows: 'Sombras',
  Mid: 'Tons médios',
  'Protect Tones': 'Proteger tons',
  'Click Canvas to Set Origin...': 'Clique na tela para definir a origem...',
  'Pick Source (Alt+Click)': 'Escolher origem (Alt+clique)',
  'Origin: {x}, {y}': 'Origem: {x}, {y}',
  'No source set': 'Origem não definida',
  Aligned: 'Alinhado',
  Sample: 'Amostra',

  // Pen Tool (Vector / Bézier)
  'Bézier Pen': 'Caneta Bézier',
  'Pen Mode': 'Modo da caneta',
  Draw: 'Desenhar',
  'Edit Nodes': 'Editar nós',
  'Stroke Width': 'Largura do traço',
  'Stroke Path': 'Traçar caminho',
  'Fill Closed Path': 'Preencher caminho fechado',
  'Fill Color Source': 'Origem da cor de preenchimento',
  Primary: 'Principal',
  Sub: 'Secundária',
  'Rubber Band': 'Elástico',
  'Path: {count} anchor': 'Caminho: {count} ponto de ancoragem',
  'Path: {count} anchors': 'Caminho: {count} pontos de ancoragem',
  'Path: {count} anchor (Closed)': 'Caminho: {count} ponto de ancoragem (fechado)',
  'Path: {count} anchors (Closed)': 'Caminho: {count} pontos de ancoragem (fechado)',
  'Open Path': 'Abrir caminho',
  'Close Path': 'Fechar caminho',
  'Smooth / Corner': 'Suave / canto',
  'Delete Node': 'Excluir nó',
  'Commit (Enter)': 'Confirmar (Enter)',
  'Click: corner · Drag: handles · Alt+Drag: break · Ctrl: edit nodes · Click curve in Edit: split':
    'Clique: canto · Arrastar: alças · Alt+arrastar: quebrar · Ctrl: editar nós · Clique na curva em Editar: dividir',

  // Shape Tool
  'Geometric Shape': 'Forma geométrica',
  'Shape Type': 'Tipo de forma',
  Rectangle: 'Retângulo',
  'Rounded Rect': 'Retângulo arredondado',
  Rounded: 'Arredondado',
  Ellipse: 'Elipse',
  Triangle: 'Triângulo',
  Polygon: 'Polígono',
  Star: 'Estrela',
  Line: 'Linha',
  Arrow: 'Seta',
  'Shape Style': 'Estilo da forma',
  Both: 'Contorno e preenchimento',
  'Fill Color': 'Cor de preenchimento',
  'Shape Fill Color': 'Cor de preenchimento da forma',
  'Corner Radius': 'Raio dos cantos',
  Points: 'Pontas',
  Sides: 'Lados',
  'Inner Ratio': 'Proporção interna',
  'Dashed Line': 'Linha tracejada',
  'Dash Length': 'Comprimento do tracejado',
  'Dash Gap': 'Intervalo do tracejado',
  Cap: 'Extremidade',
  Corner: 'Junção',
  'Constrain (Shift)': 'Restringir (Shift)',
  'Lock 1:1 aspect ratio or 15° angle increments (or hold Shift while dragging)':
    'Bloqueia a proporção 1:1 ou incrementos de ângulo de 15° (ou mantenha Shift pressionado ao arrastar)',
  'From Center (Alt)': 'A partir do centro (Alt)',
  'Draw symmetrically from center (or hold Alt while dragging)':
    'Desenha de forma simétrica a partir do centro (ou mantenha Alt pressionado ao arrastar)',

  // Liquify Tool
  'Liquify Mode': 'Modo Liquefazer',
  Push: 'Empurrar',
  Expand: 'Expandir',
  Pinch: 'Contrair',
  'Push Left': 'Empurrar para a esquerda',
  'Push Right': 'Empurrar para a direita',
  'Twirl CW': 'Torcer no sentido horário',
  'Twirl CCW': 'Torcer no sentido anti-horário',
  Reconstruct: 'Reconstruir',
  'Multi-layer': 'Várias camadas',
  'Multi-Layer': 'Várias camadas',
  'Apply Liquify simultaneously to all visible unlocked layers (or multi-selected layers / active folder)':
    'Aplica Liquefazer simultaneamente a todas as camadas visíveis e desbloqueadas (ou às camadas selecionadas / pasta ativa)',

  // Text Tool
  'Plain White': 'Branco liso',
  'Reset to plain white text without outline':
    'Redefinir para texto branco liso sem contorno',
  Font: 'Fonte',
  'Font Family': 'Família da fonte',
  'Text Orientation': 'Orientação do texto',
  'Toggle Horizontal / Vertical Writing Mode': 'Alternar modo de escrita horizontal/vertical',
  Horiz: 'Horiz.',
  Vert: 'Vert.',
  'Bold (Ctrl+B)': 'Negrito (Ctrl+B)',
  'Italic (Ctrl+I)': 'Itálico (Ctrl+I)',
  'Underline (Ctrl+U)': 'Sublinhado (Ctrl+U)',
  'Align left': 'Alinhar à esquerda',
  'Align center': 'Centralizar',
  'Align right': 'Alinhar à direita',
  'Font Size': 'Tamanho da fonte',
  'Line Height': 'Entrelinha',
  'Letter Spacing': 'Espaçamento entre letras',
  'Text Color': 'Cor do texto',
  'Text Color ({color})': 'Cor do texto ({color})',
  'Custom Text Color': 'Cor de texto personalizada',
  'Copy current brush color': 'Copiar cor atual do pincel',
  Outline: 'Contorno',
  'Outline Width': 'Largura do contorno',
  'Outline Color': 'Cor do contorno',
  'Outline Color ({color})': 'Cor do contorno ({color})',
  '• Click canvas to type, or drag to create a wrapped text box':
    '• Clique na tela para digitar ou arraste para criar uma caixa de texto com quebra de linha',
  '• Click existing text to re-edit non-destructively':
    '• Clique em um texto existente para editá-lo novamente de forma não destrutiva',
  '• Latest typography settings save automatically':
    '• As últimas configurações de tipografia são salvas automaticamente',

  // Transform, Object, Frame, Balloon, Vector Edit, 3D & Misc Tools
  'Transform & Warp': 'Transformar e deformar',
  'Free Transform': 'Transformação livre',
  Free: 'Livre',
  Perspective: 'Perspectiva',
  'Puppet Warp': 'Deformação de marionete',
  'Cage Transform': 'Transformação de gaiola',
  'Start Free Transform (Ctrl+T)': 'Iniciar transformação livre (Ctrl+T)',
  'Shift: keep aspect · Enter: apply · Esc: cancel':
    'Shift: manter proporção · Enter: aplicar · Esc: cancelar',
  'Use the floating transform bar on the canvas to switch between {free}, {perspective}, {mesh}, {puppet}, and {cage}.':
    'Use a barra flutuante de transformação na tela para alternar entre {free}, {perspective}, {mesh}, {puppet} e {cage}.',
  'Puppet Warp Tips': 'Dicas de deformação de marionete',
  '• Click artwork to place 5–6 joint pins':
    '• Clique na arte para posicionar de 5 a 6 pinos de articulação',
  '• Drag pins to bend arms, head, or folds':
    '• Arraste os pinos para curvar braços, cabeça ou dobras',
  '• Drag ring handle or Alt+Drag to tilt/rotate':
    '• Arraste a alça em anel ou use Alt+arrastar para inclinar/girar',
  '• Right-click or Delete removes a pin':
    '• Clique com o botão direito ou pressione Del para remover um pino',
  'Cage Transform Tips': 'Dicas de transformação de gaiola',
  '• Drag vertices or edges to warp smoothly':
    '• Arraste vértices ou arestas para deformar com suavidade',
  '• Switch to Edit Cage to add/shape points':
    '• Mude para Editar gaiola para adicionar/modelar pontos',
  '• Click Redraw to outline a specific region':
    '• Clique em Redesenhar para delimitar uma região específica',
  'Apply: Enter': 'Aplicar: Enter',
  'Cancel: Esc': 'Cancelar: Esc',

  'Object Tool': 'Ferramenta Objeto',
  Object: 'Objeto',
  'Click any non-destructive Text layer on the canvas to reopen its editor without quality loss.':
    'Clique em qualquer camada de texto não destrutiva na tela para reabrir seu editor sem perda de qualidade.',

  'Frame Border Folder': 'Pasta de borda de quadro',
  'Frame Mode': 'Modo de quadro',
  Divide: 'Dividir',
  'Divide Method': 'Método de divisão',
  'Divide Frame Border (Same Folder)': 'Dividir borda de quadro (mesma pasta)',
  'Divide Frame Folder (2 Folders)': 'Dividir pasta de quadros (2 pastas)',
  'Border Width': 'Largura da borda',
  'Vert Gutter': 'Espaço vert.',
  'Horiz Gutter': 'Espaço horiz.',
  'Frame Background': 'Fundo do quadro',
  Empty: 'Vazio',

  Border: 'Borda',

  '3D Tool Mode': 'Modo da ferramenta 3D',
  '3D Stage': 'Palco 3D',
  'Camera Orbit': 'Órbita da câmera',
  'Camera Pan': 'Deslocar câmera',
  'Model Move': 'Mover modelo',
  'Model Rotate': 'Girar modelo',
  'Model Scale': 'Escala do modelo',
  'Toggle Gizmo Coordinate Space': 'Alternar espaço de coordenadas do gizmo',
  World: 'Global',
  Local: 'Local',
  '3D Shading': 'Sombreamento 3D',
  Shaded: 'Sombreado',
  Toon: 'Toon',
  Wireframe: 'Aramado',
  Silhouette: 'Silhueta',
  'Directional Light': 'Luz direcional',
  FOV: 'FOV',
  Snap: 'Encaixe',
  Grid: 'Grade',

  'Click or drag on canvas to sample color · Hold Alt with any brush for temporary eyedropper':
    'Clique ou arraste na tela para amostrar a cor · Mantenha Alt pressionado com qualquer pincel para usar o conta-gotas temporário',
  'Click or drag directly on the canvas.':
    'Clique ou arraste diretamente na tela.',
  'Flip View H': 'Inverter visualização H',
  'Flip View V': 'Inverter visualização V',
  'Reset Angle': 'Redefinir ângulo',
  Rotate: 'Girar',
  'Fill Paper': 'Preencher com papel',
  Single: 'Único',
  Visible: 'Visível',
  Smart: 'Inteligente',
  In: 'Entrada',
  Out: 'Saída',
  'In & Out': 'Entrada e saída',
  Lead: 'Entrel.',
  Track: 'Espaç.',

  // Per-pen pressure sensitivity customization
  'Reset Curve': 'Redefinir curva',
  'Copied pressure settings': 'Configurações de pressão copiadas',
  'Pasted pressure settings': 'Configurações de pressão coladas',
  'Pressure settings reset to pen default': 'Configurações de pressão redefinidas para o padrão da caneta',
  'Copy pressure settings from this pen': 'Copiar configurações de pressão desta caneta',
  'Paste pressure settings onto this pen': 'Colar configurações de pressão nesta caneta',
  'Reset pressure settings to this pen default': 'Redefinir configurações de pressão para o padrão desta caneta',
  Sensitivity: 'Sensibilidade',
  'Adjust how lightly or firmly you need to press with this pen':
    'Ajusta a leveza ou a firmeza com que você precisa pressionar com esta caneta',
  Firmer: 'Mais firme',
  Lighter: 'Mais leve',
  'Min Size': 'Tamanho mínimo',
  'Opacity by Pressure': 'Opacidade por pressão',
  'Min Opacity': 'Opacidade mínima',
  'Flow by Pressure': 'Fluxo por pressão',
  'Min Flow': 'Fluxo mínimo',
  'Start Threshold': 'Limiar inicial',
  'Ignore ultra-light stylus touches below this pressure threshold':
    'Ignora toques ultraleves da caneta abaixo deste limiar de pressão',
  'Max Pressure': 'Pressão máxima',
  'Reach full 100% output at this input pressure (lower = easier to reach max size)':
    'Atinge 100% de saída com esta pressão de entrada (menor = mais fácil de alcançar o tamanho máximo)',
  'Pressure Smoothing': 'Suavização da pressão',
  'Smooth out pen pressure jitter (0% = raw instantaneous response)':
    'Suaviza a oscilação da pressão da caneta (0% = resposta instantânea sem filtro)',
  'Bypass Global Curve': 'Ignorar curva global',
  'Use only this pen pressure curve and ignore the global tablet curve in Settings':
    'Usa apenas a curva de pressão desta caneta e ignora a curva global da mesa digitalizadora nas Configurações',
  'Pen Pressure Curve': 'Curva de pressão da caneta',
  'Enable Pen Pressure': 'Ativar pressão da caneta',
  'Draw on the scratchpad to monitor live input':
    'Desenhe na área de teste para monitorar a entrada ao vivo',
  'Pressure Targets': 'Destinos da pressão',
  'Input Range & Smoothing': 'Faixa de entrada e suavização',
  'Open Pressure tab in Brush Studio': 'Abrir aba Pressão no Estúdio de pincéis',
  'Pen Pressure Sensitivity Settings': 'Configurações de sensibilidade à pressão da caneta',
  'Customize Pressure Sensitivity for {name}': 'Personalizar sensibilidade à pressão de {name}',
  '{name} — Pressure': '{name} — Pressão',
  'Pressure Sensitivity...': 'Sensibilidade à pressão...',
  'Applies globally to all pens. Each pen can also customize its own pressure curve, sensitivity, input range, smoothing, or bypass this global curve in Tool Properties or Brush Studio.':
    'Aplica-se globalmente a todas as canetas. Cada caneta também pode personalizar sua própria curva de pressão, sensibilidade, faixa de entrada e suavização, ou ignorar esta curva global, em Propriedades da ferramenta ou no Estúdio de pincéis.',

  // Contextual homonym disambiguations
  'brushName::Feather': 'Penas',
  'bristleTip::Flat': 'Chato',
  'gradientPreset::Chrome': 'Cromado',
  'gradientPreset::Sky': 'Céu',
  'gradientPreset::Sunset': 'Pôr do sol',
  'fillOption::Empty': 'Sem preenchimento',

  // Default brush deletion & restoration
  'Default brush': 'Pincel padrão',
  'Delete {name}': 'Excluir {name}',
  'Are you sure you want to delete default brush "{name}"?':
    'Tem certeza de que deseja excluir o pincel padrão "{name}"?',
  'You can restore deleted default brushes anytime from the Sub Tool panel.':
    'Você pode restaurar os pincéis padrão excluídos a qualquer momento no painel Subferramenta.',
  'Deleted brush "{name}"': 'Pincel "{name}" excluído',
  'Restore Default Brushes': 'Restaurar pincéis padrão',
  'Restore Default Brushes ({count} deleted)': 'Restaurar pincéis padrão ({count} excluídos)',
  'Restore all {count} deleted default brushes?':
    'Restaurar todos os {count} pincéis padrão excluídos?',
  'Your custom brushes and groups will not be affected.':
    'Seus pincéis e grupos personalizados não serão afetados.',
  'Restored default brushes': 'Pincéis padrão restaurados',
  'No brushes available. Import (.inkb / .sut), click New, or restore default brushes.':
    'Nenhum pincel disponível. Importe (.inkb / .sut), clique em Novo ou restaure os pincéis padrão.',
  // Liquify targets & Brush Studio tip library
  'Liquify Target Layers': 'Camadas de destino do Liquefazer',
  'Which layers Liquify warps': 'Quais camadas o Liquefazer deforma',
  'Current Layer': 'Camada atual',
  'Selected Layers': 'Camadas selecionadas',
  'All Visible Layers': 'Todas as camadas visíveis',
  'Target Layers': 'Camadas de destino',
  'Select an unlocked, visible raster layer to use Liquify': 'Selecione uma camada raster visível e desbloqueada para usar Liquefazer',
  'Select one or more unlocked, visible raster layers to use Liquify': 'Selecione uma ou mais camadas raster visíveis e desbloqueadas para usar Liquefazer',
  'Liquify needs the graphics card (DirectX 12). It is not available in CPU Compatibility Mode.': 'Liquefazer precisa da placa de vídeo (DirectX 12). Não está disponível no Modo de compatibilidade de CPU.',
  'Liquify needs the graphics card (Vulkan). It is not available in CPU Compatibility Mode.': 'Liquefazer precisa da placa de vídeo (Vulkan). Não está disponível no Modo de compatibilidade de CPU.',
  'Splatter': 'Respingo',
  'Bristle': 'Cerda',
  'Dots': 'Pontos',
  'Sampled': 'Amostrada',
  'Delete tip {name}': 'Excluir ponta {name}',
  'Import an image as a tip': 'Importar uma imagem como ponta',
  'Capture from Canvas': 'Capturar da tela',
  'Drag a box over your canvas and use it as the tip': 'Arraste uma caixa sobre a tela e use-a como ponta',
  'Open a canvas to capture a tip from it': 'Abra uma tela para capturar uma ponta dela',
  'Swap ink and empty areas of the current tip': 'Troca as áreas com tinta e as áreas vazias da ponta atual',
  'Import an image to create a sampled tip.': 'Importe uma imagem para criar uma ponta amostrada.',
  'Dark ink becomes the tip, paper becomes empty. Saved tips: {count}/{max}': 'A tinta escura vira a ponta e o papel fica vazio. Pontas salvas: {count}/{max}',
  'Tip applied, but the tip library is full — delete a few tips to keep new ones': 'Ponta aplicada, mas a biblioteca de pontas está cheia — exclua algumas pontas para salvar novas',
  'That picture has no ink to turn into a tip': 'Essa imagem não tem tinta para virar uma ponta',
  'Nothing left after inverting this tip': 'Não sobrou nada após inverter esta ponta',
  'Drag a box over the artwork to capture a tip': 'Arraste uma caixa sobre a arte para capturar uma ponta',
  'Canvas capture needs the desktop canvas engine': 'A captura da tela precisa do motor de tela do desktop',
  'No ink found in that area — try a darker mark': 'Nenhuma tinta encontrada nessa área — tente um traço mais escuro',
  'Could not capture the canvas': 'Não foi possível capturar a tela',
  'Capturing tip...': 'Capturando ponta...',
  'Drag over the canvas to capture a brush tip · Esc to cancel': 'Arraste sobre a tela para capturar uma ponta de pincel · Esc para cancelar',
  'Cancel capture': 'Cancelar captura',
};
