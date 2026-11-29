export const LEGACY_VISUAL_PROFILE_VERSION = 1;

export const LEGACY_VISUAL_PROFILES = Object.freeze({
  I: Object.freeze({ baseThemeId: null, stylePreset: "geometry", ambientPreset: "none", decalPreset: "metadata-only", audioPreset: "none" }),
  CM: Object.freeze({ baseThemeId: "castle", stylePreset: "medieval-stone", ambientPreset: "candle", decalPreset: "crest-rubble", audioPreset: "legacy.castle" }),
  CE: Object.freeze({ baseThemeId: "castle", stylePreset: "east-asian", ambientPreset: "lantern-petals", decalPreset: "tatami-stone", audioPreset: "legacy.shrine" }),
  VF: Object.freeze({ baseThemeId: "verdant", stylePreset: "forest", ambientPreset: "fireflies-leaves", decalPreset: "moss-leaves", audioPreset: "legacy.forest" }),
  VS: Object.freeze({ baseThemeId: "verdant", stylePreset: "wetland-fungal", ambientPreset: "mist-spores", decalPreset: "reeds-pools", audioPreset: "legacy.swamp" }),
  DA: Object.freeze({ baseThemeId: "desert", stylePreset: "arid-frontier", ambientPreset: "dust-wind", decalPreset: "sand-ruts", audioPreset: "legacy.desert" }),
  DV: Object.freeze({ baseThemeId: "desert", stylePreset: "volcanic", ambientPreset: "ember-heat", decalPreset: "obsidian-cracks", audioPreset: "legacy.volcano" }),
  CW: Object.freeze({ baseThemeId: "coast", stylePreset: "waterways", ambientPreset: "ripple-mist", decalPreset: "water-edge", audioPreset: "legacy.water" }),
  CR: Object.freeze({ baseThemeId: "coast", stylePreset: "reef", ambientPreset: "bubbles-tidal", decalPreset: "coral-anemone", audioPreset: "legacy.surf" }),
  CI: Object.freeze({ baseThemeId: "coast", stylePreset: "ice-snow", ambientPreset: "snow-drift", decalPreset: "frost-cracks", audioPreset: "legacy.ice" }),
  NC: Object.freeze({ baseThemeId: "neon", stylePreset: "city-cyber", ambientPreset: "scan-data", decalPreset: "circuit-road", audioPreset: "legacy.city" }),
  NS: Object.freeze({ baseThemeId: "neon", stylePreset: "space-hologram", ambientPreset: "nebula-motes", decalPreset: "star-rings", audioPreset: "legacy.space" }),
  FI: Object.freeze({ baseThemeId: "factory", stylePreset: "industrial", ambientPreset: "steam-sparks", decalPreset: "grate-warning", audioPreset: "legacy.factory" }),
  FL: Object.freeze({ baseThemeId: "factory", stylePreset: "lab-facility", ambientPreset: "coolant-pulse", decalPreset: "panel-terminal", audioPreset: "legacy.lab" }),
  AD: Object.freeze({ baseThemeId: "abstract", stylePreset: "dream-festival", ambientPreset: "floating-petals", decalPreset: "glyph-confetti", audioPreset: "legacy.dream" }),
  AG: Object.freeze({ baseThemeId: "abstract", stylePreset: "crystal-geometric", ambientPreset: "prism-pulse", decalPreset: "crystal-glyph", audioPreset: "legacy.resonance" }),
  XH: Object.freeze({ baseThemeId: "void", stylePreset: "horror", ambientPreset: "dark-mist", decalPreset: "stains-cracks", audioPreset: "legacy.horror" }),
  XC: Object.freeze({ baseThemeId: "void", stylePreset: "cosmic-abyss", ambientPreset: "nebula-distortion", decalPreset: "void-rings", audioPreset: "legacy.void" }),
  XP: Object.freeze({ baseThemeId: "void", stylePreset: "corruption-organic", ambientPreset: "spore-pulse", decalPreset: "contamination", audioPreset: "legacy.corruption" })
});

