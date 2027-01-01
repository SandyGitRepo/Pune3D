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
    // Active street vehicles. v49: mix from Pune street photos: mostly scooters, motorbikes and autos
    auto: 28,
    hatch: 14,
    sedan: 10,
    suv4x4: 8,
    supercar: 1,
    bus: 5,
    scooter: 34,
    motorbike: 24,
    bicycle: 7,
  },
  // Body variants drawn by the detailed (HD) near models; physics stays that of the base kind
  variants: {
    suv4x4: [["offroad5", 0.45], ["van", 0.2]],  // rest: classic boxy 4x4
    hatch: [["csuv", 0.35]],
    sedan: [["taxi", 0.4]],
  },
  // Bus hubs: extra city buses spawned around these points on that map (map x/z in metres)
  busHubs: {
    south: [{ name: "Swargate", x: 658.7, z: -40.7, r: 240, extra: 9 }],
  },
  colors: {
    hatch:    [0xedeff2, 0xc7ccd1, 0xd9483b, 0x5b6168, 0x3b6ea5, 0xf1f1ee, 0x8f2828],
    offroad5: [0x1f2630, 0x2b2d30, 0x6b1d1d, 0xe8e8e4, 0x4a5a3a, 0x1f2630],
    csuv:     [0xc9c9c5, 0x8a1c1c, 0x1d3f72, 0x2a2a2a, 0xe9e9e6, 0x6c737a],
    taxi:     [0xf1f1ee],
    van:      [0xf3f3f0, 0xe9eaec],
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
