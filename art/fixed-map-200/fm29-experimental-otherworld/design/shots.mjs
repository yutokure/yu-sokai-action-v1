// FM-29 evidence camera frames: the player stands where the camera should be.
// Each map lists a `representative` shot (the Primary Landmark at the player's own default
// zoom 1: landmark, player scale, route and theme), a `wide-representative` and an `overview`
// shot (zoomed out, outside the range the player can reach — labelled as framing evidence
// only), and further shots of the other places. Every stand cell is open floor reachable from
// the gameplay spawn (pinned by the tests); the capture tool walks the hero there with
// keyboard input, then changes the camera zoom for the framing shots only.
export const SHOTS = {
  "fm29-01": [
    { name: "representative", x: 32.5, y: 22.5, zoom: 1, note: "On the die, south of the logic core: the gold heat spreader, the blue memory and logic cells with their traces, the four memory stacks, the cyan glow of the core." },
    { name: "wide-representative", x: 32.5, y: 19.5, zoom: 0.5, note: "The whole CPU socket: the frame of heat-sink fins, the band of silver socket pins and the die at its heart (zoom below the player's range)." },
    { name: "capacitor-forest", x: 12.5, y: 30.5, zoom: 1, note: "The capacitor forest in the west: blue electrolytic cans with a white polarity stripe, a data river and a gold bus." },
    { name: "ram-canyon", x: 57.5, y: 26.5, zoom: 1, note: "The RAM canyon: two DIMM sticks stand on end with a corridor between them, memory stacks in the aisle." },
    { name: "edge-connector", x: 32.5, y: 51.5, zoom: 1, note: "The start: the gold fingers of the edge connector and the three buses leaving it northwards." },
    { name: "resistor-array", x: 31.5, y: 40.5, zoom: 1, note: "The resistor array: ceramic bars with colour bands on either side of the centre bus." },
    { name: "overview", x: 32.5, y: 28.5, zoom: 0.4, note: "Zoomed-out overview: connector, three buses, resistors, capacitors, DIMMs and the CPU." }
  ],
  "fm29-02": [
    { name: "representative", x: 36.5, y: 17.5, zoom: 1, note: "In the reading court of the Tower of the Index: the celestial globe among four pedestals of open books, the rings of covers rising round it." },
    { name: "wide-representative", x: 36.5, y: 18.5, zoom: 0.5, note: "The whole Tower of the Index and Index Square below it (zoom below the player's range)." },
    { name: "avenue", x: 36.5, y: 50.5, zoom: 1, note: "The avenue north of the arrival steps: a red carpet between marble kerbs, lanterns, and the walls of bookcases on either side." },
    { name: "index-square", x: 36.5, y: 28.5, zoom: 1, note: "Index Square: a marble checker with a compass rose, columns and benches, the tower's gate ahead." },
    { name: "fiction-alley", x: 16.5, y: 45.5, zoom: 1, note: "An alley of the Fiction district: warm spines between dark shelf boards, reading nooks at the crossings." },
    { name: "science-alley", x: 58.5, y: 45.5, zoom: 1, note: "An alley of the Science district: the same bookcases in blues and teals." },
    { name: "overview", x: 36.5, y: 32.5, zoom: 0.35, note: "Zoomed-out overview: avenue, two districts, the square and the tower." }
  ],
  "fm29-03": [
    { name: "representative", x: 35.5, y: 37.5, zoom: 1, note: "On the ring road south of the carousel: the red-and-white disc, the gold hub, the mobiles and candy machines, the bulbs." },
    { name: "wide-representative", x: 35.5, y: 35.5, zoom: 0.5, note: "The carousel in its ring road with the play-mat round it (zoom below the player's range)." },
    { name: "block-castle", x: 55.5, y: 14.5, zoom: 1, note: "The yard of the studded-brick castle: a door of dreams on the keep wall, toys of the court." },
    { name: "ball-pit", x: 60.5, y: 49.5, zoom: 1, note: "The ball pit: a rim of teal bricks round a floor of coloured balls." },
    { name: "station", x: 9.5, y: 30.5, zoom: 1, note: "The station on the railway ring, the stopped train beside it." },
    { name: "pond", x: 52.5, y: 36.5, zoom: 1, note: "The pond printed on the play-mat, a sand rim, lily pads." },
    { name: "overview", x: 35.5, y: 27.5, zoom: 0.4, note: "Zoomed-out overview: striped rim, mat, railway ring, road, castle, pit, pond." }
  ],
  "fm29-04": [
    { name: "representative", x: 30.5, y: 14.5, zoom: 1, note: "On the court's north edge in front of the cake's chocolate door, at the player's own zoom: the whole three-tier cake is in the frame, the wide pink lowest tier with its white piping, the cream tier with its row of strawberries, the narrow pink top tier with its candle flames and cherry." },
    { name: "court", x: 30.5, y: 18.5, zoom: 1, note: "In the middle of the court, the golden sponge plate with the chocolate fountain, the candy machines and the candles, the foot of the cake ahead." },
    { name: "wide-representative", x: 30.5, y: 15.5, zoom: 0.5, note: "The cake and its court together (zoom below the player's range)." },
    { name: "town-square", x: 31.5, y: 32.5, zoom: 1, note: "The Town Square: a lemon disc on pink and white sugar tiles, sweet stalls and lanterns." },
    { name: "candy-street", x: 31.5, y: 48.5, zoom: 1, note: "The start: candy-cane posts at the gate, the sugar-tile street, gingerbread houses and lollipop trees." },
    { name: "caramel-pond", x: 43.5, y: 31.5, zoom: 1, note: "The caramel pond with its bubbles at the east end of the lane." },
    { name: "lollipop-grove", x: 46.5, y: 46.5, zoom: 1, note: "A lollipop grove in the south-east garden." },
    { name: "overview", x: 30.5, y: 26.5, zoom: 0.4, note: "Zoomed-out overview: gate, river, square and the cake." }
  ],
  "fm29-05": [
    { name: "representative", x: 28.5, y: 13.5, zoom: 1, note: "Inside the Swirl, south of its heart: the yellow and blue strokes spiralling round the star device, the cloud shrines and the stars set in them." },
    { name: "wide-representative", x: 28.5, y: 15.5, zoom: 0.5, note: "The whole Swirl, the village on the hill below it, the gilded frame (zoom below the player's range)." },
    { name: "arched-bridge", x: 28.5, y: 36.5, zoom: 1, note: "The arched wooden bridge over the pond of water-lily dabs." },
    { name: "village", x: 37.5, y: 25.5, zoom: 1, note: "The village on the hill: houses with yellow windows, a church, cypresses." },
    { name: "poppy-meadow", x: 48.5, y: 47.5, zoom: 1, note: "The poppy meadow with haystacks, at the foot of the picture." },
    { name: "unfinished-canvas", x: 66.5, y: 38.5, zoom: 1, note: "The wet edge: the last strokes of paint straying into bare canvas, a pencil outline of a tree." },
    { name: "pigment-heaps", x: 82.5, y: 15.5, zoom: 1, note: "Heaps of raw pigment beside the pencil house, at the far side of the canvas." },
    { name: "overview", x: 42.5, y: 24.5, zoom: 0.35, note: "Zoomed-out overview: the frame, the finished landscape and the unfinished canvas." }
  ],
  "fm29-06": [
    { name: "representative", x: 28.5, y: 31.5, zoom: 1, note: "In the white heart of the three discs: the cube that contains itself and the three obelisks, the grid, the cyan and magenta overlaps either side." },
    { name: "wide-representative", x: 28.5, y: 28.5, zoom: 0.55, note: "All three discs, their overlaps and the beams to the centre (zoom below the player's range)." },
    { name: "blue-monolith", x: 28.5, y: 41.5, zoom: 1, note: "The blue monolith in the purest part of the blue disc." },
    { name: "red-zone", x: 14.5, y: 20.5, zoom: 1, note: "The pure red region on the grid, the red monolith ahead." },
    { name: "green-zone", x: 42.5, y: 20.5, zoom: 1, note: "The pure green region." },
    { name: "arrival-pad", x: 28.5, y: 51.5, zoom: 1, note: "The start: a white pad on the black grid, the blue disc beginning to the north." },
    { name: "overview", x: 28.5, y: 28.5, zoom: 0.4, note: "Zoomed-out overview: the sub-pixel frame and the additive mix." }
  ],
  "fm29-07": [
    { name: "representative", x: 36.5, y: 21.5, zoom: 1, note: "In the castle courtyard on the seam of the render: textured stone, a red carpet and a throne to the west, a cyan wireframe of the same castle to the east, the origin marker." },
    { name: "wide-representative", x: 36.5, y: 20.5, zoom: 0.5, note: "The half-drawn castle, towers on both sides of the seam (zoom below the player's range)." },
    { name: "spawn-island", x: 36.5, y: 52.5, zoom: 1, note: "The start: the one island that is still rendered correctly." },
    { name: "torn-village", x: 13.5, y: 38.5, zoom: 1, note: "The village torn into scan-line bands, a roof that lost its texture." },
    { name: "grey-box", x: 11.5, y: 14.5, zoom: 1, note: "The prototype level: grey boxes with orange tops on a grey checker." },
    { name: "missing-texture-plains", x: 63.5, y: 46.5, zoom: 1, note: "The plain that has lost its texture: magenta and black." },
    { name: "loading-bar", x: 52.5, y: 49.5, zoom: 1, note: "The bridge that is a loading bar, stuck at sixty percent." },
    { name: "clipped-forest", x: 62.5, y: 24.5, zoom: 1, note: "The forest where trees stand inside the hedge wall." },
    { name: "overview", x: 36.5, y: 30.5, zoom: 0.35, note: "Zoomed-out overview: islands in the void, the bridges between them." }
  ],
  "fm29-08": [
    { name: "representative", x: 49.5, y: 24.5, zoom: 1, note: "Beside the tower on the plaza, at the player's own zoom: on the left the medieval keep, courses of cut stone with a battlement and a red brick roof; on the right the glass skyscraper driven through its side, a grid of window panes between steel mullions, with the stone cracked and fallen where it went through." },
    { name: "lobby", x: 40.5, y: 35.5, zoom: 1, note: "At the door of the tower, in the lobby: the stone wall of the keep and the glass wall of the skyscraper rise side by side above the lobby, a throne, a server rack, a drum and a torii on the floor." },
    { name: "wide-representative", x: 30.5, y: 24.5, zoom: 0.5, note: "The whole Anachronism Tower seen from the plaza to its west: keep, roof, glass tower and lobby, with the sectors of the square round it (zoom below the player's range)." },
    { name: "stone-age-camp", x: 12.5, y: 31.5, zoom: 1, note: "The Stone Age camp: huts of hide, a hearth, the totem and a ribcage." },
    { name: "classical-quarter", x: 21.5, y: 8.5, zoom: 1, note: "The Classical quarter: marble, a colonnade, mosaic stoas." },
    { name: "medieval-gate-town", x: 51.5, y: 8.5, zoom: 1, note: "The Medieval gate-town: half-timbered houses, a portcullis, armour." },
    { name: "steam-works", x: 69.5, y: 20.5, zoom: 1, note: "The Steam works: brick, a rail line, the clockwork engines." },
    { name: "modern-street", x: 67.5, y: 49.5, zoom: 1, note: "The Modern street: asphalt, glass towers, a bus shelter and a kiosk." },
    { name: "cyber-block", x: 32.5, y: 57.5, zoom: 1, note: "The Cyber block: neon slabs, a hologram obelisk." },
    { name: "overview", x: 40.5, y: 35.5, zoom: 0.4, note: "Zoomed-out overview: six wedges round the square." }
  ],
  "fm29-09": [
    { name: "representative", x: 19.5, y: 16.5, zoom: 1, note: "In the common hall by the great rug: the hearth on the north wall, round tables, the door to the balcony beyond." },
    { name: "wide-representative", x: 19.5, y: 17.5, zoom: 0.6, note: "The whole inn on its rock, the pier at the west and the planet at the north-east (zoom below the player's range)." },
    { name: "star-road-pier", x: 6.5, y: 20.5, zoom: 1, note: "The start: the glass pier with its star road leading to the inn's door." },
    { name: "balcony", x: 27.5, y: 7.5, zoom: 1, note: "On the balcony's north-east corner by the railing, at the player's own zoom: the ringed planet fills the upper right of the frame (banded blue disc with a lit limb, a ring sloping across it) clear of the minimap, the glass balcony and its railing below, the inn's lamps at the bottom." },
    { name: "garden", x: 19.5, y: 30.5, zoom: 1, note: "The garden south of the inn: hedges, a well and benches." },
    { name: "guest-rooms", x: 28.5, y: 14.5, zoom: 1, note: "A guest room off the corridor: a bed, a wardrobe, a lamp." },
    { name: "overview", x: 22.5, y: 18.5, zoom: 0.5, note: "Zoomed-out overview of the rock in the star field." }
  ],
  "fm29-10": [
    { name: "representative", x: 44.5, y: 44.5, zoom: 1, note: "On the dais south of the globe: the gold and lapis rings, the four astrolabes, the carpets running out to the doors." },
    { name: "wide-representative", x: 44.5, y: 40.5, zoom: 0.5, note: "The dais, the twelve carpets of the clock face and the thresholds round the hall (zoom below the player's range)." },
    { name: "forecourt", x: 44.5, y: 80.5, zoom: 1, note: "The forecourt and the carpeted steps up to the hall." },
    { name: "golden-door", x: 44.5, y: 6.5, zoom: 1, note: "The thirteenth door on the north axis: the golden chamber and the door of dreams." },
    { name: "reception", x: 38.5, y: 57.5, zoom: 1, note: "The reception desk near the south entrance: sofas, kiosks, vending machines." },
    { name: "forest-threshold", x: 76.5, y: 47.5, zoom: 1, note: "The threshold of the forest world: grass, trees, green walls." },
    { name: "dream-threshold", x: 67.5, y: 25.5, zoom: 1, note: "The threshold of the dream world: a violet ripple floor, a door, a mobile." },
    { name: "overview", x: 44.5, y: 40.5, zoom: 0.3, note: "Zoomed-out overview: the whole hall and its twelve thresholds." }
  ]
};