const homogeneousPackProfiles = Object.freeze({
  lava_pack: "DV",
  ring_city_pack: "CM",
  grand_medieval_city_pack: "CM",
  medieval_stronghold_pack: "CM",
  icy_caverns_pack: "CI",
  serpentine_pack: "CW",
  ruins_pack: "VF",
  geometric_pack: "I",
  corridor_pack: "I",
  skyward_pack: "CI",
  fungal_pack: "VS",
  clockwork_pack: "FI",
  tidal_pack: "CW",
  prison_pack: "CM",
  forest_pack: "VF",
  shore_pack: "CW",
  desert_pack: "DA",
  bog_pack: "VS",
  shadowed_caverns_pack: "XH",
  sandstorm_dunes_pack: "DA",
  sun_kings_necropolis_pack: "DA",
  irradiated_plains_pack: "XP",
  conveyor_foundry_pack: "FI",
  oneway_labyrinth_pack: "FI",
  axis_gallery_pack: "FI",
  luminescent_glade_pack: "VF",
  coral_garden_pack: "CR",
  amber_marsh_pack: "VS",
  bamboo_hollows_pack: "VF",
  starlit_canopy_pack: "VF",
  prismatic_stalactites_pack: "AG",
  churning_karst_pack: "CW",
  echo_vaults_pack: "AG",
  emberglass_caverns_pack: "DV",
  abyssal_whorl_pack: "XC",
  ruined_labyrinth_pack: "CM",
  celestial_dynasty_pack: "CE",
  paddy_azemichi_pack: "VF",
  retro_overworld_pack: "I"
});

