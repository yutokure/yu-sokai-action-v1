// FM-21 evidence camera frames: the player stands where the camera should be (the hero is walked there by
// keyboard; the capture refuses a cell that is blocked or unreachable from the authored spawn).
// Each map lists `representative` (Primary Landmark, scale, route, theme at the default camera),
// `wide-representative` and `overview` (zoom < 1, outside the player's 1..2 range, labelled as such) and a
// few frames of the other places. Navigation frames (spawn -> landmark walk) are taken separately by capture.mjs.
export const SHOTS = {
  "fm21-01": [
    { name: "representative", x: 43.5, y: 19.5, note: "On the forecourt, default camera: the stepped neon tower's lowest tiers and its four screens above the lit gate, magenta light on the paving." },
    { name: "wide-representative", x: 43.5, y: 20.5, zoom: 0.45, note: "Wide view (zoom below the player's 1-2 range): all five tiers of the tower, the screen shaft and the avenue running south." },
    { name: "scramble", x: 43.5, y: 34.5, zoom: 1, note: "The scramble crossing: zebra bands, the hologram obelisk on its pedestal, the avenue running away both ways." },
    { name: "ramen-alley", x: 15.5, y: 42.5, zoom: 1, note: "The three-cell ramen alley folded into the west block." },
    { name: "overview", x: 43.5, y: 32.5, zoom: 0.3, note: "Wide overview (zoom below the player's range): the whole avenue, its blocks and the tower." }
  ],
  "fm21-02": [
    { name: "representative", x: 36.5, y: 39.5, note: "At the cylinder's south gate, default camera: the glass cylinder with its column of light, the ring emblem around it, scanner posts behind." },
    { name: "wide-representative", x: 36.5, y: 38.5, zoom: 0.45, note: "Wide view (zoom below the player's 1-2 range): the whole emblem, the cylinder and the railing of the mezzanine." },
    { name: "mezzanine", x: 36.5, y: 14.5, zoom: 1, note: "The mezzanine: the elevator bank and the red company disc over the directors' lift." },
    { name: "meeting-room", x: 17.5, y: 34.5, zoom: 1, note: "A glass meeting room in the west wing." },
    { name: "overview", x: 36.5, y: 32.5, zoom: 0.3, note: "Wide overview (zoom below the player's range)." }
  ],
  "fm21-03": [
    { name: "representative", x: 25.5, y: 29.5, note: "In the front court, default camera: the foot of the Stack — container wall, awning of the noodle bar, the pink neon column rising out of the frame." },
    { name: "wide-representative", x: 25.5, y: 28.5, zoom: 0.45, note: "Wide view (zoom below the player's 1-2 range): the whole Stack, its stepped silhouette and the pink sign." },
    { name: "laundry-yard", x: 11.5, y: 50.5, zoom: 1, note: "The laundry yard with its stall." },
    { name: "back-alley", x: 26.5, y: 7.5, zoom: 1, note: "The back alley behind the Stack." },
    { name: "overview", x: 26.5, y: 34.5, zoom: 0.3, note: "Wide overview (zoom below the player's range)." }
  ],
  "fm21-04": [
    { name: "representative", x: 33.5, y: 36.5, note: "At the south rim of the eye, default camera: the iris rings of circuit, grid and data stream, the pupil with its obelisk, the sclera around it." },
    { name: "wide-representative", x: 33.5, y: 36.5, zoom: 0.5, note: "Wide view (zoom below the player's 1-2 range): the whole eye — almond sclera with red veins, iris, pupil — inside the ring road." },
    { name: "iris-walk", x: 33.5, y: 32.5, zoom: 1, note: "Natural zoom, walking in over the south sclera: the iris rings of circuit and grid close ahead, the pupil's edge beyond." },
    { name: "pupil", x: 33.5, y: 28.5, zoom: 1, note: "Natural zoom, standing at the pupil: the dark pupil, the hologram obelisk and the inner iris rings fill the frame around the hero." },
    { name: "iris-north", x: 33.5, y: 22.5, zoom: 1, note: "Natural zoom, on the far side of the pupil looking out over the north iris and sclera toward the clinic gate." },
    { name: "ring-road", x: 33.5, y: 43.5, zoom: 1, note: "The ring road with stalls on its outer side." },
    { name: "clinic", x: 33.5, y: 9.5, zoom: 1, note: "The north gate and the cyber-clinic's green cross." },
    { name: "overview", x: 33.5, y: 27.5, zoom: 0.3, note: "Wide overview (zoom below the player's range)." }
  ],
  "fm21-05": [
    { name: "representative", x: 23.5, y: 13.5, note: "On the dance floor facing the stage, default camera: the DJ deck under its wall of screens, speaker stacks either side, laser fans across the floor." },
    { name: "wide-representative", x: 23.5, y: 17.5, zoom: 0.6, note: "Wide view (zoom below the player's 1-2 range): the whole hall — ringed dance floor, bar, booths, stage." },
    { name: "bar", x: 11.5, y: 16.5, zoom: 1, note: "The bar along the west wall." },
    { name: "booths", x: 35.5, y: 17.5, zoom: 1, note: "The booths along the east wall." },
    { name: "overview", x: 23.5, y: 26.5, zoom: 0.4, note: "Wide overview (zoom below the player's range): the club and its stairwell." }
  ],
  "fm21-06": [
    { name: "representative", x: 31.5, y: 15.5, note: "At the head of the helipad stairs, default camera: the yellow ring and white H, the hover-craft at the pad's edge, the billboard's frame glowing above." },
    { name: "wide-representative", x: 34.5, y: 16.5, zoom: 0.5, note: "Wide view (zoom below the player's 1-2 range): the helipad deck, the billboard frame, the antenna mast to the west." },
    { name: "garden", x: 36.5, y: 36.5, zoom: 1, note: "The garden terrace facing the south edge." },
    { name: "bridge", x: 10.5, y: 26.5, zoom: 1, note: "The sky bridge to the west island." },
    { name: "overview", x: 33.5, y: 25.5, zoom: 0.3, note: "Wide overview (zoom below the player's range): three islands joined by bridges." }
  ],
  "fm21-07": [
    { name: "representative", x: 45.5, y: 16.5, note: "On the forecourt, default camera: the station's white arch under the ring clock, the code-rain marquee above and the fountain pillar behind the hero." },
    { name: "wide-representative", x: 45.5, y: 18.5, zoom: 0.45, note: "Wide view (zoom below the player's 1-2 range): the whole station facade, its clock, marquee and ad strips." },
    { name: "screen-canyon", x: 45.5, y: 44.5, zoom: 0.8, note: "Wide-ish view of the bus loop island between the canyons of display walls." },
    { name: "underpass", x: 45.5, y: 24.5, zoom: 1, note: "The dark underpass beneath the viaduct and its train." },
    { name: "overview", x: 45.5, y: 32.5, zoom: 0.3, note: "Wide overview (zoom below the player's range)." }
  ],
  "fm21-08": [
    { name: "representative", x: 39.5, y: 22.5, note: "At the vault's south gate, default camera: the Mainframe's light shaft and the partition-glass ring, memory stacks standing round it." },
    { name: "wide-representative", x: 39.5, y: 26.5, zoom: 0.45, note: "Wide view (zoom below the player's 1-2 range): the whole circular vault at the end of the packet-stream aisle." },
    { name: "server-hall", x: 21.5, y: 33.5, zoom: 1, note: "A cold aisle between back-to-back rack columns." },
    { name: "cooling-plant", x: 59.5, y: 41.5, zoom: 1, note: "The amber cooling plant with its fans." },
    { name: "overview", x: 39.5, y: 34.5, zoom: 0.3, note: "Wide overview (zoom below the player's range)." }
  ],
  "fm21-09": [
    { name: "representative", x: 42.5, y: 13.5, note: "At the entrance of the awakening hall, default camera: the long row of cradles in blue-white light." },
    { name: "wide-representative", x: 42.5, y: 14.5, zoom: 0.45, note: "Wide view (zoom below the player's 1-2 range): the awakening hall from end to end." },
    { name: "forge", x: 68.5, y: 43.5, zoom: 1, note: "The chassis forge: presses and furnaces beside the belt." },
    { name: "eye-station", x: 40.5, y: 31.5, zoom: 1, note: "The eye station: banks of lens scanners." },
    { name: "overview", x: 42.5, y: 30.5, zoom: 0.3, note: "Wide overview (zoom below the player's range): the S-shaped line." }
  ],
  "fm21-10": [
    { name: "representative", x: 36.5, y: 13.5, note: "On the plaza, default camera: the giant neon torii's pillars, double beam and violet portal, doubled in the puddles at its feet." },
    { name: "wide-representative", x: 36.5, y: 13.5, zoom: 0.5, note: "Wide view (zoom below the player's 1-2 range): the whole torii over the shrine plaza." },
    { name: "bridge", x: 22.5, y: 27.5, zoom: 1, note: "The arched bridge over the canal." },
    { name: "ramen-cart", x: 8.5, y: 38.5, zoom: 1, note: "The ramen cart at the end of the west lane." },
    { name: "overview", x: 36.5, y: 25.5, zoom: 0.3, note: "Wide overview (zoom below the player's range)." }
  ]
};
