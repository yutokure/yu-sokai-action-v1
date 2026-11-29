// FM-15 evidence camera frames: the player stands where the camera should be.
// Each map lists a `representative` shot (Primary Landmark, scale, route, theme)
// and an `overview` shot; further shots show the other places of the map.
export const SHOTS = {
  "fm15-01": [
    { name: "representative", x: 29.5, y: 17, zoom: 0.8, note: "The honjin's long gatehouse with its red-lacquered jambs seen from the crossing, houses and lanterns along the road." },
    { name: "kido", x: 7, y: 20, zoom: 1, note: "The west gate (kido) and the first terraces of the street." },
    { name: "teahouse", x: 45, y: 20, zoom: 1.1, note: "The tea house porch with red benches." },
    { name: "inari", x: 49, y: 5, zoom: 1.2, note: "The Inari shrine in the north-east fields." },
    { name: "overview", x: 29, y: 20, zoom: 0.45, note: "Zoomed-out gameplay overview." }
  ],
  "fm15-02": [
    { name: "representative", x: 17.5, y: 33, zoom: 0.62, note: "The great torii at the top of the stone steps, lantern avenue, court and haiden beyond." },
    { name: "steps", x: 17.5, y: 38, zoom: 0.9, note: "The mossy stone steps flanked by lanterns." },
    { name: "chozuya", x: 15, y: 49, zoom: 0.9, note: "The purification pavilion and lotus pond." },
    { name: "haiden", x: 17.5, y: 17, zoom: 0.9, note: "The haiden porch with bell, offering box and komainu." },
    { name: "overview", x: 17.5, y: 37, zoom: 0.3, note: "Zoomed-out gameplay overview." }
  ],
  "fm15-03": [
    { name: "representative", x: 14.5, y: 11.5, zoom: 1, note: "The sacred cedar wound with shimenawa, the altar at its foot, mossy lanterns and the sanctuary behind." },
    { name: "stair", x: 12, y: 36, zoom: 1.1, note: "The first switchback of the mossy stair." },
    { name: "pool", x: 25.5, y: 8.5, zoom: 1.2, note: "The waterfall and jade pool." },
    { name: "hut", x: 7, y: 25.5, zoom: 1.2, note: "The hermit's hut terrace." },
    { name: "overview", x: 17, y: 22, zoom: 0.5, note: "Zoomed-out gameplay overview." }
  ],
  "fm15-04": [
    { name: "representative", x: 17.5, y: 41.5, zoom: 0.3, note: "The five-storey pagoda on its platform with stone lanterns, the court, the kondo and the colonnade." },
    { name: "sanmon", x: 28, y: 57, zoom: 0.85, note: "The two-storey sanmon gate and its guardians at the head of the axis." },
    { name: "kondo", x: 40, y: 38, zoom: 0.9, note: "The kondo with censers and banners." },
    { name: "cloister", x: 6, y: 28, zoom: 1, note: "The covered cloister corridor behind the vermilion colonnade." },
    { name: "overview", x: 28, y: 32, zoom: 0.36, note: "Zoomed-out gameplay overview." }
  ],
  "fm15-05": [
    { name: "representative", x: 40.5, y: 22.5, zoom: 0.3, note: "The tenshu on its stone base above the moat, the gate tower and bridge in front." },
    { name: "crank", x: 44, y: 45, zoom: 0.75, note: "The crank of the main street where it jogs east." },
    { name: "market", x: 53, y: 38, zoom: 0.9, note: "The market plaza ringed with stalls and merchant rows." },
    { name: "samurai", x: 12, y: 44, zoom: 1, note: "A walled samurai lot with its garden." },
    { name: "temple", x: 71.5, y: 56.5, zoom: 1, note: "The temple row with its graveyard." },
    { name: "overview", x: 40, y: 33, zoom: 0.3, note: "Zoomed-out gameplay overview." }
  ],
  "fm15-06": [
    { name: "representative", x: 18.5, y: 19.5, zoom: 0.8, note: "The vermilion arched bridge at the waist of the jade pond, ring path, lanterns and cherry trees." },
    { name: "dry-garden", x: 38, y: 17, zoom: 0.9, note: "The raked gravel dry garden with its rock islands, seen from the tea house veranda." },
    { name: "teahouse", x: 38, y: 9, zoom: 1.1, note: "The thatched tea house interior and veranda." },
    { name: "moss", x: 10, y: 8, zoom: 1.1, note: "The moss garden and the small waterfall." },
    { name: "overview", x: 23, y: 20, zoom: 0.5, note: "Zoomed-out gameplay overview." }
  ],
  "fm15-07": [
    { name: "representative", x: 20, y: 8.5, zoom: 0.85, note: "The steaming open-air rock bath with lanterns, boulders, snow pines and the veranda behind." },
    { name: "genkan", x: 20, y: 27.5, zoom: 1, note: "The lantern-lit snow yard and the genkan entrance." },
    { name: "rooms", x: 17.5, y: 16.5, zoom: 0.9, note: "Tatami guest rooms between the two corridors." },
    { name: "bath", x: 30, y: 25, zoom: 1.2, note: "The indoor bath hall." },
    { name: "overview", x: 19.5, y: 15.5, zoom: 0.6, note: "Zoomed-out gameplay overview." }
  ],
  "fm15-08": [
    { name: "representative", x: 20.5, y: 39.5, zoom: 0.5, note: "The great fishing boat hauled out on the sand with nets, barrels and the thatched huts behind." },
    { name: "pier", x: 36, y: 38, zoom: 0.8, note: "The plank pier between moored boats, lantern at its head." },
    { name: "market", x: 48.5, y: 25.5, zoom: 0.9, note: "The fish market and the drying racks on the sand." },
    { name: "point", x: 63, y: 28, zoom: 0.9, note: "The rocky point with its stone beacon." },
    { name: "overview", x: 36, y: 24, zoom: 0.36, note: "Zoomed-out gameplay overview." }
  ],
  "fm15-09": [
    { name: "representative", x: 43.5, y: 7, zoom: 0.8, note: "The hermitage clearing at the end of the path: thatched hut, stone lantern, bamboo walls." },
    { name: "path", x: 15, y: 22, zoom: 1.1, note: "The narrow stone path between bamboo walls with a shaft of light." },
    { name: "jizo", x: 7.5, y: 16.5, zoom: 1.3, note: "The Jizo clearing." },
    { name: "bridge", x: 26, y: 11, zoom: 1.2, note: "The plank bridge over the stream." },
    { name: "overview", x: 26, y: 18, zoom: 0.55, note: "Zoomed-out gameplay overview." }
  ],
  "fm15-10": [
    { name: "representative", x: 33.5, y: 30, zoom: 0.8, note: "The ruined barrier gate across the road with its ring of foxfire." },
    { name: "crossroads", x: 49, y: 26.5, zoom: 0.9, note: "The Jizo circle and the faded summoning ring at the crossroads." },
    { name: "tea-house", x: 17, y: 34, zoom: 1, note: "The collapsed tea house with its cobwebs and the lamp that is still lit." },
    { name: "tunnel", x: 56, y: 14, zoom: 0.8, note: "The torii tunnel climbing to the fox shrine." },
    { name: "pond", x: 10.5, y: 17.5, zoom: 0.9, note: "The foxfire pond." },
    { name: "overview", x: 32, y: 26, zoom: 0.4, note: "Zoomed-out gameplay overview." }
  ]
};