const overrideGroups = {
  "wide_maze_variations_pack": {
    CW: "subterranean-aqueduct",
    FI: "abandoned-mine deep-mineworks ember-forge-labyrinth",
    CM: "demon-lord-citadel",
    VF: "moss-clad-ruins",
    AG: "crystal-echo-maze",
    DA: "sandstone-terraces",
    XH: "obsidian-catacombs",
    AD: "twilight-garden-maze"
  },
  fairytale_wonderlands_pack: {
    VF: "glimmering-meadow whispering-willow-lanes pastel-moss-garden",
    AD: "moonlit-pumpkin-festival candy-ribbon-caverns enchanted-library-maze toybox-clocktower rainbow-fairy-circle starlit-carriageway bubble-tea-grotto marshmallow-bastion dreamcatcher-gallery cloudlace-boulevard peppermint-spiral-grove lantern-river-mosaic gingerbread-fortress",
    AG: "crystalline-rose-palace aurora-petal-cathedral",
    CI: "snowflake-carousel",
    CW: "lullaby-lilypad-lagoon"
  },
  bomb_pack: {
    DA: "minefield-expanse",
    FI: "shrapnel-barracks fuse-labyrinth"
  },
  "fantasical-sci-fi-dream-pack": {
    NC: "prismatic-cities neon-orbitarium vaporwave-transit holo-marsh chrono-pulse-transit techno-sylvan-helix chrono-rift-tramway",
    NS: "astral-symbiosis stellar-bloom luminal-cascade warp-gondola nebula-ducts nebular-cascade-plaza astral-chorus-wells",
    FI: "chrono-forge starlit-workshop chrono-tide-forge ethereal-forge aurora-manufactorum",
    AD: "dreamway-spirals chrono-mirage spectral-archive dream-mesa mythic-overpass dream-parliament chrono-sanctuary dream-turbine-gardens harmonic-dream-artery",
    AG: "mirrored-citadel quantum-dunes hypercube-agora prism-oracle-vault mirrored-spire-sanctum",
    VF: "orbital-rainforest",
    CR: "lucid-reef",
    FL: "biotech-sanctum",
    XC: "abyssal-aurora cosmic-labyrinth singularity-canopy voidglass-estuary"
  },
  ancient_enigma_pack: {
    CM: "ancient-enigma-strata ancient-enigma-crypt",
    CW: "ancient-enigma-aquifer"
  },
  sf_expansion_pack: {
    FI: "spaceship_core spaceship_dock spaceship_engineering future_industrial future_underworks orbital_armory quantum_reactor colony_foundry colony_reactor orbital_scrapyard colony_vault",
    FL: "spaceship_medbay orbital_lab",
    NC: "spaceship_ai cyber_grid cyber_vault cyber_glitch cyber_stream cyber_forum cyber_subroutine future_plaza future_core future_residential chrono_station colony_spire colony_commons cyber_arena cyber_mirror future_metro colony_arcology",
    NS: "spaceship_hab future_sky orbital_ring orbital_command quantum_archive quantum_prism chrono_loop spaceship_warp spaceship_observatory future_cloudport orbital_listening quantum_flux chrono_archive",
    VF: "orbital_greenhouse xeno_jungle",
    AG: "xeno_crystal",
    CR: "xeno_tide xeno_reef",
    DA: "xeno_desert",
    XP: "xeno_hive",
    XC: "quantum_void xeno_ruins chrono_fracture"
  },
  modern_metropolis_pack: {
    NC: "urban-crossroads arterial-avenues downtown-highrise financial-plaza suburban-blocks city-campus corporate-offices metro-interchange elevated-highway festival-promenade amusement-quarter tourist-promenade",
    CM: "civic-center old-town-alleys library-archives",
    VF: "riverfront-park garden-township",
    FI: "harbor-gateway subway-yards",
    FL: "modern-school urban-university central-hospital medical-research tech-research-core security-complex"
  },
  star_wars_galactic_saga_pack: {
    DA: "tatooine_dune_sea jakku_salvage_fields",
    CI: "hoth_rebel_outpost",
    VS: "dagobah_swamp_hollows",
    VF: "endor_forest_bastion kashyyyk_roots_maze",
    DV: "mustafar_lava_rivers",
    NS: "bespin_cloud_platforms",
    NC: "coruscant_underlevels",
    FL: "kamino_clone_atrium scarif_imperial_vault",
    FI: "geonosis_forge_halls",
    CM: "ahch_to_temple_steps jedha_crystal_cavern",
    XH: "exegol_sith_sanctum"
  },
  neo_research_arcology_pack: {
    FL: "neo_research_atrium neo_quantum_helix neo_biodome_cascade neo_coolant_vault",
    NC: "neo_circuit_grid neo_skyrail_tiered neo_holo_district"
  },
  skyrim_nordic_legends_pack: {
    CI: "skyrim-legends skyrim-legends-aurora skyrim-legends-blizzardwatch",
    FI: "skyrim-legends-gauntlet skyrim-legends-deepdelve",
    CM: "skyrim-legends-pilgrimage skyrim-legends-siege skyrim-legends-barrowmarch"
  },
  horror_expansion_pack: {
    XP: "blood-vein-catacombs wailing-mire",
    XH: "shattered-manor midnight-carnival ashen-asylum phantom-haunted-house dusk-graveyard bell-foundry gallows-spiral"
  },
  classic_jrpg_legends_pack: {
    CM: "royal-keep sacred-sanctum celestial-observatory arcane-library radiant-citadel moonlit-cloister tempest-bastion",
    VF: "mystic-wood verdant-terraces",
    AG: "crystal-depths",
    DV: "dragon-forge ember-chasm",
    CW: "ancient-aqueduct sunken-arcadia",
    XH: "mirror-catacomb",
    AD: "floating-archipelago",
    CI: "glacial-bastion"
  },
  traditional_japan_expansion_pack: {
    VF: "sakura-ravine rice-terraces momiji-cliffs moonlit-bamboo sunrise-bamboo-sea solitary-farmstead mountain-pass-trail",
    CE: "zen-garden pagoda-quarter lantern-festival shogun-keep tea-house-lanes torii-ridge koi-garden snow-view-shrine ukiyo-district nebuta-floats wisteria-veil grand-shrine-precincts mountain-temple-terraces ancestral-graveyard",
    CW: "onsen-terraces"
  },
  arabian_legends_pack: {
    DA: "mirage-caravan moonlit-oasis saffron-citadel labyrinthine-souk windspire-minarets star-sand-garden gilded-tombs aurora-dune-sea sapphire-madrasa prismatic-carpet-gallery hanging-garden-terraces",
    CW: "sunken-qanat",
    DV: "storm-djinn-forge emberglass-sanctum",
    AG: "celestial-astrolabe astral-mirage-archive"
  },
  nature_expansion_pack: {
    VF: "mist-rainforest blossom-valley jade-terraces crimson-ravine whispering-bamboo starfall-grotto spring-blossom-hills",
    CI: "aurora-taiga glacier-fjord",
    VS: "mangrove-delta luminous-lotus",
    CW: "sunken-springs crystal-cascades",
    CR: "opaline-reef",
    DA: "sunset-savanna azure-oasis thunderhead-highlands"
  },
  multicolor_plains_pack: {
    VF: "emerald-meadow",
    DA: "earthen-expanse windswept-badlands",
    NC: "asphalt-flatlands",
    XC: "voided-plain",
    AG: "radiant-plain checker-plain",
    CW: "shallow-shoals",
    CI: "snowy-expanse"
  },
  western_frontier_pack: {
    DA: "frontier-main-street canyon-meanders sunset-badlands sagebrush-basin thunder-mesa stampede-ridge salt-flat-ruins frontier-citadel hoodoo-needles painted-switchbacks coyote-den-network",
    XH: "ghost-town-hollows",
    FI: "railway-warrens wagon-yard-sprawl",
    CW: "silver-creek-crossing"
  },
  natural_roadways_pack: {
    DA: "winding-country-road",
    VF: "deep-forest-road"
  },
  enchanted_forest_realms_pack: {
    VF: "fairy-glimmerwood mystic-veilwood rugged-thornwood ancient-giantwood tempest-boughs autumn-emberwood whispering-bamboo twilight-shadowgrove",
    CI: "snowdrift-pines",
    XP: "demon-hellgrove",
    VS: "luminous-fungal-wood"
  },
  biome_convergence_megapack: {
    VS: "aurora-jungle-delta lumina-spore-basin crystal-mire-depths twilight-lotus-marsh",
    DV: "ember-tide-fissures obsidian-bloom-bastion verdant-cinder-barrens",
    DA: "shifting-dune-forest",
    AG: "cinder-frost-warrens arcanum-glasswastes",
    VF: "stormroot-plateaus deepwood-cavernfall",
    CR: "gale-coral-highlands",
    XC: "stellar-reef-sanctum",
    CI: "ashen-aurora-ridge",
    I: "chaos-biome"
  },
  abstract_spectrum_pack: {
    AG: "abs_prism_spiral abs_lattice_halo abs_celadon_fragment abs_opaline_reservoir abs_fractal_orchard abs_glass_mandala abs_crystal_cascade abs_ember_shroud abs_lunar_tessellation abs_saffron_tempest abs_verdigris_tangle abs_quantum_dunes abs_radiant_cathedral abs_vapor_prism_towers abs_sapphire_ridge abs_emberglass_ribbons abs_pale_greenwave abs_crimson_moire abs_porcelain_trench abs_azure_pendulum abs_gilded_vortex abs_monochrome_mountain abs_auric_confluence",
    AD: "abs_chroma_delta abs_vapor_strata abs_gossamer_drift abs_aurora_petals abs_echo_veil abs_glyphfield_drift abs_origami_horizon abs_iridescent_delta abs_mirage_loom abs_cobalt_mistways abs_spectral_brushwork",
    NC: "abs_neon_river_mesh abs_twilight_circuit",
    XC: "abs_velvet_abyss abs_celestial_foldspace abs_obsidian_sonar abs_noctilucent_threadsea"
  },
  visceral_crimescene_pack: {
    XP: "visceral-chambers arterial-sprawl necrotic-warrens clotted-catacombs coagulated-pits",
    XH: "cadaverous-labyrinth surgical-theatre forensic-gallery morgue-silos thanatology-sanctum"
  },
  noise_interference_pack: {
    FL: "sealed-radio-den ultra-secure-base echo-control-sector quantum-barrier-command",
    XH: "phantasmagoric-woods",
    NC: "phantom-circuit-grove",
    NS: "starmist-signal-hall",
    FI: "rupture-wave-reservoir"
  }
};

