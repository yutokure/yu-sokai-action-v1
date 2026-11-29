// FM-25 evidence camera frames: the player stands where the camera should be.
// Each map lists a `representative` shot (the Primary Landmark at the player's own default
// zoom 1: landmark, player scale, route and theme), a `wide-representative` and an `overview`
// shot (zoomed out, outside the range the player can reach — labelled as framing evidence
// only), and further shots of the other places. Every stand cell is open floor reachable from
// the gameplay spawn (pinned by the tests); the capture tool walks the hero there with
// keyboard input, then changes the camera zoom for the framing shots only.
export const SHOTS = {
  "fm25-01": [
    { name: "representative", x: 24.5, y: 28.5, zoom: 1, note: "The Sun Sanctum seen from its south door: the floor is a stepped pyramid of squares from black stone to white gold, the capstone altar and four gold columns at its heart, the shaft of light falling on it." },
    { name: "wide-representative", x: 24.5, y: 26.5, zoom: 0.55, note: "The whole Sun Sanctum and the three corridors round it at one glance (zoom below the player's range)." },
    { name: "corridor", x: 12.5, y: 44.5, zoom: 1, note: "The outer corridor: black floor, frieze of gold, turquoise and red along the wall, a guardian in its niche, torches at the corner." },
    { name: "great-door", x: 24.5, y: 34.5, zoom: 1, note: "The inner corridor in front of the great door on the south axis: the first warm light." },
    { name: "overview", x: 24.5, y: 25.5, zoom: 0.4, note: "Zoomed-out overview: three nested square corridors round the sanctum." }
  ],
  "fm25-02": [
    { name: "representative", x: 35.5, y: 23.5, zoom: 1, note: "The door of the Temple: the front row of white columns, the three marble steps, the walled cella with its lapis meander and gold pedestal, the fallen north-east corner to the right." },
    { name: "wide-representative", x: 35.5, y: 22.5, zoom: 0.5, note: "The whole Temple, steps, peristyle and cella, with the sea beyond the cliff (zoom below the player's range)." },
    { name: "propylon", x: 35.5, y: 62.5, zoom: 1, note: "The broken gate of the sanctuary between its two heavy pylons." },
    { name: "great-altar", x: 35.5, y: 56.5, zoom: 1, note: "The middle terrace: the great altar on its marble platform, the stair up beyond." },
    { name: "stoa", x: 16.5, y: 50.5, zoom: 1, note: "Inside the long colonnade on the west of the terrace." },
    { name: "spring", x: 55.5, y: 51.5, zoom: 1, note: "The marble-rimmed spring pool on the middle terrace." },
    { name: "overview", x: 35.5, y: 41.5, zoom: 0.32, note: "Zoomed-out overview of the three terraces up the hill." }
  ],
  "fm25-03": [
    { name: "representative", x: 36.5, y: 15.5, zoom: 1, note: "On the Great Pyramid's stair: the pale lip and dark riser of every tier, the broad stair through them, moss and trees taking the stone, the summit shrine above." },
    { name: "wide-representative", x: 36.5, y: 17.5, zoom: 0.5, note: "The whole stepped pyramid with its summit shrine, in the jungle (zoom below the player's range)." },
    { name: "plaza", x: 36.5, y: 54.5, zoom: 1, note: "The round clearing of stelae with its altar, giant trees at the rim." },
    { name: "ball-court", x: 15.5, y: 39.5, zoom: 1, note: "The I-shaped ball court: playing floor between the two long sloped walls." },
    { name: "palace", x: 51.5, y: 41.5, zoom: 1, note: "The half-fallen palace: cells, a breach in the south wall." },
    { name: "cenote", x: 10.5, y: 18.5, zoom: 1, note: "The sacred pool in the far north-west." },
    { name: "overview", x: 36.5, y: 35.5, zoom: 0.4, note: "Zoomed-out overview: the chain of places along the causeway." }
  ],
  "fm25-04": [
    { name: "representative", x: 33.5, y: 27.5, zoom: 1, note: "Standing on the sand: the sun mosaic of marble and gold, the podium wall and the first tiers round the arena, a gate on either side." },
    { name: "wide-representative", x: 33.5, y: 26.5, zoom: 0.55, note: "The whole arena: eight tiers, the imperial box to the north, the fallen north-west quarter (zoom below the player's range)." },
    { name: "vomitorium", x: 33.5, y: 42.5, zoom: 1, note: "The long dark tunnel under the seating, torches on its piers, daylight at its end." },
    { name: "south-gate", x: 33.5, y: 52.5, zoom: 1, note: "The forecourt and the south gate where the visit begins." },
    { name: "imperial-box", x: 33.5, y: 13.5, zoom: 1, note: "The imperial box: the red carpet to the throne between pale columns." },
    { name: "breach", x: 17.5, y: 13.5, zoom: 1, note: "The fallen north-west quarter: rubble, moss and fallen columns where the wall came down." },
    { name: "overview", x: 33.5, y: 30.5, zoom: 0.4, note: "Zoomed-out overview of the oval arena and its forecourt." }
  ],
  "fm25-05": [
    { name: "representative", x: 31.5, y: 13.5, zoom: 1, note: "At the head of the stair between the colossus' knees: his hands on the thighs, the chest above, the gold-and-lapis head-dress and the face at the top of the frame." },
    { name: "wide-representative", x: 32.5, y: 15.5, zoom: 0.5, note: "The whole seated colossus: crown, head-dress, face, chest, hands, knees and the stair between them (zoom below the player's range)." },
    { name: "plaza", x: 32.5, y: 52.5, zoom: 1, note: "The empty plaza: the sun disc inlaid in the flags, the long stair ahead." },
    { name: "fallen-face", x: 17.5, y: 49.5, zoom: 1, note: "The giant's fallen face half buried in the sand." },
    { name: "avenue", x: 32.5, y: 70.5, zoom: 1, note: "The avenue of paired stone guardians." },
    { name: "overview", x: 32.5, y: 45.5, zoom: 0.32, note: "Zoomed-out overview: pylons, avenue, plaza, stair and colossus on one axis." }
  ],
  "fm25-06": [
    { name: "representative", x: 28.5, y: 15.5, zoom: 1, note: "The Burial Chamber seen from its gate: the red-and-blue carpet up the dais steps, the golden sarcophagus, four canopic jars, gold columns, the warmest light in a cold tomb." },
    { name: "wide-representative", x: 28.5, y: 12.5, zoom: 0.55, note: "The whole Burial Chamber on its lapis floor with the false door behind (zoom below the player's range)." },
    { name: "hall-of-judgement", x: 28.5, y: 41.5, zoom: 1, note: "The Hall of Judgement: two files of black columns, the scale on its dais, blue flame." },
    { name: "boat-chamber", x: 28.5, y: 29.5, zoom: 1, note: "The Chamber of the Burial Boat: a gold ship inlaid in the floor, the vault doors either side." },
    { name: "descent", x: 28.5, y: 57.5, zoom: 1, note: "The descending corridor: pits either side of a two-wide path, guardians in niches." },
    { name: "west-vault", x: 5.5, y: 29.5, zoom: 1, note: "The west vault: the royal hoard." },
    { name: "overview", x: 28.5, y: 42.5, zoom: 0.3, note: "Zoomed-out overview: the single axis from the stair to the burial chamber." }
  ],
  "fm25-07": [
    { name: "representative", x: 30.5, y: 31.5, zoom: 1, note: "The rotunda: the celestial globe in the shaft of daylight, the mosaic compass, moss growing in the pool of light, the ring of shelves." },
    { name: "wide-representative", x: 30.5, y: 29.5, zoom: 0.5, note: "The whole cross-shaped library round the rotunda (zoom below the player's range)." },
    { name: "scriptorium", x: 30.5, y: 10.5, zoom: 1, note: "The scriptorium: desks, scrolls and the windows of the north wall." },
    { name: "stacks", x: 50.5, y: 27.5, zoom: 1, note: "The stacks: long files of shelves." },
    { name: "archive", x: 12.5, y: 27.5, zoom: 1, note: "The archive whose roof has fallen: shelves down, grass and a flooded corner." },
    { name: "vestibule", x: 30.5, y: 44.5, zoom: 1, note: "The vestibule between its two files of columns." },
    { name: "overview", x: 30.5, y: 29.5, zoom: 0.4, note: "Zoomed-out overview of the cross-shaped plan." }
  ],
  "fm25-08": [
    { name: "representative", x: 32.5, y: 19.5, zoom: 1, note: "On the summit, two cells from the hub: the Great Armillary as a dark plinth with gold and blue hoops, the crossing blue-white ecliptic, the gold meridian and equinox, the astrolabe on its dark hub between two star-globes." },
    { name: "wide-representative", x: 32.5, y: 18.5, zoom: 0.5, note: "The whole summit disc and the stair into it, under the stars (zoom below the player's range)." },
    { name: "sun-gate", x: 32.5, y: 61.5, zoom: 1, note: "The Sun Gate: two pillars and a lane of gold between them." },
    { name: "moon-well", x: 24.5, y: 46.5, zoom: 1, note: "The Moon Well terrace and its ring of stones." },
    { name: "chart-wall", x: 32.5, y: 40.5, zoom: 1, note: "The Star-chart wall and the last flight of stairs." },
    { name: "lodge", x: 52.5, y: 48.5, zoom: 1, note: "The observers' lodge." },
    { name: "overview", x: 32.5, y: 36.5, zoom: 0.35, note: "Zoomed-out overview: the zig-zag path up the mountain to the summit." }
  ],
  "fm25-09": [
    { name: "representative", x: 62.5, y: 22.5, zoom: 1, note: "At the foot of the fallen span: the waterfall pouring from the broken channel, the pool, the broken arches either side." },
    { name: "wide-representative", x: 62.5, y: 21.5, zoom: 0.5, note: "The whole break in the aqueduct with its waterfall and the two tiers of arches either side (zoom below the player's range)." },
    { name: "west-gate", x: 8.5, y: 25.5, zoom: 1, note: "The start: the ruined west gate and the old road under the first arches." },
    { name: "orchard", x: 34.5, y: 27.5, zoom: 1, note: "The old road under the arcade, the river and the orchard beyond." },
    { name: "walk", x: 90.5, y: 7.5, zoom: 1, note: "On the narrow walk along the top of the arcade, the water channel beside it." },
    { name: "spring-house", x: 111.5, y: 27.5, zoom: 1, note: "The spring-house at the east end and its basin." },
    { name: "overview", x: 60.5, y: 22.5, zoom: 0.3, note: "Zoomed-out overview: the long two-tier arcade across the valley and the break in the middle." }
  ],
  "fm25-10": [
    { name: "representative", x: 38.5, y: 31.5, zoom: 1, note: "The plaza at the foot of the spiral ziggurat in its shaft of daylight: the golden ramp winding round the stepped dark tiers, the lantern at the top." },
    { name: "wide-representative", x: 38.5, y: 28.5, zoom: 0.5, note: "The whole ziggurat and its plaza, with the drowned east hall and the west quarter (zoom below the player's range)." },
    { name: "ledge", x: 33.5, y: 55.5, zoom: 1, note: "The ledge where the rubble slope ends, the lake ahead." },
    { name: "west-quarter", x: 14.5, y: 40.5, zoom: 1, note: "The streets of the west quarter, houses with their roofs gone." },
    { name: "east-hall", x: 54.5, y: 29.5, zoom: 1, note: "The drowned east hall: columns, an altar on its dais, water on the floor." },
    { name: "cove", x: 61.5, y: 47.5, zoom: 1, note: "The crystal and fungus cove." },
    { name: "overview", x: 36.5, y: 34.5, zoom: 0.4, note: "Zoomed-out overview of the cavern: islands, causeways, the ziggurat." }
  ]
};
