// FM-17 evidence camera frames: the player stands where the camera should be.
// Each map lists a `representative` shot (Primary Landmark, scale, route, theme)
// and an `overview` shot; further shots show the other places of the map.
export const SHOTS = {
  "fm17-01": [
    { name: "approach-1", x: 36.5, y: 44.5, note: "Through the south gate: the plaza of pale and turquoise inlay opens ahead, the lake garden's palms beyond." },
    { name: "approach-2", x: 36.5, y: 34.5, note: "At the foot of the causeway: pillars along the slab road, the island and the gold dome rising out of the turquoise water." },
    { name: "representative", x: 36.5, y: 27.5, note: "Arrival on the island steps, default camera: the gold-domed spring pavilion with its fountains, the pillared causeway behind and the lake garden around." },
    { name: "wide-representative", x: 36.5, y: 33, zoom: 0.42, note: "Wide view (zoom below the player's 1-2 range): the whole pavilion on its island, the causeway, the lake garden and the boulevard." },
    { name: "overview", x: 36, y: 28, zoom: 0.3, note: "Wide overview (zoom below the player's range)." }
  ],
  "fm17-02": [
    { name: "approach-1", x: 25.5, y: 42.5, note: "On the caravan road in the yard: the gatehouse ahead, the camp to the left, the pen to the right." },
    { name: "approach-2", x: 25.5, y: 33.5, note: "At the apron: the tile-framed portal and the first of the dark entrance hall." },
    { name: "representative", x: 25.5, y: 28.5, note: "In the mouth of the gatehouse, default camera: the two towers' tile bands on either side of the dark, lamp-lit entrance hall that leads to the court." },
    { name: "wide-representative", x: 25.5, y: 28.5, zoom: 0.5, note: "Wide view (zoom below the player's 1-2 range): the gatehouse seen from its mouth: two towers with gold caps, the tile-framed portal and the entrance hall." },
    { name: "court", x: 25.5, y: 15, zoom: 1, note: "The court beyond the hall: the long pool, the host's open hall at the far end of the axis." },
    { name: "camp", x: 11, y: 40, zoom: 1, note: "The caravan camp with its fire, tents and the watering place." },
    { name: "overview", x: 25, y: 26, zoom: 0.3, note: "Wide overview (zoom below the player's range)." }
  ],
  "fm17-03": [
    { name: "approach-1", x: 32.5, y: 46.5, note: "Walking north up the south avenue under awnings: a white glow ahead where the avenues cross." },
    { name: "approach-2", x: 32.5, y: 36.5, note: "Entering the hall's south mouth between turquoise pillars." },
    { name: "representative", x: 33.5, y: 28.5, note: "Inside the round hall beside the fountain, default camera: tiled rings, pillar ring and lanterns in a shaft of white light, the avenues running away under awnings." },
    { name: "wide-representative", x: 32.5, y: 31.5, zoom: 0.55, note: "Wide view (zoom below the player's 1-2 range): the whole round hall at the crossing with its avenues." },
    { name: "spice-lane", x: 14.5, y: 7.5, zoom: 1, note: "A three-cell lane in the spice quarter under red and saffron awnings." },
    { name: "sun-court", x: 47.5, y: 45.5, zoom: 1, note: "The sun-struck court of the food quarter with its ring mosaic, tea tables and the great tree." },
    { name: "overview", x: 33.5, y: 27.5, zoom: 0.3, note: "Wide overview (zoom below the player's range)." }
  ],
  "fm17-04": [
    { name: "approach-1", x: 28.5, y: 22.5, note: "Walking north up the water garden along the canal: the white stair and the hall's blue tile band at the top of the screen." },
    { name: "approach-2", x: 28.5, y: 13.5, note: "On the stair: the red carpet climbs to the gold dais and the throne appears at the head of the axis." },
    { name: "representative", x: 28.5, y: 9.5, note: "At the carpet's end, one tile before the dais step, default camera and HUD: the red carpet runs up to the throne, which sits between two ivory arm-rests under a tall navy wing-back with a gold edge and a white crest stone, on a gold dais." },
    { name: "wide-representative", x: 28.5, y: 12.5, zoom: 0.5, note: "Wide view (zoom below the player's 1-2 range): the whole audience hall with its two files of pillars, the carpet and the throne." },
    { name: "garden", x: 28.5, y: 37.5, zoom: 1, note: "The water garden: the cross of turquoise canals, the octagonal pool and the four green quarters." },
    { name: "drum-gate", x: 28.5, y: 52.5, zoom: 1, note: "The drum-house gate with its two domed towers." },
    { name: "forecourt", x: 28.5, y: 62.5, zoom: 1, note: "The sun-baked outer court between the barracks, the great gate beyond." },
    { name: "overview", x: 28.5, y: 40.5, zoom: 0.25, note: "Wide overview (zoom below the player's range)." }
  ],
  "fm17-05": [
    { name: "approach-1", x: 36.5, y: 56.5, note: "Through the south portal into the plaza: the star inlay and the pool ahead, the hall too far to see." },
    { name: "approach-2", x: 36.5, y: 28.5, note: "Crossing the field of prayer mats toward the hall: its lit facade and the foot of the minarets enter the top of the screen." },
    { name: "representative", x: 36.5, y: 15.5, note: "At the foot of the prayer hall, default camera: the lit facade, the glowing mihrab niche, the drum of the dome and the bases of the two minarets above the rows of prayer mats." },
    { name: "wide-representative", x: 36.5, y: 19.5, zoom: 0.4, note: "Wide view (zoom below the player's 1-2 range): the turquoise dome on its lit drum, the two minarets and the glowing mihrab above the plaza." },
    { name: "pool", x: 36.5, y: 45.5, zoom: 1, note: "The octagonal ablution pool inside the great star of inlaid stone, in the middle of the emptiness." },
    { name: "arcade", x: 8.5, y: 30.5, zoom: 1, note: "The shaded west arcade with its columns and lamps." },
    { name: "portal", x: 36.5, y: 58.5, zoom: 1, note: "The south portal's two towers seen from inside the plaza." },
    { name: "overview", x: 36.5, y: 40.5, zoom: 0.25, note: "Wide overview (zoom below the player's range)." }
  ],
  "fm17-06": [
    { name: "approach-1", x: 24.5, y: 46.5, note: "From the wadi up the first stair: the garden terraces above, the plaza still out of sight." },
    { name: "approach-2", x: 22.5, y: 25.5, note: "On the cistern terrace after the third stair: the granary garden above and, at the top of the screen, the first glimpse of the tower's cap." },
    { name: "representative", x: 24.5, y: 11.5, note: "At the summit stair, default camera: the whitewashed tower with its blue shutters, lit slits and stepped turquoise cap above the granary terrace." },
    { name: "wide-representative", x: 24.5, y: 12.5, zoom: 0.55, note: "Wide view (zoom below the player's 1-2 range): the summit stair and the whole tower with its turquoise cap, cliff windows glowing on either side." },
    { name: "plaza", x: 22.5, y: 33.5, zoom: 1, note: "The plaza of the well and the communal oven, houses terraced above and below." },
    { name: "wadi", x: 24.5, y: 60.5, zoom: 1, note: "The dry wadi with its thread of water, goat pens and the first stair." },
    { name: "cistern", x: 21.5, y: 26.5, zoom: 1, note: "The cistern terrace between the plaza and the granary." },
    { name: "overview", x: 23.5, y: 33.5, zoom: 0.3, note: "Wide overview (zoom below the player's range)." }
  ],
  "fm17-07": [
    { name: "approach-1", x: 46.5, y: 23.5, note: "Walking west along the avenue of guardians: obelisk ahead, the pylon behind, the head still out of sight to the left." },
    { name: "approach-2", x: 38.5, y: 23.5, note: "Ten tiles on: gold and lapis stripes and a rose-coloured cheek enter the left edge of the screen." },
    { name: "representative", x: 31.5, y: 24.5, note: "Beside the runtime spawn (cell 32,24), default camera: the whole of the colossus's face — headdress, brows, white eyes, nose, mouth, chin and beard — with its shoulder, broken arm and drowned chest under the dune." },
    { name: "wide-representative", x: 40.5, y: 24.5, zoom: 0.42, note: "Wide view (zoom below the player's 1-2 range): the whole fallen colossus — head, shoulders, broken arm, open hand — lying in its halo of sand." },
    { name: "pylon", x: 50.5, y: 22.5, zoom: 1, note: "The pylon gate: one tower standing, one collapsed, the guardians of the avenue before it." },
    { name: "pillars", x: 10.5, y: 22.5, zoom: 1, note: "The field of broken pillars with fallen arches." },
    { name: "stair", x: 8.5, y: 24.5, zoom: 1, note: "The sealed stair that goes down into the sand." },
    { name: "overview", x: 36.5, y: 24.5, zoom: 0.3, note: "Wide overview (zoom below the player's range)." }
  ],
  "fm17-08": [
    { name: "approach-1", x: 7.5, y: 7.5, note: "The bottom of the entry shaft: a spiral stair under a bright circle, black water beside the ring walkway." },
    { name: "approach-2", x: 12.5, y: 25.5, note: "Over the west bridge and along the causeway through the flooded hall: the central chamber's pale glow ahead." },
    { name: "representative", x: 27.5, y: 25.5, note: "On the pool's west lip, default camera: the pillar of daylight falling on the square pool, turquoise columns and fountains around it." },
    { name: "wide-representative", x: 27.5, y: 25.5, zoom: 0.55, note: "Wide view (zoom below the player's 1-2 range): the whole central chamber with its pool and ring of pillars." },
    { name: "flooded-hall", x: 16.5, y: 25.5, zoom: 1, note: "The west flooded hall: a forest of columns in knee-deep water around a dry causeway." },
    { name: "pumps", x: 30.5, y: 14.5, zoom: 1, note: "The pump gallery north of the central chamber." },
    { name: "overview", x: 27.5, y: 25.5, zoom: 0.3, note: "Wide overview (zoom below the player's range)." }
  ],
  "fm17-09": [
    { name: "approach-1", x: 21.5, y: 32.5, note: "Two thirds of the way up the road, still among the dunes: a guide lamp on the shoulder, and a warm stain on the northern sand beyond the crest." },
    { name: "approach-2", x: 22.5, y: 21.5, note: "On the knife edge below the summit: the beacon's orange light already lies on the road and brightens toward the top of the frame, the pale sun-ring platform just entering it; the tower itself is still out of sight." },
    { name: "approach-3", x: 22.5, y: 14.5, note: "On the sun-ring platform, default camera: the gallery and plinth of the lighthouse appear at the top edge of the frame — the tower rises out of the top as the hero walks on." },
    { name: "representative", x: 22.5, y: 9.5, note: "Arrival on the door step, default camera: the whole six-row lighthouse in one frame — red roof, burning yellow lantern with a white-hot core and rays of light across the dark ridge, dark gallery, red-and-white striped shaft, plinth and door." },
    { name: "wide-representative", x: 22.5, y: 12.5, zoom: 0.42, note: "Wide view (zoom below the player's 1-2 range): the whole lighthouse over its sun-ring platform and the last stretch of road." },
    { name: "salt-pan", x: 22.5, y: 64.5, note: "The glittering salt pan in the middle of the road, with the brackish seep at its edge." },
    { name: "wreck", x: 24.5, y: 96.5, note: "The wrecked caravan on its plateau." },
    { name: "arch", x: 28.5, y: 44.5, note: "The wind-carved rock arch and the dead camp fire." },
    { name: "wadi", x: 22.5, y: 114.5, note: "The wadi mouth where the road begins." },
    { name: "overview", x: 22.5, y: 64.5, zoom: 0.2, note: "Wide overview (zoom below the player's range)." }
  ],
  "fm17-10": [
    { name: "approach-1", x: 18.5, y: 19.5, note: "The stepped ramp down to the half-open portcullis and its one-cell gap." },
    { name: "approach-2", x: 18.5, y: 38.5, note: "Down the red carpet at the south end of the hall of pillars: the star-floored antechamber ahead." },
    { name: "representative", x: 18.5, y: 49.5, note: "At the door of the burial chamber, default camera: the royal sarcophagus on its golden dais between four turquoise pillars, in the warmest light of the pack." },
    { name: "wide-representative", x: 18.5, y: 48.5, zoom: 0.55, note: "Wide view (zoom below the player's 1-2 range): the whole burial chamber at the end of the axis." },
    { name: "hall", x: 18.5, y: 30.5, zoom: 1, note: "The hall of pillars where the game starts: painted walls, braziers, sarcophagi in the niches, sand spilled across the carpet." },
    { name: "antechamber", x: 18.5, y: 43.5, zoom: 1, note: "The star-floored antechamber with the treasury and the archive on its flanks." },
    { name: "funnel", x: 18.5, y: 6.5, zoom: 1, note: "The moonlit funnel of sand between the half-buried pylons." },
    { name: "overview", x: 18.5, y: 30.5, zoom: 0.3, note: "Wide overview (zoom below the player's range)." }
  ],
};