const mediumKeys = new Set([
  "wide_maze_variations_pack/twilight-garden-maze", "skyward_pack/skyward-bastions",
  "fairytale_wonderlands_pack/snowflake-carousel", "fairytale_wonderlands_pack/toybox-clocktower",
  "fairytale_wonderlands_pack/lullaby-lilypad-lagoon", "axis_gallery_pack/axis-gallery",
  "fantasical-sci-fi-dream-pack/holo-marsh", "fantasical-sci-fi-dream-pack/techno-sylvan-helix",
  "fantasical-sci-fi-dream-pack/quantum-dunes", "star_wars_galactic_saga_pack/ahch_to_temple_steps",
  "star_wars_galactic_saga_pack/jedha_crystal_cavern", "neo_research_arcology_pack/neo_biodome_cascade",
  "horror_expansion_pack/bell-foundry", "nature_expansion_pack/thunderhead-highlands",
  "enchanted_forest_realms_pack/demon-hellgrove", "biome_convergence_megapack/aurora-jungle-delta",
  "biome_convergence_megapack/ember-tide-fissures", "biome_convergence_megapack/shifting-dune-forest",
  "biome_convergence_megapack/cinder-frost-warrens", "biome_convergence_megapack/stormroot-plateaus",
  "biome_convergence_megapack/gale-coral-highlands", "biome_convergence_megapack/obsidian-bloom-bastion",
  "biome_convergence_megapack/crystal-mire-depths", "biome_convergence_megapack/verdant-cinder-barrens",
  "biome_convergence_megapack/stellar-reef-sanctum", "biome_convergence_megapack/ashen-aurora-ridge",
  "noise_interference_pack/phantom-circuit-grove"
]);

