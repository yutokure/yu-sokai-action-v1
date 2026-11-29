// FM-27 evidence camera frames: the player stands where the camera should be (the hero is walked there by
// keyboard; the capture refuses a cell that is blocked or unreachable from the authored spawn).
// Each map lists `representative` (Primary Landmark, scale, route, theme at the default camera),
// `wide-representative` and `overview` (zoom < 1, outside the player's 1..2 range, labelled as such) and a
// few frames of the other places. Navigation frames (spawn -> landmark walk) are taken separately by capture.mjs.
export const SHOTS = {
  "fm27-01": [
    { name: "representative", x: 53.5, y: 59.5, note: "Facing north along the axis, default camera: the first doorways of the nested white walls, narrowing as they recede, with warm light from the centre." },
    { name: "wide-representative", x: 51.5, y: 36.5, zoom: 0.4, note: "Wide view (zoom below the player's 1-2 range): seven nested walls, their doorways narrowing towards the small red door, the corridor ring round them." },
    { name: "centre-door", x: 53.5, y: 40.5, zoom: 1, note: "In the smallest room: the free-standing red door in its gold frame, the two portal frames and the warm floor." },
    { name: "niche-tree", x: 22.5, y: 8.5, zoom: 1, note: "The north run of the corridor with the open door onto a room that is a patch of grass and a tree." },
    { name: "overview", x: 51.5, y: 36.5, zoom: 0.3, note: "Wide overview (zoom below the player's range): corridor ring, nested block, eight open niches." }
  ],
  "fm27-02": [
    { name: "representative", x: 66.5, y: 20.5, note: "On the plaza before the Last House, default camera: stair, lamps, flowers, the lit door and the coral roof above." },
    { name: "wide-representative", x: 66.5, y: 17.5, zoom: 0.5, note: "Wide view (zoom below the player's 1-2 range): the Last House with its three chimneys and its island." },
    { name: "playground", x: 30.5, y: 21.5, zoom: 1, note: "The playground island: the carousel, the toy block and the bridge back." },
    { name: "first-street", x: 9.5, y: 49.5, zoom: 1, note: "The first street: pink house, mailbox, bench and the road's dashed line running onto the bridge." },
    { name: "overview", x: 39.5, y: 34.5, zoom: 0.3, note: "Wide overview (zoom below the player's range): five islands joined by plank bridges." }
  ],
  "fm27-03": [
    { name: "representative", x: 29.5, y: 30.5, note: "In the flooded courtyard, default camera: the brick bell tower with its clock at nine o'clock, the dry pool beside it." },
    { name: "clock-face", x: 29.5, y: 30.5, zoom: 1, note: "West-side arrival at normal zoom: the complete dial, a shared hub, long hand up and short red hand left (9:00)." },
    { name: "wide-representative", x: 34.5, y: 35.5, zoom: 0.4, note: "Wide view (zoom below the player's 1-2 range): U-shaped school, courtyard, tower and the empty blue pool." },
    { name: "corridor", x: 36.5, y: 18.5, zoom: 1, note: "The north corridor: lockers, kelp, lily pads and drifting pages." },
    { name: "classroom", x: 28.5, y: 11.5, zoom: 1, note: "A classroom: desks and chairs, a blackboard, water between the desks." },
    { name: "overview", x: 39.5, y: 27.5, zoom: 0.3, note: "Wide overview (zoom below the player's range)." }
  ],
  "fm27-04": [
    { name: "representative", x: 28.5, y: 30.5, note: "On the last landing, default camera: the carpet running up, crane trail, the moon's face above and its lit doorway." },
    { name: "wide-representative", x: 28.5, y: 24.5, zoom: 0.4, note: "Wide view (zoom below the player's 1-2 range): the full moon with its halo and the stair narrowing towards its door." },
    { name: "living-room", x: 28.5, y: 82.5, zoom: 1, note: "The first landing: a living room left on the stair." },
    { name: "fountain", x: 28.5, y: 42.5, zoom: 1, note: "The third landing: a fountain, a table laid for two." },
    { name: "overview", x: 28.5, y: 55.5, zoom: 0.24, note: "Wide overview (zoom below the player's range): the whole stair, landings and stubs." }
  ],
  "fm27-05": [
    { name: "representative", x: 44.5, y: 24.5, note: "On the carpet, default camera: files of wardrobes and bookcases either side, the long table's gap behind, the gold light ahead." },
    { name: "wide-representative", x: 44.5, y: 22.5, zoom: 0.5, note: "Wide view (zoom below the player's 1-2 range): the great wardrobe, its light on the grass and the avenue." },
    { name: "living-room", x: 18.5, y: 47.5, zoom: 1, note: "A living room set out on a rug in the meadow." },
    { name: "table", x: 30.5, y: 31.5, zoom: 1, note: "The table laid for forty, with its chairs and a gap for the walkers." },
    { name: "overview", x: 44.5, y: 32.5, zoom: 0.35, note: "Wide overview (zoom below the player's range): four sets, the table, the avenue." }
  ],
  "fm27-06": [
    { name: "representative", x: 50.5, y: 23.5, note: "On the platform, default camera: the Cloud Express's carriages cut open as rooms (library, garden, aquarium), lamps and benches." },
    { name: "wide-representative", x: 52.5, y: 24.5, zoom: 0.45, note: "Wide view (zoom below the player's 1-2 range): the platform, the locomotive and five carriages." },
    { name: "booking-hall", x: 12.5, y: 21.5, zoom: 1, note: "The booking hall: benches, the timetable, gates." },
    { name: "north-garden", x: 40.5, y: 10.5, zoom: 1, note: "The cloud garden north of the empty track." },
    { name: "overview", x: 46.5, y: 22.5, zoom: 0.3, note: "Wide overview (zoom below the player's range)." }
  ],
  "fm27-07": [
    { name: "representative", x: 38.5, y: 49.5, note: "At the foot of the hub, default camera: the mainspring's spiral corridors winding in round the axle, light from the centre." },
    { name: "wide-representative", x: 38.5, y: 38.5, zoom: 0.35, note: "Wide view (zoom below the player's 1-2 range): casing with twelve numeral windows, hands, pendulum and gears." },
    { name: "pendulum", x: 38.5, y: 60.5, zoom: 1, note: "The pendulum's golden bob, the way in." },
    { name: "spring", x: 38.5, y: 41.5, zoom: 1, note: "Inside the spiral: the axle." },
    { name: "overview", x: 38.5, y: 38.5, zoom: 0.28, note: "Wide overview (zoom below the player's range)." }
  ],
  "fm27-08": [
    { name: "representative", x: 45.5, y: 46.5, note: "On the avenue in the dusk city, default camera: the gold tower rising to the seam and the teal tower hanging beyond." },
    { name: "wide-representative", x: 50.5, y: 38.5, zoom: 0.4, note: "Wide view (zoom below the player's 1-2 range): both towers meeting at the seam, the two cities either side." },
    { name: "seam", x: 30.5, y: 38.5, zoom: 1, note: "The boulevard: silver seam between the dusk city and the inverted night city." },
    { name: "inverted-street", x: 20.5, y: 24.5, zoom: 1, note: "A street in the inverted city: lamps hung the other way up, cyan windows." },
    { name: "overview", x: 50.5, y: 38.5, zoom: 0.3, note: "Wide overview (zoom below the player's range)." }
  ],
  "fm27-09": [
    { name: "representative", x: 36.5, y: 22.5, note: "In the plaza, default camera: the Great Door, closed red leaf and ajar leaf on the gold light, free-standing doors beside it." },
    { name: "wide-representative", x: 36.5, y: 20.5, zoom: 0.5, note: "Wide view (zoom below the player's 1-2 range): the Great Door, the beam on the floor and the ring of standing doors." },
    { name: "maze", x: 37.5, y: 43.5, zoom: 1, note: "Inside the maze: slabs of coloured doors, the checked floor in the quarter's colour." },
    { name: "alcove", x: 20.5, y: 54.5, zoom: 1, note: "Corridors of doors in the south-west quarter." },
    { name: "overview", x: 37.5, y: 39.5, zoom: 0.3, note: "Wide overview (zoom below the player's range)." }
  ],
  "fm27-10": [
    { name: "representative", x: 24.5, y: 20.5, note: "At the automatic doors facing the shopfront, default camera: stripes, glass, automatic doors, fridges and shelves inside." },
    { name: "wide-representative", x: 24.5, y: 20.5, zoom: 0.6, note: "Wide view (zoom below the player's 1-2 range): the lit store in the crater, bus stop, vending machines and the Earth." },
    { name: "inside", x: 23.5, y: 13.5, zoom: 1, note: "Inside the store: aisles, shelves, a counter." },
    { name: "crater", x: 24.5, y: 31.5, zoom: 1, note: "The wheel tracks across the crater floor." },
    { name: "overview", x: 24.5, y: 22.5, zoom: 0.45, note: "Wide overview (zoom below the player's range)." }
  ]
};
