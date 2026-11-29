// FM-28 evidence camera frames: the hero is walked (keyboard, through the normal movement and collision code)
// to the review anchor named in each shot, and the game's own camera follows. `zoom` is only set for the
// frames labelled "wide": the player's scene zoom is 1..2, so zoom < 1 frames are evidence views, not play views.
//
// Every map lists, in route order so that the walks stay short: approach-1 and approach-2 on the way to the
// Primary Landmark, `representative` (default camera, the Primary Landmark, scale, route and theme),
// `wide-representative` (the whole landmark) and a few frames of other places of the map.
export const SHOTS = {
  "fm28-01": [
    { name: "approach-1", anchor: "south-concourse", note: "The south concourse: a different shuttered shop every six cells down both walls, a peach tube every third one out, the carpet runner leading north." },
    { name: "representative", anchor: "fountain-side", note: "The atrium from the east of the basin, default camera: the whole fountain still running under the blue-white skylight, the columns and the benches facing it." },
    { name: "wide-representative", anchor: "primaryLandmarkAccess", zoom: 0.5, note: "Wide view (zoom below the player's 1-2 range): the whole atrium, the four concourses and the four lit shops round it." },
    { name: "bookshop", anchor: "bookshop-door", note: "The bookshop door: the only amber light on the north-west quarter." },
    { name: "furniture", anchor: "furniture-floor", note: "The furniture department: staged rooms nobody lives in, one after another." },
    { name: "cinema", anchor: "cinema-lobby", note: "The cinema lobby under its magenta glow." }
  ],
  "fm28-02": [
    { name: "approach-1", anchor: "hall-edge", note: "Forty cells of the same bay: a column, a poster, a yellow guide line and a tube every eight cells, with one tube dead." },
    { name: "representative", anchor: "primaryLandmarkAccess", note: "The hall, default camera: the shuttered kiosk under the one tube that flickers, four columns and four benches round it." },
    { name: "wide-representative", anchor: "primaryLandmarkAccess", zoom: 0.5, note: "Wide view (zoom below the player's 1-2 range): the round hall and the four passages that leave it, the ring corridor to the east and south." },
    { name: "poster-wall", anchor: "poster-wall", note: "The poster wall: five blue posters and one red one." },
    { name: "open-door", anchor: "open-door", note: "The hall of identical doors: one is open and its closet is lit." },
    { name: "vending-nook", anchor: "vending-nook", note: "The dead-end nook with its row of vending machines, glowing green." }
  ],
  "fm28-03": [
    { name: "approach-1", anchor: "entry", note: "The lobby from the glass front: black-and-white marble to the horizon of the desk." },
    { name: "representative", anchor: "primaryLandmarkAccess", note: "The reception desk, default camera: one lamp, the wall of small key doors, the bell and the candle on the counter." },
    { name: "wide-representative", anchor: "primaryLandmarkAccess", zoom: 0.55, note: "Wide view (zoom below the player's 1-2 range): the whole lobby, its two passages and the double doors into the ballroom." },
    { name: "ballroom", anchor: "ballroom-centre", note: "The ballroom laid for hundreds, three chandeliers of six on." },
    { name: "west-corridor", anchor: "west-corridor", note: "The west wing: the same door every four cells, the same wall light between them, one light dead." },
    { name: "open-room-east", anchor: "open-room-east", note: "The room with the television on." }
  ],
  "fm28-04": [
    { name: "representative", anchor: "primaryLandmarkAccess", note: "The waiting hall, default camera: four rows of identical chairs, the dead reception counter, the closed corridor ahead." },
    { name: "wide-representative", anchor: "primaryLandmarkAccess", zoom: 0.5, note: "Wide view (zoom below the player's 1-2 range): the whole hall, both ward corridors and the mouth of the closed corridor." },
    { name: "closed-corridor", anchor: "closed-corridor", note: "The barricades across the corridor, with their amber beacon." },
    { name: "lit-ward", anchor: "lit-ward", note: "The only ward with its light on." },
    { name: "operating-suite", anchor: "operating-suite", note: "The operating suite under its sterilising lamp." },
    { name: "west-service", anchor: "west-service", note: "The west service passage: a wheelchair every eight cells." }
  ],
  "fm28-05": [
    { name: "approach-1", anchor: "entry", note: "The staff door: wooden shoe lockers in rows." },
    { name: "approach-2", anchor: "west-corridor", note: "The west corridor with blue moonlight laid on the floor where the windows are." },
    { name: "representative", anchor: "primaryLandmarkAccess", note: "The gymnasium, default camera: the maple floor with shafts of blue moonlight, the white boundary lines, the centre circle, the red key, the hoop and the benches." },
    { name: "wide-representative", anchor: "primaryLandmarkAccess", zoom: 0.5, note: "Wide view (zoom below the player's 1-2 range): the whole gym, its stage and the courtyard door." },
    { name: "courtyard", anchor: "courtyard-clock", note: "The courtyard under the moon: lawn, a clock on a pole, benches." },
    { name: "principal-office", anchor: "principal-office", note: "The principal's office: the only warm lamp in the school." }
  ],
  "fm28-06": [
    { name: "approach-1", anchor: "east-mouth", note: "The stair hall: the platform opens ahead, the same pillar every eight cells." },
    { name: "representative", anchor: "primaryLandmarkAccess", note: "The doorway of the waiting train, default camera: the only warm light in the station, orange seats, every door open." },
    { name: "wide-representative", anchor: "primaryLandmarkAccess", zoom: 0.5, note: "Wide view (zoom below the player's 1-2 range): the platform, the train on the north track and the dark south track." },
    { name: "gangway", anchor: "gangway", note: "Inside the train, at the gangway between the first and second car." },
    { name: "car-three", anchor: "car-three", note: "The third car." },
    { name: "track-edge", anchor: "track-edge", note: "The platform edge over the dark south track, the pale tunnel mouth far on the right." }
  ],
  "fm28-07": [
    { name: "approach-1", anchor: "locker-aisle", note: "The changing room: rank after rank of the same blue locker." },
    { name: "approach-2", anchor: "footbath", note: "The footbath, and the wall of the changing room falling away." },
    { name: "representative", anchor: "primaryLandmarkAccess", note: "The pool hall, default camera: still teal water under its own glow, six lanes, the gallery above." },
    { name: "wide-representative", anchor: "primaryLandmarkAccess", zoom: 0.5, note: "Wide view (zoom below the player's 1-2 range): the whole pool, the diving tower, the gallery and the slide." },
    { name: "shallow-end", anchor: "shallow-end", note: "Wading into the shallow end." },
    { name: "pump-room", anchor: "pump-room", note: "The pump room, humming, the only warm light." }
  ],
  "fm28-08": [
    { name: "approach-1", anchor: "core-mouth", note: "The stair core's mouth and the first pools of cold light." },
    { name: "approach-2", anchor: "main-aisle", note: "The main aisle: columns on a grid, a pool of light every fourteen cells." },
    { name: "representative", anchor: "primaryLandmarkAccess", note: "In front of the one white car: its outline, two white headlamps and the beams on the floor ahead, in an empty block of bays." },
    { name: "wide-representative", anchor: "primaryLandmarkAccess", zoom: 0.5, note: "Wide view (zoom below the player's 1-2 range): the lit car and the dark hall around it." },
    { name: "pay-station", anchor: "pay-station", note: "The pay station and its stuttering tube." },
    { name: "fan-room", anchor: "fan-room", note: "The fan room in the middle of the level." }
  ],
  "fm28-09": [
    { name: "approach-1", anchor: "lobby-mouth", note: "The lift lobby opens onto the floor." },
    { name: "approach-2", anchor: "south-aisle", note: "The first double row: the same cubicle, again and again." },
    { name: "representative", anchor: "conference-table", note: "Inside the glass conference room, default camera: the long table, the chairs pushed in and the screen that is on." },
    { name: "wide-representative", anchor: "primaryLandmarkAccess", zoom: 0.5, note: "Wide view (zoom below the player's 1-2 range): the conference room in its sea of cubicles." },
    { name: "window-walk", anchor: "window-walk", note: "The north wall: a city at night in dark glass with a few lit windows." },
    { name: "break-room", anchor: "break-room", note: "The break room." }
  ],
  "fm28-10": [
    { name: "approach-1", anchor: "road-in", note: "The one road in through the hedge." },
    { name: "representative", anchor: "primaryLandmarkAccess", note: "The circle, default camera: the park under its lamp, houses with every window lit on the far side, rain falling and rings spreading on the puddles." },
    { name: "wide-representative", anchor: "primaryLandmarkAccess", zoom: 0.5, note: "Wide view (zoom below the player's 1-2 range): the eight identical houses round the park and the three streets that leave it." },
    { name: "dark-house", anchor: "dark-house", note: "The one house with its windows dark." },
    { name: "convenience-store", anchor: "convenience-store", note: "The convenience store, still lit." },
    { name: "dead-end-lane", anchor: "dead-end-lane", note: "The vending machines glowing in the wet at the end of the west lane." }
  ]
};