const overrides = new Map();
for (const [addonId, groups] of Object.entries(overrideGroups)) {
  for (const [profileCode, ids] of Object.entries(groups)) {
    for (const legacyId of ids.split(/\s+/).filter(Boolean)) overrides.set(`${addonId}/${legacyId}`, profileCode);
  }
}

export function legacyVisualStableKey(addonId, legacyId) {
  return `${String(addonId || "")}/${String(legacyId || "")}`;
}

export function getLegacyVisualMapping(addonId, legacyId) {
  const key = legacyVisualStableKey(addonId, legacyId);
  const profileCode = overrides.get(key) || homogeneousPackProfiles[String(addonId || "")];
  const profile = LEGACY_VISUAL_PROFILES[profileCode];
  if (!profile) return null;
  return Object.freeze({
    key,
    profileCode,
    ...profile,
    confidence: profileCode === "I" ? "low" : mediumKeys.has(key) ? "medium" : "high",
    reason: overrides.has(key) ? "generator-id" : "pack-theme"
  });
}

export function getLegacyVisualRegistryStats() {
  return Object.freeze({
    profiles: Object.keys(LEGACY_VISUAL_PROFILES).length,
    homogeneousPacks: Object.keys(homogeneousPackProfiles).length,
    explicitOverrides: overrides.size
  });
}

