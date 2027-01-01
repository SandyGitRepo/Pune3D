// Single config block for the Pune 3D realistic vehicle system.
export const VEHICLE_CONFIG = {
  enabled: true,
  hero: {
    bodyColor: 0x1e56a0,     // Deep boxy 4x4 blue
    roofColor: 0xf1f3f5,     // Crisp white roof
    stripeColor: 0xffffff,   // White side stripe
    flagColor: 0xf26b1d,     // Small fluttering orange flag
    plateText: "MH 12",      // Fictional Pune plate
    spareNumber: "07",       // Spare wheel cover number
    maxSpeed: 8.6,           // m/s (~31 km/h comfortable city cruise)
    narrowSpeedFactor: 0.58, // Slower in narrow old-city lanes
  },
  counts: {
    // Active street vehicles (v47: more of them, now that they drive by the rules)
    auto: 22,
    hatch: 20,
    sedan: 12,
    suv4x4: 6,
    supercar: 3,
    bus: 5,
    scooter: 22,
    motorbike: 15,
    bicycle: 9,
  },
  // Bus hubs: extra city buses spawned around these points on that map (map x/z in metres)
  busHubs: {
    south: [{ name: "Swargate", x: 658.7, z: -40.7, r: 240, extra: 9 }],
  },
  colors: {
    hatch:    [0xd9483b, 0xedeff2, 0x3b6ea5, 0xc7ccd1, 0x2e8b7a, 0xe8a33a],
    sedan:    [0xeef0f2, 0x454c54, 0x23446e, 0x8f2828, 0xc2b9a7],
    suv4x4:   [0x2e6b3f, 0xd8c9a8, 0x7a2b26, 0x3d434a, 0x1f5f7a],
    supercar: [0xe6392e, 0xf2b705, 0x0ea5e9, 0x272a2e],
    scooter:  [0xe8eaed, 0x2e75b6, 0xc94a38, 0x3c9176, 0x40444a],
    bike:     [0x1e2226, 0xb82924, 0x24558a, 0x33383e],
    bicycle:  [0x2563eb, 0x16a34a, 0xd9483b, 0x374151],
    bus:      [[0x1c7a4e, 0xf2f4f0], [0xd46224, 0xf5efe6]],
  },
  speeds: {
    auto: 6.4,
    hatch: 7.4,
    sedan: 7.9,
    suv4x4: 7.6,
    supercar: 9.8,
    bus: 5.4,
    scooter: 7.2,
    motorbike: 8.4,
    bicycle: 3.4,
  },
  narrowRoadWidth: 6.2, // Roads narrower than this near old city get fewer & slower cars
  performance: {
    targetFps: 30,
    lowFpsThreshold: 25,
    maxDustParticles: 64,
    maxTyreMarks: 90,
    shadowCastRadius: 65,
    detailRadius: 260,
  },
};
