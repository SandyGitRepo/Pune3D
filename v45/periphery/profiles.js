// District-authentic Pune architectural, botanical, demographic & streetscape profiles.
// Grounded in real-world Pune micro-districts (Peths/wadas, cantonment bungalows,
// Deccan basalt institutions, Mula-Mutha IT glass corridors, botanical gardens & hills).
// Consumed by periphery/builder.js, trees/city_hook.js and crowd/system.js.

export const DISTRICT_PROFILES = {
  oldcity: {
    label: "Shaniwar Wada & Old Pune",
    arch: "wada",
    // Lime-plastered ochre, aged cream, warm sandstone, teak umber, muted terracotta
    palette: [0xd9be93, 0xe8d9be, 0xc7a37a, 0xa86f50, 0x8f7a68],
    roofColor: 0x8c4a32, // Mangalore clay terracotta tiles
    windowGlow: 0xffb454, // Warm sodium / brass lantern glow
    heightRange: [7, 13],
    footprint: [9, 18, 8, 16],
    glassRatio: 0.08,
    trees: {
      weights: { neem: 0.34, peepal: 0.26, banyan: 0.10, raintree: 0.14, gulmohar: 0.12, palm: 0.04 },
      heightMult: 1.00,
      peripheryExtra: 85,
    },
    crowd: { students: 14, adults: 28, itPros: 4, seniors: 16, dogs: 12, cats: 8, cows: 7 },
    props: { stalls: 22, umbrellas: 16, benches: 14, gazebos: 1, lamps: 48, shelters: 2, beds: 10, density: 1.00 },
  },

  agakhan: {
    label: "Aga Khan Palace",
    arch: "heritageGarden",
    // Italianate ivory lime plaster, soft apricot-buff, warm sandstone, pale ochre, basalt plinth
    palette: [0xefe5d4, 0xe3cdb0, 0xd8b896, 0xcab08d, 0x7e7a74],
    roofColor: 0x8f553b,
    windowGlow: 0xffca7a,
    heightRange: [8, 16],
    footprint: [12, 24, 10, 18],
    glassRatio: 0.16,
    trees: {
      // Manicured palace lawns lined with tall palms, spreading banyans & rain trees
      weights: { neem: 0.18, peepal: 0.14, banyan: 0.14, raintree: 0.20, gulmohar: 0.14, palm: 0.20 },
      heightMult: 1.18,
      peripheryExtra: 135,
    },
    crowd: { students: 10, adults: 20, itPros: 8, seniors: 18, dogs: 5, cats: 4, cows: 1 },
    props: { stalls: 4, umbrellas: 6, benches: 22, gazebos: 4, lamps: 42, shelters: 3, beds: 22, density: 0.78 },
  },

  bund: {
    label: "Bund Garden & Fitzgerald Bridge",
    arch: "itGlass",
    // Riverside corporate glass, limestone, cool architectural grey, warm sandstone fins, basalt
    palette: [0xcbd4dc, 0x9aa9b5, 0xdfd7c9, 0x6f7e8a, 0xb8a38d],
    roofColor: 0x46525c,
    windowGlow: 0xffe0a3,
    heightRange: [14, 34],
    footprint: [14, 28, 12, 22],
    glassRatio: 0.58,
    trees: {
      // Riparian Mula-Mutha canopy: thick flowering gulmohar & towering rain trees
      weights: { neem: 0.14, peepal: 0.12, banyan: 0.12, raintree: 0.28, gulmohar: 0.24, palm: 0.10 },
      heightMult: 1.28,
      peripheryExtra: 145,
    },
    crowd: { students: 10, adults: 20, itPros: 26, seniors: 12, dogs: 5, cats: 3, cows: 1 },
    props: { stalls: 6, umbrellas: 10, benches: 24, gazebos: 4, lamps: 52, shelters: 6, beds: 18, density: 0.88 },
  },

  camp: {
    label: "Camp: St. Mary's Church & MG Road",
    arch: "colonial",
    // Cantonment bungalow cream, Parsi pastel sage, warm buff limewash, heritage brick, basalt
    palette: [0xece2cf, 0xd9cbb1, 0xc7cfbe, 0xa86b56, 0x827d77],
    roofColor: 0x7d4232,
    windowGlow: 0xffbe68,
    heightRange: [6, 14],
    footprint: [10, 20, 9, 17],
    glassRatio: 0.15,
    trees: {
      // Century-old cantonment banyans, wide rain trees & resilient neem avenues
      weights: { neem: 0.22, peepal: 0.12, banyan: 0.22, raintree: 0.24, gulmohar: 0.14, palm: 0.06 },
      heightMult: 1.30,
      peripheryExtra: 120,
    },
    crowd: { students: 16, adults: 28, itPros: 10, seniors: 16, dogs: 7, cats: 5, cows: 1 },
    props: { stalls: 16, umbrellas: 18, benches: 18, gazebos: 2, lamps: 56, shelters: 4, beds: 14, density: 0.95 },
  },

  coep: {
    label: "COEP, Sangam & Shivajinagar",
    arch: "campus",
    // Gothic Deccan basalt trap stone, dressed buff sandstone, heritage brick, mortar grey
    palette: [0x6e6a66, 0xcfb997, 0x9b5a46, 0xd8d1c5, 0x8e959c],
    roofColor: 0x5a4c45,
    windowGlow: 0xffd996,
    heightRange: [10, 22],
    footprint: [14, 28, 11, 20],
    glassRatio: 0.28,
    trees: {
      weights: { neem: 0.20, peepal: 0.18, banyan: 0.14, raintree: 0.26, gulmohar: 0.16, palm: 0.06 },
      heightMult: 1.22,
      peripheryExtra: 155,
    },
    crowd: { students: 34, adults: 16, itPros: 16, seniors: 6, dogs: 5, cats: 3, cows: 1 },
    props: { stalls: 10, umbrellas: 8, benches: 20, gazebos: 2, lamps: 52, shelters: 8, beds: 14, density: 0.86 },
  },

  deccan: {
    label: "Deccan, FC Road & JM Road",
    arch: "campus",
    // Art Deco & basalt-era bungalow cream, warm ochre, pale coral, slate grey, muted sage
    palette: [0xe6d9c3, 0xd5b48b, 0xd19f8c, 0x878d91, 0xc2c9b8],
    roofColor: 0x7a4838,
    windowGlow: 0xffcf80,
    heightRange: [9, 20],
    footprint: [11, 22, 10, 18],
    glassRatio: 0.30,
    trees: {
      weights: { neem: 0.22, peepal: 0.16, banyan: 0.12, raintree: 0.24, gulmohar: 0.20, palm: 0.06 },
      heightMult: 1.16,
      peripheryExtra: 115,
    },
    crowd: { students: 38, adults: 20, itPros: 12, seniors: 10, dogs: 6, cats: 4, cows: 1 },
    props: { stalls: 18, umbrellas: 22, benches: 20, gazebos: 2, lamps: 58, shelters: 8, beds: 12, density: 1.05 },
  },

  east: {
    label: "Pune Station, Sassoon & Lal Deool",
    arch: "itGlass",
    // Mix of Lal Deool/Sassoon red brick & basalt with modern station-corridor glass towers
    palette: [0x9f4e3c, 0x676563, 0xcfc4b4, 0x99b0c2, 0xdcdde0],
    roofColor: 0x524844,
    windowGlow: 0xdceeff, // Crisp mixed commercial LED glow
    heightRange: [16, 38],
    footprint: [14, 28, 12, 22],
    glassRatio: 0.55,
    trees: {
      weights: { neem: 0.24, peepal: 0.14, banyan: 0.10, raintree: 0.24, gulmohar: 0.18, palm: 0.10 },
      heightMult: 1.10,
      peripheryExtra: 150,
    },
    crowd: { students: 10, adults: 24, itPros: 28, seniors: 10, dogs: 6, cats: 3, cows: 2 },
    props: { stalls: 14, umbrellas: 10, benches: 16, gazebos: 1, lamps: 60, shelters: 10, beds: 10, density: 0.95 },
  },

  empress: {
    label: "Empress Garden & Race Course",
    arch: "heritageGarden",
    // Botanical garden pavilion cream, soft lime-buff, sandstone, moss stone, heritage brick
    palette: [0xeee4d2, 0xdccbb0, 0xc9b597, 0x8f9482, 0xa86c52],
    roofColor: 0x7f4c35,
    windowGlow: 0xffd28a,
    heightRange: [6, 13],
    footprint: [10, 18, 8, 14],
    glassRatio: 0.10,
    trees: {
      // Empress Garden's famous rare palm grove & centuries-old giant banyans
      weights: { neem: 0.10, peepal: 0.12, banyan: 0.20, raintree: 0.16, gulmohar: 0.12, palm: 0.30 },
      heightMult: 1.34,
      peripheryExtra: 175,
    },
    crowd: { students: 8, adults: 22, itPros: 4, seniors: 22, dogs: 5, cats: 4, cows: 0 },
    props: { stalls: 4, umbrellas: 8, benches: 28, gazebos: 5, lamps: 36, shelters: 2, beds: 30, density: 0.72 },
  },

  ftii: {
    label: "FTII & Vetal Hill",
    arch: "hillVilla",
    // Prabhat-era limewashed bungalows, Deccan trap basalt, earthy terracotta, warm sand, olive
    palette: [0xe6dac5, 0x736f6a, 0xb87654, 0xd4be9c, 0x9aa38e],
    roofColor: 0x854933,
    windowGlow: 0xffc873,
    heightRange: [7, 16],
    footprint: [10, 20, 9, 16],
    glassRatio: 0.14,
    trees: {
      weights: { neem: 0.26, peepal: 0.18, banyan: 0.14, raintree: 0.20, gulmohar: 0.18, palm: 0.04 },
      heightMult: 1.14,
      peripheryExtra: 140,
    },
    crowd: { students: 30, adults: 16, itPros: 6, seniors: 10, dogs: 8, cats: 5, cows: 1 },
    props: { stalls: 6, umbrellas: 10, benches: 18, gazebos: 3, lamps: 38, shelters: 3, beds: 16, density: 0.70 },
  },

  kalyani: {
    label: "Kalyani Nagar: Cerebrum IT Park & Cybage",
    arch: "itGlass",
    // Unitized curtain-wall glass, charcoal aluminum/basalt, terracotta rain-screen fins, cool grey
    palette: [0x8ea7bc, 0x5c6a75, 0xb86f52, 0xcad0d6, 0xd9cbb8],
    roofColor: 0x3e4b56,
    windowGlow: 0xcbe5ff, // Cool contemporary office LED glow
    heightRange: [18, 42],
    footprint: [16, 32, 13, 24],
    glassRatio: 0.72,
    trees: {
      // Biophilic upscale boulevards with royal palms, rain trees & gulmohar
      weights: { neem: 0.14, peepal: 0.08, banyan: 0.10, raintree: 0.24, gulmohar: 0.20, palm: 0.24 },
      heightMult: 1.15,
      peripheryExtra: 165,
    },
    crowd: { students: 10, adults: 18, itPros: 40, seniors: 8, dogs: 5, cats: 4, cows: 0 },
    props: { stalls: 8, umbrellas: 16, benches: 20, gazebos: 3, lamps: 62, shelters: 8, beds: 20, density: 1.00 },
  },

  pashan: {
    label: "Pashan Lake",
    arch: "hillVilla",
    // Low-rise lakeside villas: muted sandstone, lime beige, light basalt grey, terracotta, sage
    palette: [0xd9c7ad, 0xe7dfd1, 0x8d8f8e, 0xba7e5d, 0xaab5a1],
    roofColor: 0x7c503c,
    windowGlow: 0xffd185,
    heightRange: [6, 15],
    footprint: [10, 19, 9, 16],
    glassRatio: 0.18,
    trees: {
      // Dry-deciduous hill scrub & lakeside neem/peepal/gulmohar canopy
      weights: { neem: 0.32, peepal: 0.20, banyan: 0.10, raintree: 0.16, gulmohar: 0.18, palm: 0.04 },
      heightMult: 0.94,
      peripheryExtra: 160,
    },
    crowd: { students: 12, adults: 20, itPros: 10, seniors: 16, dogs: 8, cats: 4, cows: 2 },
    props: { stalls: 4, umbrellas: 6, benches: 22, gazebos: 3, lamps: 36, shelters: 4, beds: 18, density: 0.66 },
  },

  phule: {
    label: "Phule Wada, Ganj Peth",
    arch: "wada",
    // Modest 19th-century vernacular limewash, warm ochre, rustic terracotta, stone grey, pale cream
    palette: [0xe3d3b8, 0xcfae82, 0xb06b4c, 0x8c8277, 0xd8c3a3],
    roofColor: 0x87452e,
    windowGlow: 0xffaf4f,
    heightRange: [6, 12],
    footprint: [8, 16, 8, 14],
    glassRatio: 0.06,
    trees: {
      // Classic Peth sacred peepal pars & hardy neem trees
      weights: { neem: 0.38, peepal: 0.28, banyan: 0.10, raintree: 0.12, gulmohar: 0.08, palm: 0.04 },
      heightMult: 0.92,
      peripheryExtra: 70,
    },
    crowd: { students: 10, adults: 26, itPros: 2, seniors: 18, dogs: 12, cats: 6, cows: 6 },
    props: { stalls: 18, umbrellas: 12, benches: 14, gazebos: 1, lamps: 42, shelters: 2, beds: 8, density: 0.92 },
  },

  south: {
    label: "Parvati, Sarasbaug & Swargate",
    arch: "heritageGarden",
    // Peshwa-era basalt temple walls, saffron-ochre lime plaster, muted sandstone, cream, brick red
    palette: [0x78736d, 0xdcb480, 0xcfa982, 0xebe0cc, 0xa86048],
    roofColor: 0x7e4d37,
    windowGlow: 0xffbe68,
    heightRange: [7, 14],
    footprint: [10, 20, 9, 16],
    glassRatio: 0.12,
    trees: {
      weights: { neem: 0.26, peepal: 0.22, banyan: 0.16, raintree: 0.18, gulmohar: 0.14, palm: 0.04 },
      heightMult: 1.08,
      peripheryExtra: 175,
    },
    crowd: { students: 12, adults: 24, itPros: 4, seniors: 22, dogs: 8, cats: 4, cows: 3 },
    props: { stalls: 16, umbrellas: 14, benches: 26, gazebos: 4, lamps: 46, shelters: 5, beds: 24, density: 0.85 },
  },

  university: {
    label: "Chaturshringi & Pune University",
    arch: "campus",
    // Dressed Deccan basalt & Victorian stone, warm cream sandstone, weathered tile-red, ochre
    palette: [0x726d68, 0xe4d4b7, 0xcbb18d, 0xa45e49, 0xbbb7ae],
    roofColor: 0x685042,
    windowGlow: 0xffd78c,
    heightRange: [8, 18],
    footprint: [13, 26, 11, 19],
    glassRatio: 0.20,
    trees: {
      // SPPU's iconic towering rain tree canopies & sprawling heritage banyans
      weights: { neem: 0.18, peepal: 0.16, banyan: 0.18, raintree: 0.34, gulmohar: 0.10, palm: 0.04 },
      heightMult: 1.35,
      peripheryExtra: 165,
    },
    crowd: { students: 42, adults: 16, itPros: 10, seniors: 10, dogs: 6, cats: 4, cows: 1 },
    props: { stalls: 6, umbrellas: 10, benches: 24, gazebos: 4, lamps: 48, shelters: 6, beds: 22, density: 0.80 },
  },

  wanowrie: {
    label: "Shinde Chhatri, Wanowrie",
    arch: "heritageGarden",
    // Rajasthani yellow sandstone, cream lime plaster, Deccan basalt plinth, muted terracotta, sage
    palette: [0xdcc28c, 0xebe1ce, 0x76726c, 0xb87556, 0xbec7b4],
    roofColor: 0x8c5a3c,
    windowGlow: 0xffca7a,
    heightRange: [8, 17],
    footprint: [10, 20, 9, 17],
    glassRatio: 0.16,
    trees: {
      weights: { neem: 0.28, peepal: 0.16, banyan: 0.14, raintree: 0.20, gulmohar: 0.16, palm: 0.06 },
      heightMult: 1.08,
      peripheryExtra: 110,
    },
    crowd: { students: 10, adults: 24, itPros: 8, seniors: 20, dogs: 7, cats: 4, cows: 2 },
    props: { stalls: 6, umbrellas: 8, benches: 18, gazebos: 3, lamps: 42, shelters: 4, beds: 16, density: 0.78 },
  },
};

export function getDistrictProfile(place) {
  return DISTRICT_PROFILES[place] || DISTRICT_PROFILES.oldcity;
}