const FLOOR_TYPE_GROUPS = Object.freeze({
  water: "water stream canal channel moat pool shallows reef wetland hot_spring water_rill paddy lily pier plunge spray river flood whorl_current mist_pool morning_mist fountain",
  bridge: "bridge plank-crossing wooden_walk wooden-walk pier",
  route: "plank road avenue corridor passage path trail stone_path stone-path stone_step mountain_trail bamboo_path conveyor one-way vertical horizontal approach_stone country_fence levee lantern_path merchant_lane parade_route shovel_path tea_rest trampled_grass wooden_walk",
  ice: "ice frost snow snow-forest snow_lantern glacial_crust cracked_ice arctic_drift diamond_dust snow_ridge",
  volcanic: "lava fire ember magma_vent basalt scorched forge infernal-forest ember_fall ember_sparks forge_glow",
  corruption: "poison cursed wasteland collapsed_fissure bomb",
  portal: "portal quantum rift",
  nature: "grass flower forest moss leaf petal reed bamboo fern fungal-forest ancient-forest fairy-forest mystic-forest nature flora fallen_leaf dry_grass soil earth autumn-forest bamboo_culm bamboo_grove bamboo-forest fairy-forest fungal-forest infernal-forest moss_flagstone mountain_pine mystic-forest palm petal_carpet plant prism_bloom snow-forest storm-forest thorn-forest tree twilight-forest vale_breeze wisteria_petals",
  shrine: "tatami torii_gate shrine_altar honden_floor lantern_path wisteria_petals courtyard_gravel shimenawa offering_table prayer_tiles blessing celestial chant_chime family_obelisk honden_floor holy lantern norene offering_table prayer_tiles ritual scroll shrine_altar spirit_lantern stone_lantern stone_stupa sutra_pole tea_house tea_rest tea_stall temple_floor urn waystone",
  abstract: "band facet fragment grid halo lattice mesh node pattern spiral sweep swirl tile trace prism_bloom radiant crystal crystal_shard glass_ripple glass_shard starlight astral celestial abyssal_eye arcane core echo_crystal eye float_stage floating glow_pool light one-way portal quantum rift rune shear spire whorl_current",
  industrial: "conveyor copper_grate dwemer_plate gear_whir steam_grate steam_plume steam_vent forge grid horizontal lattice mesh vertical weapon",
  medieval: "carpet cobble crypt courtyard_gravel farmhouse_floor gate hall marble merchant_house normal passage road shelf stone stone_avenue stone_step table temple_floor",
  festive: "bell flower halo lantern nebuta_float petal_carpet spray storm_gale wind",
  hazard: "bomb collapsed_fissure cursed poison wasteland"
});

const floorTypeAliases = new Map();
for (const [category, values] of Object.entries(FLOOR_TYPE_GROUPS)) {
  for (const value of values.split(/\s+/)) floorTypeAliases.set(value, category);
}

export function legacyFloorTypeCategory(value) {
  const key = String(value?.type || value || "").trim().toLowerCase().replace(/\s+/g, "_");
  return floorTypeAliases.get(key) || null;
}

const textureGroups = Object.freeze({
  nature: "fallen_leaves reed_clump fern_floor mossy_slab",
  reef: "coral_branch sea_anemone",
  glow: "glow_pool starlight aurora_glass aurora_tile ethereal_sigils mist_pool soul_glow",
  volcanic: "basalt_scoria obsidian_sigil",
  shrine: "carved_sarcophagus dragon_inlay nordic_carpet prayer_tiles ritual_etching rune_tablet skyforge_runic",
  industrial: "copper_grate dwemer_plate steam_grate",
  ice: "cracked_ice frosted_battlement frosted_flagstone glacial_crust snow_ridge windcarved_flagstone"
});
const textureAliases = new Map();
for (const [category, values] of Object.entries(textureGroups)) for (const value of values.split(/\s+/)) textureAliases.set(value, category);

export function legacyTextureCategory(value) {
  const key = String(value?.id || value?.type || value || "").trim().toLowerCase();
  return textureAliases.get(key) || null;
}

export const LEGACY_AMBIENT_TYPES = Object.freeze("mist firefly ancestral_whisper arctic_drift aurora_ribbon aurora_ripple aurora_spindrift blizzard_surge chant_chime diamond_dust dragon_breath ember_fall ember_sparks falcon_cry forge_glow gear_whir icy_echo mist_glow snow_swirl soul_glow soul_mist soulstream steam_plume steam_vent storm_gale vale_breeze".split(" "));
const ambientTypes = new Set(LEGACY_AMBIENT_TYPES);

export function normalizeLegacyAmbientType(value) {
  const normalized = String(value || "").trim().toLowerCase().replace(/[\s-]+/g, "_");
  return ambientTypes.has(normalized) ? normalized : null;
}
