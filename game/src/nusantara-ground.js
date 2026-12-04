export const LAND_USE_COLORS = Object.freeze({
  farmland: 0x89946b,
  suburb: 0xb8ae98,
  residential: 0xb8ae98,
  quarter: 0xb8ae98,
  neighbourhood: 0xb8ae98,
  industrial: 0x858f91,
  commercial: 0xb99c7e,
  retail: 0xc0a482,
  railway: 0x777e81,
  parking: 0x89887f,
  garages: 0x938b7e,
  dam: 0x7d9291,
  pitch: 0x5e8054,
  playground: 0x8d9a68,
  recreation_ground: 0x708455,
  track: 0x9b9878,
  stadium: 0x78885c,
  zoo: 0x6b8058,
  theme_park: 0x859568,
  university: 0x96a18d,
  school: 0xa0a58d,
  college: 0x9aa58d,
  kindergarten: 0xa8a889,
  library: 0xb2a58d,
  hospital: 0xa99b86,
  bus_station: 0x999486,
  military: 0x818b70,
  cemetery: 0x6d8067,
  religious: 0x9e927c,
  quarry: 0x918f88,
  nature_reserve: 0x5d7954,
  protected_area: 0x71835f,
  attraction: 0xb29a7c,
});

export const LAND_COVER_COLORS = Object.freeze({
  sand: 0xc0ad7b,
  park: 0x648454,
  grass: 0x788d5e,
  wood: 0x4d704a,
  wetland: 0x637b6e,
  rock: 0x8e8d83,
  farmland: 0x89946b,
  ice: 0xc8d1d0,
  allotments: 0x85935f,
  bare_rock: 0x9a9586,
  beach: 0xc2ad7d,
  bog: 0x6f816e,
  dune: 0xb3a47b,
  scrub: 0x74835e,
  shrubbery: 0x688454,
  farm: 0x8c9468,
  fell: 0x7d8866,
  flowerbed: 0x8c8f63,
  forest: 0x466642,
  garden: 0x718653,
  glacier: 0xb6c4c6,
  grassland: 0x89966a,
  golf_course: 0x6b8654,
  heath: 0x778368,
  mangrove: 0x4c7053,
  marsh: 0x71846b,
  meadow: 0x91a36f,
  orchard: 0x87915d,
  plant_nursery: 0x718c5e,
  recreation_ground: 0x708455,
  reedbed: 0x7c8b70,
  saltern: 0x9da791,
  saltmarsh: 0x6f8372,
  scree: 0x969184,
  swamp: 0x687d6d,
  tidalflat: 0x9e9a80,
  tundra: 0x89927c,
  village_green: 0x70845e,
  vineyard: 0x788756,
  wet_meadow: 0x829575,
});

function applyColors(layer, palette) {
  for (const [name, color] of Object.entries(palette)) {
    const type = layer.getTypeByName(name);
    if (type && type.material && type.material.color) type.material.color.setHex(color);
  }
}

export function applyLandUseColors(layer) {
  applyColors(layer, LAND_USE_COLORS);
}

export function applyLandCoverColors(layer) {
  applyColors(layer, LAND_COVER_COLORS);
}
