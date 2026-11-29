// FM-16 evidence camera frames: the player stands where the camera should be.
// Each map lists a `representative` shot (Primary Landmark, scale, route, theme)
// and an `overview` shot; further shots show the other places of the map. Every
// stand cell is open floor reachable from the gameplay spawn (pinned by the tests);
// the capture tool walks the hero there with keyboard input.
export const SHOTS = {
  "fm16-01": [
    { name: "representative", x: 29.5, y: 26.5, zoom: 0.3, note: "The Drum Tower at the crossing seen from the avenue: brick platform with its vaulted door, two storeys of red pillars, green double eaves, lions and bronze vats at its foot." },
    { name: "yamen", x: 17.5, y: 15.5, zoom: 0.9, note: "The yamen gate with its stone lions, the great drum and the red-walled yard." },
    { name: "garden", x: 49.5, y: 20.5, zoom: 1, note: "The scholar's garden behind the white wall: plum trees, scholar rocks and the lotus pond." },
    { name: "market", x: 46.5, y: 35.5, zoom: 0.9, note: "The lantern market in the south-east quarter, stalls under red awnings." },
    { name: "overview", x: 29.5, y: 25.5, zoom: 0.22, note: "Zoomed-out gameplay overview." }
  ],
  "fm16-02": [
    { name: "representative", x: 20.5, y: 18.5, zoom: 0.3, note: "The three-storey Red Pavilion closing the lantern square, its red pillars and lit lattice under red tiles, lions at the door." },
    { name: "street", x: 8.5, y: 21.5, zoom: 0.9, note: "The main street under strings of red lanterns, shop fronts on both sides." },
    { name: "shrine", x: 38.5, y: 21.5, zoom: 1, note: "The earth-god shrine at the east end of the street." },
    { name: "noodles", x: 35.5, y: 31.5, zoom: 1, note: "The steaming noodle yard behind the alleys." },
    { name: "overview", x: 22.5, y: 24.5, zoom: 0.4, note: "Zoomed-out gameplay overview." }
  ],
  "fm16-03": [
    { name: "representative", x: 18.5, y: 27.5, zoom: 0.27, note: "The Bagua platform with its taiji disc and ring of trigrams in front of the blue-roofed Hall of the Supreme Ultimate, seen from the head of the stair." },
    { name: "stair", x: 18.5, y: 52.5, zoom: 0.8, note: "The paifang at the foot of the cliff stair and the first flight of steps." },
    { name: "pavilion", x: 25.5, y: 41.5, zoom: 1, note: "The red-pillared rest pavilion among the pines." },
    { name: "terrace", x: 9.5, y: 36.5, zoom: 1, note: "The bronze censer terrace with its stele." },
    { name: "overview", x: 18.5, y: 30.5, zoom: 0.28, note: "Zoomed-out gameplay overview." }
  ],
  "fm16-04": [
    { name: "representative", x: 31.5, y: 27.5, zoom: 0.3, note: "The Hall of Supreme Harmony on its three marble terraces at the end of the great court, the staircase running up to the throne, the second hall's roof behind." },
    { name: "gate", x: 31.5, y: 50.5, zoom: 0.7, note: "The red Gate of Supreme Harmony and its five-wide passage." },
    { name: "bridge", x: 31.5, y: 58.5, zoom: 0.8, note: "The central marble bridge over the Golden Water with its gilded lions." },
    { name: "gallery", x: 14.5, y: 34.5, zoom: 0.9, note: "The yellow-roofed gallery along the west side of the court and a bronze censer." },
    { name: "overview", x: 31.5, y: 36.5, zoom: 0.24, note: "Zoomed-out gameplay overview." }
  ],
  "fm16-05": [
    { name: "representative", x: 37.5, y: 24.5, zoom: 0.5, note: "The Water Stage on its island in the pool: red pillars, open lacquered stage, green double eaves, the zig-zag bridge and covered boats." },
    { name: "promenade", x: 22.5, y: 20.5, zoom: 0.9, note: "The pool promenade with lantern posts and stalls." },
    { name: "bridge", x: 34.5, y: 32.5, zoom: 0.9, note: "The south promenade at the foot of the zig-zag bridge." },
    { name: "block", x: 6.5, y: 40.5, zoom: 1, note: "A lane in the south-west block between white walls and black tiles." },
    { name: "overview", x: 38.5, y: 27.5, zoom: 0.26, note: "Zoomed-out gameplay overview." }
  ],
  "fm16-06": [
    { name: "representative", x: 21.5, y: 18.5, zoom: 0.4, note: "The great single-span stone arch bridge crossing the river from the west bank, stone lions at the head, terraces beyond." },
    { name: "span", x: 26.5, y: 18.5, zoom: 0.8, note: "Standing on the crown of the bridge over the green river." },
    { name: "plaza", x: 11.5, y: 20.5, zoom: 0.9, note: "The village plaza under the great camphor." },
    { name: "terraces", x: 44.5, y: 12.5, zoom: 0.9, note: "The rice terraces on the east bank, flooded paddies and seedlings between bunds." },
    { name: "overview", x: 27.5, y: 19.5, zoom: 0.4, note: "Zoomed-out gameplay overview." }
  ],
  "fm16-07": [
    { name: "representative", x: 22.5, y: 16.5, zoom: 0.5, note: "The Main Hall at the end of the court with the golden Buddha in its open doors, bell and drum towers either side." },
    { name: "path", x: 27.5, y: 46.5, zoom: 0.9, note: "The leaf-strewn path through the bamboo clumps." },
    { name: "gate", x: 22.5, y: 26.5, zoom: 0.9, note: "The small red gate in the ochre wall." },
    { name: "pagoda", x: 10.5, y: 23.5, zoom: 0.9, note: "The stone pagoda in the west court." },
    { name: "overview", x: 22.5, y: 24.5, zoom: 0.36, note: "Zoomed-out gameplay overview." }
  ],
  "fm16-08": [
    { name: "representative", x: 28.5, y: 39.5, zoom: 0.45, note: "The round training ground: earth arena, paving ring, weapon racks, plum-blossom stakes and the monument on its pale plinth." },
    { name: "hall", x: 28.5, y: 16.5, zoom: 0.8, note: "The main hall on the north terrace, doors open on the altar." },
    { name: "grove", x: 10.5, y: 29.5, zoom: 0.9, note: "The grove of small brick stupas on mossy ground." },
    { name: "tea", x: 46.5, y: 43.5, zoom: 1, note: "The tea pavilion on the cliff edge." },
    { name: "overview", x: 28.5, y: 31.5, zoom: 0.3, note: "Zoomed-out gameplay overview." }
  ],
  "fm16-09": [
    { name: "representative", x: 36.5, y: 27.5, zoom: 0.3, note: "The Great Gate: triple-eaved grey tile tower with red pillars straddling the long vaulted tunnel, seen from inside the barbican." },
    { name: "bridge", x: 25.5, y: 38.5, zoom: 0.8, note: "The plank bridge over the moat towards the arrow tower and the outer gate." },
    { name: "tunnel", x: 36.5, y: 14.5, zoom: 0.8, note: "Inside the Great Gate's tunnel." },
    { name: "plaza", x: 36.5, y: 6.5, zoom: 0.7, note: "The inner-city plaza behind the gate, drum and bell." },
    { name: "camp", x: 14.5, y: 44.5, zoom: 0.9, note: "The caravan camp outside the moat, carts and braziers at sunset." },
    { name: "overview", x: 36.5, y: 27.5, zoom: 0.22, note: "Zoomed-out gameplay overview." }
  ],
  "fm16-10": [
    { name: "representative", x: 35.5, y: 26.5, zoom: 0.3, note: "The Jade Throne Hall at the head of the golden aisle, the plaza ring with its moon gate in front." },
    { name: "arrival", x: 35.5, y: 60.5, zoom: 0.8, note: "The arrival platform with the portal frame, and the jade bridge to the central island." },
    { name: "observatory", x: 9.5, y: 28.5, zoom: 0.9, note: "The observatory island: astrolabe, celestial globe, constellations." },
    { name: "garden", x: 12.5, y: 48.5, zoom: 0.9, note: "The lily garden island with its jade-green pond." },
    { name: "grove", x: 58.5, y: 48.5, zoom: 0.9, note: "The crystal grove island." },
    { name: "overview", x: 35.5, y: 40.5, zoom: 0.22, note: "Zoomed-out gameplay overview." }
  ]
};
