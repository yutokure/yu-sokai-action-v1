// FM-23 evidence camera frames: the hero is walked (keyboard, through the normal movement and collision code)
// to the review anchor named in each shot, and the game's own camera follows. `zoom` is only set for the
// frames labelled "wide": the player's scene zoom is 1..2, so zoom < 1 frames are evidence views, not play views.
//
// Every map lists, in route order so that the walks stay short: approach-1 and approach-2 on the way to the
// Primary Landmark, `representative` (default camera, Primary Landmark, scale, route and theme), `wide-representative`
// (the whole landmark) and a few frames of the other places of the map.
export const SHOTS = {
  "fm23-01": [
    { name: "approach-1", anchor: "lower-fall-pool", note: "The stream has led north to the plunge pool: the lower fall, thirty cells of white water split by a dark rock rib, is the whole top of the frame." },
    { name: "approach-2", anchor: "east-shoulder", note: "Half way up the east cliff path on its mossy ledge: the cliff, the path's switchbacks and the pool far below." },
    { name: "representative", anchor: "primaryLandmarkAccess", note: "On the terrace between the falls, default camera: the upper fall's foot above, braided wading pools around the hero, the lower fall's lip below." },
    { name: "wide-representative", anchor: "primaryLandmarkAccess", zoom: 0.45, note: "Wide view (zoom below the player's 1-2 range): both falls, the terrace between them and the cliff paths that climb to it." },
    { name: "lip", anchor: "lip", note: "The lip: the rock platform where the river leaves, at the very edge of both drops." }
  ],
  "fm23-02": [
    { name: "approach-1", anchor: "river-bend", note: "Upstream through the gorge: wading river, pools, boulders and strata rising on both sides." },
    { name: "approach-2", anchor: "narrows", note: "The Narrows: a two-cell passage on a wet ledge between the dark channel and the wall." },
    { name: "cascade", anchor: "cascade", note: "Under the thin cascade that drops off the north wall into a shallow cup." },
    { name: "representative", anchor: "primaryLandmarkAccess", note: "The amphitheatre's beach, default camera: the round banded bowl, the deep green pool and the rock island." },
    { name: "wide-representative", anchor: "primaryLandmarkAccess", zoom: 0.5, note: "Wide view (zoom below the player's 1-2 range): the whole amphitheatre, the pool and island, the weeping wall and the hanging garden." },
    { name: "hanging-garden", anchor: "hanging-garden", note: "The hanging garden above the weeping wall: moss, ferns and a spring pool." }
  ],
  "fm23-03": [
    { name: "approach-1", anchor: "clearing-west", note: "The west entrance of the hollow giant's clearing: the root plate of the fallen trunk, the trunk running east." },
    { name: "representative", anchor: "primaryLandmarkAccess", note: "In front of the broken end, default camera: the growth rings of the trunk face and its hollow heart, the clearing around." },
    { name: "wide-representative", anchor: "primaryLandmarkAccess", zoom: 0.5, note: "Wide view (zoom below the player's 1-2 range): the whole fallen trunk across its clearing." },
    { name: "hollow-heart", anchor: "hollow-heart", note: "Inside the hollow: bark walls on both sides, light falling through gaps in the bark." },
    { name: "golden-chamber", anchor: "golden-chamber", note: "The golden chamber in the root plate at the end of the hollow." },
    { name: "fairy-glade", anchor: "fairy-glade", note: "The north glade: a pond, a ring of baobabs and fairy rings." }
  ],
  "fm23-04": [
    { name: "approach-1", anchor: "knife-edge", note: "The knife edge: three cells of snow with cloud falling away on both sides." },
    { name: "approach-2", anchor: "shoulder", note: "The shoulder: a snow bench, the frozen tarn and the summit pyramid ahead." },
    { name: "east-face", anchor: "east-face", note: "On the spiral, the east face lit rose by the sunrise." },
    { name: "representative", anchor: "primaryLandmarkAccess", note: "The summit platform, default camera: the pinnacle with its white cap, two spires of ice, cloud sea on every side." },
    { name: "wide-representative", anchor: "primaryLandmarkAccess", zoom: 0.5, note: "Wide view (zoom below the player's 1-2 range): the whole summit pyramid, its spiral path and ridges in the cloud sea." },
    { name: "sunrise-rock", anchor: "sunrise-rock", note: "The west rock at the end of its ridge, looking at the sunrise." }
  ],
  "fm23-05": [
    { name: "approach-1", anchor: "ash-slope", note: "The ash slope, climbing west with dunes, burnt stumps and a red flow's glow ahead." },
    { name: "approach-2", anchor: "east-rim", note: "The east rim: the lake of lava appears all at once." },
    { name: "bridge", anchor: "lava-bridge", note: "The crust bridge where the lake spills over the north rim as a river of lava." },
    { name: "glass-field", anchor: "glass-field", note: "The black glass field in the south-west, lit violet by the glow." },
    { name: "representative", anchor: "primaryLandmarkAccess", note: "On the platform round the cone, default camera: the white-hot heart of the cone, the causeway behind, the lake's bands around." },
    { name: "wide-representative", anchor: "primaryLandmarkAccess", zoom: 0.5, note: "Wide view (zoom below the player's 1-2 range): the lava lake banded from crust to white heart, the cone, the rim road and the causeway." }
  ],
  "fm23-06": [
    { name: "approach-1", anchor: "pond", note: "Twenty-odd cells of open grass from the start: the pond is the first thing that is not grass." },
    { name: "approach-2", anchor: "wind-rock", note: "A lone boulder in the grass, the edge of the screen turning gold." },
    { name: "crown-west", anchor: "crown-edge", note: "Beside the crown's west edge: a wall of leaves taller than the screen." },
    { name: "representative", anchor: "primaryLandmarkAccess", note: "At the foot of the tree, default camera: the trunk and buttress roots, the lower crown above, the long shadow lying west." },
    { name: "wide-representative", anchor: "primaryLandmarkAccess", zoom: 0.4, note: "Wide view (zoom below the player's 1-2 range): the whole tree, crown, trunk and shadow, on the open plain." },
    { name: "east-knoll", anchor: "east-knoll", note: "The east knoll behind the tree, looking back at it against the sun." }
  ],
  "fm23-07": [
    { name: "approach-1", anchor: "stream-mouth", note: "The stream mouth in the north-east: a thread of water from the peaks, reeds and a small fall." },
    { name: "approach-2", anchor: "sandbar", note: "The start of the sandbar on the south beach." },
    { name: "sandbar-bend", anchor: "sandbar-bend", note: "In the middle of the lake: a wading path of shallow water over pale sand with deep blue on both sides." },
    { name: "representative", anchor: "primaryLandmarkAccess", note: "On Mirror Isle, default camera: the rock needle, two pines, the beach and the sandbar behind." },
    { name: "wide-representative", anchor: "sandbar-bend", zoom: 0.5, note: "Wide view (zoom below the player's 1-2 range): the isle, the sandbar and the lake round it." },
    { name: "reed-beds", anchor: "reed-beds", note: "The west shore: reed beds, bog and willows." }
  ],
  "fm23-08": [
    { name: "approach-1", anchor: "lily-pond", note: "The pond of giant lily pads reached by a wading ford from the south bank." },
    { name: "approach-2", anchor: "mangrove-front", note: "The shallows in front of the great mangrove." },
    { name: "representative", anchor: "primaryLandmarkAccess", note: "Among the roots of the great mangrove, default camera: arched roots with water running between them, fog over everything." },
    { name: "wide-representative", anchor: "primaryLandmarkAccess", zoom: 0.5, note: "Wide view (zoom below the player's 1-2 range): the tree, its crown and its fan of roots." },
    { name: "wisp-hollow", anchor: "wisp-hollow", note: "The hollow where marsh lights gather over mud and shallows." }
  ],
  "fm23-09": [
    { name: "approach-1", anchor: "dry-fall", note: "The dry waterfall on the riverbed: a red ledge in a bed of rose sand." },
    { name: "approach-2", anchor: "basin-plaza", note: "The basin: the three buttes stand round it in bands of red, orange and cream." },
    { name: "representative", anchor: "primaryLandmarkAccess", note: "At the mouth of the slot canyon, default camera: the two-cell crack going north into the Grandmother butte." },
    { name: "wide-representative", anchor: "basin-plaza", zoom: 0.36, note: "Wide view (zoom below the player's 1-2 range): the three buttes, the basin between them and the slot." },
    { name: "slot-bend", anchor: "slot-bend", note: "Inside the slot: two cells wide, dark walls, a bend." },
    { name: "hidden-pocket", anchor: "hidden-pocket", note: "The hidden pocket behind the butte: grass, a spring pool and cottonwoods, the only green." }
  ],
  "fm23-10": [
    { name: "approach-1", anchor: "seabird-ledge", note: "The seabirds' ledge on the cliff edge in the west." },
    { name: "approach-2", anchor: "switchback-top", note: "Where the cliff stands back round the bay: the head of the switchback." },
    { name: "cove-beach", anchor: "cove-beach", note: "The beach in the bay: surf, wet sand, tide pools, shells and driftwood." },
    { name: "cliff-edge", anchor: "cliff-edge", note: "The platform on the main cliff, across the channel from the arch." },
    { name: "representative", anchor: "primaryLandmarkAccess", note: "On the headland's west lookout, default camera: the sea arch and its stacks in a ring of foam, right beside the hero." },
    { name: "wide-representative", anchor: "primaryLandmarkAccess", zoom: 0.5, note: "Wide view (zoom below the player's 1-2 range): the arch, the stacks, the headland and the bay." },
    { name: "tip", anchor: "headland-tip", note: "The tip of the headland, with the arch across the water." }
  ]
};
