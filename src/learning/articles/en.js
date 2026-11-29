export default [
  {
    "id": "combat-intro",
    "title": "In reach of the sword or the gun",
    "source": "## Land your first hit {#learn}\n\nFace the enemy and swing your sword. If you hit thin air, take a step closer and try again. One hit is enough to meet this objective.\n\nThe sword covers a small area just ahead of you. Switch to the gun and you can hit an enemy farther down the passage. In the next exercise, see if you can hit from a step behind the spot where you swung your sword.\n\n## Try both weapons {#try}\n\nIn [Basic Controls Practice](lesson:basic), you'll walk, dash, land a sword hit, switch weapons, and then land a shot. You'll see “Success!” when an attack takes HP off the enemy in either weapon exercise. If you forget a button, check the hint in the exercise or open [Basic Controls](article:basic-controls#move).\n\nEXP earned in practice stays in the tutorial. Choose “Restart This Exercise” from the pause menu to try the same objective again.",
    "search": [
      "attack",
      "sword",
      "gun",
      "switch weapons",
      "miss",
      "basic controls"
    ],
    "sourceRevision": "65f85c03e02ecc6a683ae7ba366cd7fe8f5a9d5e14d48da9e968a396abe829a4"
  },
  {
    "id": "combat-use",
    "title": "Find a clear shot around the wall",
    "source": "## Clear your line of fire {#learn}\n\nThe enemy is right there, but your shots leave its HP untouched. Picture a straight line from your hero to the enemy. That's your line of fire. If it runs through a wall, move sideways until the line is clear.\n\nIf you meet several enemies in a narrow passage, look for open space beyond it. When they bunch up within reach in front of you, one sword swing can hit several at once. The gun hits one target at a time along your aim.\n\n## Shoot from beside the wall {#try}\n\n[Try clearing your line of fire](lesson:combat-use). Aim at the enemy on the other side of the wall and fire once. Move around the side until you find an open line to the enemy, then turn and shoot again. See if you can take off some HP while keeping your distance.\n\nIf you have an open line and still miss, check which way your hero is facing. Face the enemy, stop moving, and fire so you can see what happens.",
    "search": [
      "line of fire",
      "line of sight",
      "wall",
      "aim",
      "positioning",
      "passage",
      "multiple enemies"
    ],
    "sourceRevision": "01ec3fb5f245fd67f3f70fba3f1a3b880c1e34d842831351bdad89a70eda4cfe"
  },
  {
    "id": "combat-analysis",
    "title": "Predict the gun's damage before you fire",
    "source": "## What changes when you move back? {#try}\n\n[Compare a shot from near and far](lesson:combat-analysis). The hero and enemy are both Lv1. Fire once at 2 tiles and once at 8 tiles in a clear passage. Before firing, estimate how much HP the enemy will lose in each case. Start each trial with the enemy at full HP.\n\nUnder these conditions, the close shot takes off 5–8 HP and the far shot takes off 1–2 HP. A second shot from the same spot can give you a different number. One shot at each distance gives you too little evidence to find the maximum damage.\n\n## Round down after multiplying {#learn}\n\nFor a gunshot against an enemy of the same level, the game subtracts half the target's defense from the attack stat, then applies distance and random multipliers. The Lv1 hero has 10 attack and the target has 5 defense, so the starting value is 7.5. The gun's distance multiplier is 0.9 at 2 tiles and 0.3 at 8 tiles. The random multiplier ranges from 0.8 to 1.2. The game drops the fractional part at the end.\n\nAt 10 tiles, the distance multiplier is 0.1. Even with the maximum random multiplier of 1.2, 7.5 × 0.1 × 1.2 is 0.9. The enemy keeps all its HP even if the shot is in range and the line of fire is clear.\n\nA different enemy can change the result through defense or level difference. If you want to study distance, keep the target and weapon fixed so you can connect each result to the distance you chose.\n\nOn the battle screen, COMBO counts consecutive hits and TOTAL DAMAGE adds up the damage they deal. A zero-damage hit by the same side raises the count but leaves the total alone. A zero-damage hit by the other side leaves the combo as it was. When the other side deals damage, its own count starts at one. When the timer runs out, the tally resets and the display fades away.",
    "search": [
      "damage",
      "distance falloff",
      "multiplier",
      "attack",
      "defense",
      "random factor",
      "round down",
      "COMBO",
      "TOTAL DAMAGE",
      "zero damage",
      "hit count",
      "combo timer"
    ],
    "sourceRevision": "b409dc91a49ddf51d4539bb853c5a388d544da6cc397eee790fd4601fe6c2c98"
  },
  {
    "id": "power-intro",
    "title": "Read a billion at a glance",
    "source": "Give a long string of zeros a change of clothes. [Switch formats at Lv71](lesson:power-intro) to see how a single number can look.\n\n## When the zeros pile up {#learn}\n1,000,000,000 J, 10億 J, and 1.00×10⁹ J are all the same combat power at Lv71. With commas you can read groups of 3 digits from the right. In the Japanese format, 1億 is a hundred million and 10億 is ten of those, or one billion.\n\nRead 1.00×10⁹ as “one times ten to the ninth.” The raised 9 is the exponent. Here it tells you to multiply 1 by 10 nine times. That little 9 takes the place of a lot of zeros.\n\n## See it during an adventure {#try}\nPause during an adventure and choose “Hero” to see the combat power calculated from your current level. At Lv1 the display reads 100 J. The game uses J as its display unit for combat power. Attack, defense, and your weapon go into a separate calculation for combat damage.\n\nChanging the display in practice keeps the level and combat power the same. Find “10億” in Japanese Large Numbers, then switch back to Scientific Notation to find the raised 9 again.",
    "search": [
      "combat power",
      "digits",
      "commas",
      "billion",
      "10億",
      "decimal",
      "exponent",
      "J"
    ],
    "sourceRevision": "cc54dc8eb72cdac295c523263abfdd4c3b5a14172c6385330b844882e10f1666"
  },
  {
    "id": "power-use",
    "title": "Where scientific notation kicks in",
    "source": "In Scientific Notation, the Lv70 combat power display reads 794,328,235 J. Change the level to 71 and a little 9 appears above the line.\n\n## Read a coefficient and a power of ten {#learn}\nThe game's Scientific Notation format starts using the form 1.00×10⁹ J at one billion. The 1.00 on the left is the coefficient. Multiply it by the 10⁹ on the right. For example, 2.5×10⁹ is 2.5 times a billion, or 2.5 billion (25億).\n\nK/M/B/T and Japanese Large Numbers also shorten long values. B is one billion (10億) and T is one trillion (1兆), so 1 B and 10億 are the same quantity. The English abbreviations change by factors of 1,000. The Japanese units 万, 億, and 兆 change by factors of 10,000, which puts the names at different powers of ten.\n\nIn Mobile Game Style, 10¹² is “1T J” and 10¹⁵, a thousand times larger, is “1aa J”. After T, the suffix goes through aa, ab and so on for each thousandfold step. J marks combat power on the game's display.\n\n## Pick a format you can read quickly {#try}\n[Compare Lv70 and Lv71](lesson:power-use) while keeping Scientific Notation selected. Try it when you want to see how many digits a value has. Use Japanese Large Numbers when units such as 億 or 兆 are easier to read. If you share the value, pick a format the other person knows.\n\nThe same Lv71 value reads e9 J in Logarithmic Notation. The initial e marks the game's logarithmic format. The base-10 logarithm is 9, so the combat power is 10⁹ J.",
    "search": [
      "combat power",
      "scientific notation",
      "coefficient",
      "exponent",
      "logarithm",
      "K/M/B/T",
      "億",
      "兆",
      "threshold",
      "Mobile Game Style",
      "smartphone number format",
      "1aa"
    ],
    "sourceRevision": "134e0aa9d0021098e868f84e31aebdc9e43d4c78c8a7653adc6f0df0c7a49d74"
  },
  {
    "id": "power-analysis",
    "title": "Can a short display tell you the original number?",
    "source": "1.231×10¹⁵ and 1.234×10¹⁵ both appear as 1.23×10¹⁵ in this game's scientific notation. Use the pair to see how rounding works.\n\n## A rounded coefficient gives you a range {#learn}\nScientific notation writes a positive number as a coefficient from 1 up to but excluding 10, multiplied by an integer power of 10. The game displays the coefficient to two decimal places. With the exponent fixed at 15 and ideal decimal rounding to nearest, coefficients from 1.225 up to but excluding 1.235 all display as 1.23. That gives you a range of possible original values. The code uses binary floating-point arithmetic, so a value exactly on a rounding boundary also calls for a check of numerical error.\n\nCompare a positive integer with powers of 10 to find its decimal digit count. A number at least 10ⁿ and below 10ⁿ⁺¹ has n+1 digits, from the 10ⁿ place down to the ones place. For example, 10⁹ has 10 digits: a 1 followed by nine zeros.\n\n## The boundary between 512 and 513 digits {#try}\n[Check the expansion limit](lesson:power-analysis) by comparing Lv5100 and Lv5101. At Lv5100, combat power is at least 10⁵¹¹ and below 10⁵¹², so its integer part has 512 digits. At Lv5101 it reaches 10⁵¹² and has 513 digits. Predict the digit count from the exponent before switching formats.\n\nStandard (Comma-Separated) switches to the game's compact display beyond 512 digits. At Lv5101 it shows “1×9[512]”. The 512 in brackets is the total number of decimal digits minus 1. The character count including commas and the space available in the Hero details panel are separate limits. A narrow panel can use the compact display even at 512 digits or fewer.\n\nAt this scale, the comma-separated display uses about 15 leading digits to show an approximate value. Even a display that fits every digit can show an approximation. The exponent is handy when you only need the scale. To see a small difference, check the values before rounding.",
    "search": [
      "combat power",
      "rounding",
      "error",
      "significant figures",
      "coefficient",
      "floating point",
      "512 digits",
      "513 digits",
      "compact display"
    ],
    "sourceRevision": "6e2c1f49d13bd07451c1954867d925e692d0391234f536b91c8910c9a5e6bff3"
  },
  {
    "id": "eq-intro",
    "title": "Two tones. Which one goes quiet?",
    "source": "## Listen to the same short sound twice {#try}\n\nIf you're going to listen, turn the volume on your device down first. Stop playback if it bothers you. You can also compare the readings on screen with the sound off.\n\nYou'll hear a lower tone and a higher one together. Compare the original sound with the version where the higher tone is turned down. Both tones are still there. If they're hard to tell apart by ear, follow the readings for each tone in turn.\n\n[Compare two tones](lesson:eq-intro)\n\n## A control that shifts the balance {#learn}\n\nFrequency is the number of times a vibration repeats in 1 second, measured in hertz (Hz). These two tones are 700 Hz and 1,000 Hz. Cut the sound around 1,000 Hz and the lower tone can stand out more, even with the same source.\n\nAn equalizer (EQ) adjusts the strength of different frequencies. You'll find one under “Sound Quality” in the Music Player. If a voice in a song sounds muffled, try a slight cut in the troublesome range and listen again before turning up the whole track.\n\n[Music Player sound quality](article:music#effects)",
    "search": [
      "equalizer",
      "frequency",
      "hertz",
      "sound quality",
      "low tone",
      "high tone",
      "listening",
      "EQ",
      "Hz"
    ],
    "sourceRevision": "6302e54946ed718c40530038d7776515c8e529550b417183c34f43b067db7d25"
  },
  {
    "id": "eq-use",
    "title": "How wide a cut do you need?",
    "source": "## Choose the EQ width {#learn}\n\nYou want to cut the sound around 1,000 Hz and keep as much of the nearby 700 Hz tone as you can. You can choose how far the cut reaches as well as how deep it goes.\n\nA peaking filter boosts or cuts frequencies around a center frequency. This exercise holds the center at 1,000 Hz and its gain at −6 decibels (dB). A higher Q narrows the affected band and leaves frequencies a little farther away closer to their original levels. Use a lower Q when you want to adjust a wider band around the center.\n\n## Follow the change at 700 Hz {#try}\n\nIf you listen, turn your device volume down before playback. You can also compare readings alone. Try a narrow and a wide band on the same short sound. Check that the 1,000 Hz component drops with both. Then look at 700 Hz and see which setting keeps more of it.\n\nHere, the narrower band leaves more of the 700 Hz component. Which sound you prefer can depend on the track and your taste. The reading at 700 Hz answers a specific question about the setting.\n\n[Compare EQ widths](lesson:eq-use)",
    "search": [
      "frequency range",
      "peaking filter",
      "center frequency",
      "gain",
      "bandwidth",
      "equalizer",
      "Q",
      "EQ"
    ],
    "sourceRevision": "c4676dc6d88df92d6e0891d47ce34df3406dc7d907526334ea1fc29c8dc9be6d"
  },
  {
    "id": "eq-analysis",
    "title": "Measure what the EQ changed in the waveform",
    "source": "## Separate the amplitude of one frequency {#learn}\n\nWith a setting of −6 dB at 1,000 Hz, that component has about 0.50 times its original amplitude. The peak of the entire waveform also includes the 700 Hz component, so the overall peak may change by a different factor.\n\nSeparate the 700 Hz and 1,000 Hz components of a 1-second synthetic sound using measurement windows of equal length. If the window fits a whole number of cycles, take its N samples x[n] and set θₙ = 2πfn/Fₛ for the frequency f at sample rate Fₛ. Sum the products of x[n] with cos θₙ to get C and with sin θₙ to get S. The amplitude A(f) is (2/N) × √(C² + S²).\n\nLet B be the amplitude with EQ and A the amplitude without. The change is 20 × log₁₀(B/A) dB. At A = 0 the ratio is undefined, and B = 0 gives no finite dB value. Measuring a steady 0.50-second segment at 48 kHz gives 24,000 samples with 350 cycles of 700 Hz and 500 cycles of 1,000 Hz. If the window fits a fractional number of cycles, nearby components can bleed into the measurement and reduce its accuracy.\n\n## Check a prediction against the readings {#try}\n\nYou can measure in silence. If you also want to listen, turn your device volume down first. Keep the center frequency at 1,000 Hz and the gain at −6 dB, then change Q alone. Predict that the 1,000 Hz amplitude ratio will stay near 0.50 and the 700 Hz ratio will be closer to 1 with the narrower band.\n\nUse the readings to check both predictions. The dB value here expresses a digital amplitude ratio for the same frequency component. Measuring sound pressure at your ear or how loud a song seems requires a different setup and method.\n\n[Measure amplitude at each frequency](lesson:eq-analysis)",
    "search": [
      "amplitude ratio",
      "frequency response",
      "window",
      "sample rate",
      "decibel",
      "base-10 logarithm",
      "spectrum",
      "dB",
      "EQ"
    ],
    "sourceRevision": "f587379ff5f7bab677d53c69f724464735d3f3b23b0f611cddfa519eb4c6e8ee"
  },
  {
    "id": "maze-intro",
    "title": "Make that same maze again",
    "source": "Can you remember where you hit a dead end? Make the maze again and see if the wall is still there.\n\n## Rebuild the maze {#try}\nUse seed 27 to make a 15-by-15 maze. Pick a bend you can remember and generate another maze with the same seed. Guess where the bend will be before you compare the 2 maps.\n[Make the same maze](lesson:maze-intro)\n\n## The starting point for the map {#learn}\nThe game uses a sequence of numbers to choose which way to carve a passage. The value that starts that sequence is the seed. In this exercise the same seed, generation method, and grid dimensions put every wall and passage in the same spot.\nTo recreate terrain on an adventure, keep a note of the generation type, size, and enabled MODs along with the seed. [Advanced Generation in Free Play](article:free-play#generation)",
    "search": [
      "seed",
      "random numbers",
      "same maze",
      "reproduce terrain",
      "generate map"
    ],
    "sourceRevision": "7b8a7ced6a28e4211012bf3845b814c64abbae340e5337b219233b8d40baa617"
  },
  {
    "id": "maze-use",
    "title": "Same area, different distance",
    "source": "Two mazes have the same start and goal. If you're in a hurry, can the number of tiles you can reach tell you which route is shorter?\n\n## Change one thing at a time {#learn}\nBoth mazes are 15 tiles by 15. Keep the method and dimensions fixed and change the seed from 27 to 28. Reachable tiles are all the tiles you can get to from the start, including the starting tile. The shortest distance is the smallest number of moves to the goal. Each move to an adjacent tile up, down, left, or right counts as 1. Even over the same area, the walls can send you the long way around.\nYou can see a station across the river and still have to walk to the bridge. In a maze, a wall can send you on the same kind of detour to an opening.\n\n## Compare reach and distance {#try}\nMake the mazes for seeds 27 and 28. Compare the set of tiles you can reach from the same starting point and the shortest distance to the same goal. Once you've picked the closer maze, find where the longer one starts to send you around.\n[Compare the two mazes](lesson:maze-use)",
    "search": [
      "compare mazes",
      "reachable area",
      "reachable tiles",
      "shortest distance",
      "seed 27",
      "seed 28",
      "detour"
    ],
    "sourceRevision": "bec2aa4d78b45bf15dc0b2c9981d7aecee2197f03f377e2376bf300fe792d747"
  },
  {
    "id": "maze-analysis",
    "title": "Count maze distances one layer at a time",
    "source": "Put 0 on the starting tile. Mark all tiles you can reach in a single move with 1. Then mark fresh tiles in layers, 2, 3, and so on. The number on the goal gives the shortest distance.\n\n## Why breadth-first search works {#learn}\nTreat passable tiles as vertices in a graph, with edges joining neighbors above, below, left, and right. Every edge costs 1 to traverse. Breadth-first search (BFS) puts newly discovered tiles at the back of a queue and examines tiles one at a time from the front.\nTiles come out of the queue in order of distance, nearest layers first. When you first discover a tile from one at distance d, mark it d＋1. If a shorter route existed, the tile just before it on that route would have been checked earlier and would already have given it a number. So the first number is the shortest distance.\nFor a graph stored as adjacency lists, the worst-case running time is O(V＋E), where V is the number of vertices and E the number of edges. Our grid also allocates distance entries for the whole board before the search. If edge costs vary, compare routes by the sum of their edge costs.\n\n## Can you get to a diagonal tile? {#try}\nOn a 2×2 grid, the start is at the top left and the goal at the bottom right. The other two tiles are walls. Guess whether you'll reach the goal by moving only up, down, left, or right. Then check your guess against the search. The exercise counts grid moves. Actual time on an adventure depends on movement speed and controls.\n[Try the diagonal case](lesson:maze-analysis)",
    "search": [
      "breadth-first search",
      "BFS",
      "graph",
      "vertex",
      "edge",
      "shortest path",
      "four neighbors",
      "diagonal",
      "shortest distance"
    ],
    "sourceRevision": "2c35b7496589060867c8456aec8a138991c2467fcc0ff3fe30521d5298497862"
  },
  {
    "id": "growth-intro",
    "title": "Two orbs after a fight",
    "source": "## The blue orbs come to you {#learn}\n\nStop for a moment after defeating an enemy. Wait a little and the blue EXP orbs will drift toward your hero. EXP stands for experience points. Gather enough and you level up, improving your attack and defense.\n\nA green HP recovery orb takes a trip in the other direction. Walk over and pick it up to restore some lost HP. Enemies keep moving while you go for it, so check what's around you first.\n\n## Watch how each orb moves {#try}\n\nIn [Basic Controls practice](lesson:basic), after you learn to attack, you'll get goals for collecting EXP and HP recovery orbs. Wait a bit for the EXP orb. Walk toward the HP recovery orb. When each one disappears, notice what happens to EXP or HP on the screen.\n\nOnce you've made some progress in the main game, open Hero on the pause screen to check level and HP. [Weapons and progression](article:combat#growth)",
    "search": [
      "progression",
      "level",
      "EXP orb",
      "HP recovery orb",
      "healing",
      "basic controls"
    ],
    "sourceRevision": "ba8e42e5ec7ea062487b14ee39b1a2764447442a77700f3cfee6024df2fba0d5"
  },
  {
    "id": "growth-use",
    "title": "Which enemy would you take on next?",
    "source": "## Work out the level difference {#learn}\n\nAn ordinary enemy at your level gives 150 EXP. An enemy 1 level higher gives 300, and one 1 level lower gives 100. The same enemy can be worth a different amount of EXP after you level up.\n\nA boss is worth twice the EXP of an ordinary enemy at the same level. If you're chasing EXP and picking a much higher-level opponent, check your remaining HP and how you'll reach the enemy. An area where you can reach HP recovery orbs may give you more room to recover than a narrow corridor.\n\n## Compare rewards one change at a time {#try}\n\nFirst compare an ordinary enemy and a boss at the same level. Then use only ordinary enemies and change the difference between the hero's level and the enemy's. [Compare EXP across enemies](lesson:growth-use)\n\nEven if you earn the same reward, you may spend different amounts of time dodging a boss's telegraphed attacks or moving to heal. Once you know the EXP values, use them to help pick your next fight.",
    "search": [
      "progression",
      "level difference",
      "EXP",
      "experience points",
      "boss",
      "healing",
      "rewards"
    ],
    "practice": {
      "cases": [
        "Ordinary enemy at your level",
        "Boss at your level",
        "Ordinary enemy 1 level higher",
        "Ordinary enemy 1 level lower"
      ],
      "fields": [
        "Hero level",
        "Enemy level",
        "EXP"
      ],
      "question": "How much EXP does a boss give compared with an ordinary enemy of the same level?",
      "choices": [
        "The same",
        "Twice as much",
        "Three times as much"
      ],
      "correct": 1,
      "hint": "Compare the two cases with the hero and enemy levels matched.",
      "explanation": "At the same level, an ordinary enemy gives 150 EXP and a boss gives 300 EXP."
    },
    "sourceRevision": "ae7061375af0d24a308fcf5ecbafa4b0eb1cde8924a794469511b284774b0f87"
  },
  {
    "id": "growth-analysis",
    "title": "EXP you haven't picked up yet still counts",
    "source": "## Predict the EXP from the second enemy {#try}\n\nYour hero is at Lv1 with 900 EXP. You defeat 2 ordinary Lv1 enemies in a row. If you defeat the second enemy before picking up the first orb, will that enemy also give you 150 EXP? [Check how defeat order affects EXP](lesson:growth-analysis)\n\nThe first enemy gives 150 EXP. Include that amount when working out the next reward and you reach 1,000 EXP, for a projected level of 2. The second enemy is 1 level below that projected level and gives 100 EXP. Collect both and the display reads Lv2 and 150 EXP.\n\n## Projected and confirmed levels serve different purposes {#learn}\n\nTo set a reward for an enemy, the game projects your level including any EXP still waiting to be collected in the current adventure. You actually level up when the EXP is credited, such as when you collect it. Any amount over 1,000 carries over into the next level.\n\nFree Play, Mugen Jigen, regular BlockDim and Challenge share hero progression in the main game. Level-ups in practice stay in practice. Check which hero you're looking at when you see the awakening appearance change at Lv1001 or [combat power](article:power-intro#learn) calculated from level.",
    "search": [
      "pending EXP",
      "experience points",
      "level up",
      "shared progression",
      "awakening",
      "EXP calculation"
    ],
    "practice": {
      "cases": [
        "First enemy",
        "Second enemy",
        "Collect EXP from both"
      ],
      "fields": [
        "Confirmed level",
        "Projected level",
        "EXP for this enemy",
        "EXP after collection"
      ],
      "question": "How much EXP does the second enemy give if you still haven't collected the first enemy's orb?",
      "choices": [
        "100 EXP",
        "150 EXP",
        "300 EXP"
      ],
      "correct": 0,
      "hint": "Use the hero's projected level after counting the EXP left by the first enemy.",
      "explanation": "Counting the pending 150 EXP projects Lv2. The second ordinary enemy is 1 level lower, so it gives 100 EXP."
    },
    "sourceRevision": "cd614c22700eaba83ac8f5620dec5178215fb6b8425e809d6ce641b45a3f6026"
  },
  {
    "id": "explore-intro",
    "title": "Take a map break before turning that corner",
    "source": "## Find yourself on the map {#learn}\n\nTwo corners look the same, and suddenly you can't tell where you came from. Find the hero marker on the minimap at the top right and look for nearby walls and passages. To see a larger area, select Open Full Map under Map in the pause menu.\n\nWant to see the terrain without enemies on your heels? Select Exploration Mode before departing in Free Play or BlockDim. With no enemies around, you can take a detour at a fork and see which parts of the map open up.\n\n## Use the map to find the stairs {#try}\n\nLate in [Basic Controls practice](lesson:basic), you'll open the full map and then step on the stairs as your next goal. You can look up the controls in the [map section of Basic Controls](article:basic-controls#map). On the next floor, compare where you opened the map and how much of it you can see with the previous floor.",
    "search": [
      "minimap",
      "full map",
      "current location",
      "stairs",
      "Exploration Mode",
      "basic controls"
    ],
    "sourceRevision": "1110f7c796738d66912ef47535665fd3691813c7f53cfc48733949e005432568"
  },
  {
    "id": "explore-use",
    "title": "The stairs look close. Which way gets you there?",
    "source": "## Compare what looks close with where you can walk {#try}\n\nEven if the stairs are just behind one wall, you might have to go around a corner to reach them. In [Find out how many steps a detour adds](lesson:explore-use), select the straight passage and then the one blocked in the middle. Compare their shortest step counts. Before checking the result, picture how many steps it takes to step out of line and back.\n\nYou can zoom in on the full map in the main game and use Details to inspect a selected place. If you lose your bearings, zoom in near your current position and look at the stair marker and the direction the passage opens.\n\n## Follow a route on the minimap {#learn}\n\nIn Settings, choose what to show with Enemies and routes on the minimap and Route to stairs on the minimap. The stair route appears once the stairs can be used. If you don't see the line yet, check for enemies or a goal on that floor.\n\nOn an ordinary combat floor you need to defeat the enemies. A floor with its own objective uses that objective instead. Switching the route display leaves those floor conditions in effect. [Using stairs](article:exploration#stairs)",
    "search": [
      "stairs",
      "shortest path",
      "route indicator",
      "zoom",
      "Details",
      "wall",
      "map"
    ],
    "practice": {
      "cases": [
        "Straight passage",
        "Passage around a wall"
      ],
      "fields": [
        "Fewest steps to the goal"
      ],
      "question": "What's the fewest steps to the goal on the map with a wall to go around?",
      "choices": [
        "4 steps",
        "5 steps",
        "6 steps"
      ],
      "correct": 2,
      "hint": "Count the steps upward or downward that let you go around the wall.",
      "explanation": "A wall blocks the direct path, so go one tile up or down. Add 2 steps to the 4-step straight path for a total of 6."
    },
    "sourceRevision": "e22af9f340662c36eef670398184f70afeff839017f8a5d95a01ed4fe979a068"
  },
  {
    "id": "explore-analysis",
    "title": "Which floor tiles count toward exploration?",
    "source": "## Turn discovered tiles into a percentage {#learn}\n\nFind 12 of the 20 floor tiles being counted and your exploration is at 60%. The game divides the number discovered by the total number in scope and rounds the percentage to a whole number. The numerator counts the floor tiles you've found.\n\nIf a floor defines a region of reachable tiles, the denominator uses that region within the target terrain. If there is no defined region, it counts all floor tiles on the board. A backdrop stretching into the distance has no bearing on the denominator.\n\n## Compare discovery with reaching the goal {#try}\n\n[Examine terrain and route conditions](lesson:explore-analysis). Compare an open passage with one blocked by a wall, thinking about where you can walk from the start and how many moves it takes to reach the goal. In this map exercise you count reachable tiles, while the game tracks discovered tiles for its exploration percentage.\n\nThe exploration percentage shows how much of the map you've seen. Progress depends on the floor's objective and whether the stairs can be used, so check that floor's rules to see whether you need to wait for 100%. [How steps are counted](article:maze-analysis#learn)",
    "search": [
      "exploration percentage",
      "discovery",
      "reachability",
      "target region",
      "denominator",
      "full map",
      "rounding"
    ],
    "practice": {
      "cases": [
        "Keep the central wall closed",
        "Open the central wall"
      ],
      "fields": [
        "Reachable floor tiles",
        "Fewest steps"
      ],
      "question": "With the middle open, can you reach 9 tiles from the start?",
      "choices": [
        "Yes",
        "Only 4 tiles",
        "Only 8 tiles"
      ],
      "correct": 0,
      "hint": "When you open the wall, you can enter its former tile and reach the floor tiles on the right.",
      "explanation": "The closed route gives access to 4 tiles on the left. Opening it adds 4 tiles on the right and 1 in the middle."
    },
    "sourceRevision": "0a3d96afb2ae9472219ddb80f8a1c5215816ce2f6775ac1c881c6c67a98ab6aa"
  },
  {
    "id": "challenge-play-intro",
    "title": "Enter the dungeons through Beginner’s Forest",
    "source": "## Read the dungeon details before you depart {#learn}\n\nOn the title screen, open Play, choose Challenge and select Beginner’s Forest in World of Nature (World A). The details shown after you pick a dungeon list its recommended level and floor count. Use the recommended level to get a sense of how strong the enemies will be.\n\nYou take the hero you've been raising in the main game. For a short first outing, a dungeon with a low recommended level is a good place to start. Whichever dungeon you choose, you can check the details before departing.\n\n## Compare the first and last floors {#try}\n\n[Compare floors in Beginner’s Forest](lesson:challenge-play-intro). As a warm-up, look at the conditions near the entrance and on the last floor. The forest has 10 floors. A boss waits at the end. You can make this comparison without entering a main-game dungeon. [Choosing a Challenge dungeon](article:challenge#select)",
    "search": [
      "Challenge",
      "World of Nature",
      "World A",
      "Beginner’s Forest",
      "recommended level",
      "departure"
    ],
    "practice": {
      "cases": [
        "Beginner’s Forest 1F",
        "Beginner’s Forest 10F"
      ],
      "fields": [
        "Current floor",
        "Total floors",
        "Boss",
        "Enemy level"
      ],
      "question": "On which floor does the boss wait in Beginner’s Forest?",
      "choices": [
        "1F",
        "10F",
        "25F"
      ],
      "correct": 1,
      "hint": "Look at the total number of floors and where the boss appears.",
      "explanation": "The forest has 10 floors. The boss on 10F is Lv15."
    },
    "sourceRevision": "77b6fd46bd1b8e2f29da2886aa19df69b03f4aa7af45426afe22d3ce9434fb70"
  },
  {
    "id": "challenge-play-use",
    "title": "Tell standard floors from mixed floors",
    "source": "## Use the Challenge floor number as your reference {#learn}\n\nA standard dungeon generates terrain using a method that fits the dungeon. In a mixed dungeon, each new floor draws a visit from enabled generation methods or worlds. If the draw selects a world with multiple floors, one of them supplies the Challenge terrain. The floor number in the source world can differ from your current Challenge floor.\n\nTo return to a dungeon in progress, use the Resume entry on the world selection screen and check the dungeon name and the Challenge floor. You use the shared hero, but Challenge has its own slots for completion records and runs in progress.\n\n## Work out which floor a number refers to {#try}\n\n[Compare Challenge floor conditions](lesson:challenge-play-use). Look at a standard and a mixed dungeon in World A and see how each one chooses terrain. The comparison shows the Challenge floor. If a mixed dungeon in the main game also shows a source-world floor, see if you can identify the number used to resume.\n\nThe colors reflect the attributes of your chosen Challenge world. To learn how passages and enemies work, look at the dungeon details and the actual terrain separately from the color scheme. [Standard and mixed dungeons](article:challenge#layouts)",
    "search": [
      "Challenge",
      "standard dungeon",
      "mixed dungeon",
      "source floor",
      "Challenge floor",
      "resume",
      "save"
    ],
    "practice": {
      "cases": [
        "Beginner’s Forest 1F",
        "Tower of Twilight 1F"
      ],
      "fields": [
        "Dungeon type",
        "Current floor",
        "Total floors"
      ],
      "question": "Which dungeon draws a source world to visit?",
      "choices": [
        "Beginner’s Forest",
        "Tower of Twilight",
        "Both work the same way"
      ],
      "correct": 1,
      "hint": "Use the details to tell a standard dungeon from a mixed dungeon.",
      "explanation": "Tower of Twilight is mixed. In both 1F cases, you use the Challenge floor number to resume."
    },
    "sourceRevision": "5713ee80d006ea55dbbc95f79bdc47f6495cdee11198fd2c1ed66195893ed7d9"
  },
  {
    "id": "challenge-play-analysis",
    "title": "From beating the boss to clearing the dungeon",
    "source": "## Compare final floors {#learn}\n\nWorlds A–J have 10 dungeons each, and the last world, X, has 1, for a total of 101. Dungeons in A–J end on 10F, and X ends on 25F. Beginner’s Forest in World A, for instance, has a Lv15 boss on its last floor. On the last floor of World X, the floor's base level is 1025 and the boss is Lv1054.\n\nTo clear a Challenge, defeat every enemy in the lineup, including the last-floor boss, then step on the open stairs while alive. The game settles remaining EXP and confirms the completion record. If you stopped after beating the boss, save and resume to check the route to the stairs.\n\n## Four moments after beating the boss {#try}\n\n[Check what makes the clear count](lesson:challenge-play-analysis). The boss is down on the last floor of Beginner’s Forest. Compare standing away from the stairs, being there with 0 HP, reaching them alive before EXP is settled, and after it is settled. At which point does the clear count go up? You can see it on the practice record.\n\nMixed dungeons check the enabled MOD configuration to restore the visits they drew. If changing it asks you to discard an in-progress run, check which save is affected. Older formats levelled heroes separately. You can carry over the completion records and then start a new run. [Resuming Challenge](article:challenge#resume)",
    "search": [
      "Challenge",
      "boss",
      "clear conditions",
      "stairs",
      "defeat all enemies",
      "World X",
      "save compatibility"
    ],
    "practice": {
      "cases": [
        "Away from the stairs",
        "At the stairs with 0 HP",
        "Reached stairs, EXP pending",
        "Reached stairs, EXP settled"
      ],
      "fields": [
        "Hero alive",
        "Reached open stairs alive",
        "Pending EXP",
        "Clear count"
      ],
      "question": "After the boss falls, when does the practice clear count increase?",
      "choices": [
        "Away from the stairs",
        "At the stairs alive with EXP pending",
        "At the stairs alive with EXP settled"
      ],
      "correct": 2,
      "hint": "Compare the hero’s survival, contact with the open stairs, and pending EXP.",
      "explanation": "The clear count reaches 1 when the living hero reaches the open stairs and the remaining EXP has settled. Beating the boss alone leaves the count unchanged."
    },
    "sourceRevision": "f4d994e3da55c02ca8d389b76c3f7b2a5a09dc14ab02cd0be046095ff8b6097e"
  },
  {
    "id": "generation-intro",
    "title": "What terrain would you like to explore?",
    "source": "## Pick a map by its shape {#try}\n\nSmall rooms linked by passages, a winding cave, a maze with narrow paths. Where would you like to walk today? [Compare generator samples](lesson:generation-intro) to see a small map of each type. Look for how often the path branches and where you can walk straight ahead.\n\n## Choose your first destination {#learn}\n\nOn the title screen, open Play and choose Free Play. You can select a world, dungeon and generator. A generator is a method for making terrain. Turn on Exploration Mode before departing if you want to take your time looking at the shapes. Leave it off if you'd like to fight enemies.\n\nIf you have a Free Play run in progress, Continue lets you check the destination and floor. If starting a new run brings up a warning about a saved run, check the details of any adventure you want to keep before choosing. [Starting a Free Play run](article:free-play#depart)",
    "search": [
      "Free Play",
      "generation",
      "terrain",
      "rooms",
      "cave",
      "maze",
      "Exploration Mode"
    ],
    "practice": {
      "cases": [
        "Rooms and passages",
        "Cave",
        "Maze"
      ],
      "fields": [
        "Generator",
        "Seed",
        "Map",
        "Reachable floor tiles"
      ]
    },
    "sourceRevision": "9503c6a684f41bfb28a21e3e3132aa18b4e915c8007070e0ad57240b72f8596d"
  },
  {
    "id": "generation-use",
    "title": "Adjust the draw weights and note the seed",
    "source": "## Pick terrain candidates for the draw {#learn}\n\nIn Advanced Generation in Free Play, you can adjust which candidates are in the draw and how likely each is to be picked. Weights range from 0 to 10. A weight of 0 leaves that candidate out of the draw. Check the settings of combinations you use often and bookmark them so you can find them again.\n\nTo see the same terrain again, match the size, generator, seed and MOD setup. A seed is a number used to make terrain. Even with the same seed, a draw with different candidates or weights may pick a different generator.\n\n## Keep the seed and change the weights {#try}\n\n[Compare weights with the same seed](lesson:generation-use). The draw uses seed 27 and two candidates, connected rooms and cave. Start with both weights at 3, then raise only cave to 7. The share for connected rooms shrinks from 3÷6 to 3÷10. What will that do to this draw? Finally, set connected rooms to 0 to take it out of the draw.\n\nTo compare WorldGen methods, open “Other” → “My Worlds” → “Start with a Generated World” → “Research Lab” from the title screen. When choosing Fantasy Realms, also look at how its ready-made fixed worlds differ from generated worlds that build terrain from settings. [Regenerate terrain while editing](article:workshop#regenerate)",
    "search": [
      "Advanced Generation",
      "candidates",
      "weights",
      "bookmarks",
      "geography",
      "WorldGen",
      "Fantasy Realms",
      "generation",
      "Research Lab"
    ],
    "practice": {
      "cases": [
        "Both weights at 3",
        "Raise cave to 7",
        "Set connected rooms to 0"
      ],
      "fields": [
        "Connected rooms weight",
        "Cave weight",
        "Draw seed",
        "Selected generator"
      ],
      "question": "Keep the connected rooms weight at 3 and raise cave from 3 to 7. Which generator does the draw pick with seed 27?",
      "choices": [
        "Connected rooms",
        "Cave",
        "Neither"
      ],
      "correct": 1,
      "hint": "Even with the same seed, the share for connected rooms shrinks from 3÷6 to 3÷10.",
      "explanation": "This draw picks connected rooms when both weights are 3 and cave when the weights are 3 and 7. At 0, connected rooms drops out, leaving only cave."
    },
    "sourceRevision": "6db25b994bc2b25c5c2dbb440c209a7766d5f1fe42e2d31da0f5c28d63ee4221"
  },
  {
    "id": "generation-analysis",
    "title": "What does it take to reproduce the same terrain?",
    "source": "## Match versions and candidates as well as seeds {#learn}\n\nEven with the same seed, a different method of turning that number into terrain produces a different result. Fantasy Realms Realm 1.1 and 1.2 are an example. Opening an older save checks which packs were in use when it was saved. A new run uses your current setup.\n\nThe game's compatibility layer adds effects such as water or lava to some legacy generator types. The decoration alone can't tell you whether you can walk over it or whether it does damage. Some effects add drawing on top of the old terrain, collision and combat rules.\n\n## Change one condition at a time {#try}\n\n[Check reproducibility and compare generators](lesson:generation-analysis). Generate a small map again with the same inputs and check whether the walls and paths line up. Then change just the generator. In WorldGen, which builds biomes and geography, record the terrain, generation recipe and version used for your comparison too.\n\nThe Research Lab lets you compare algorithms, inspect pipelines and check geography. There are separate routes to try its results in a creation and to set out on an adventure in a certified MME world. [Choosing a world and its conditions](article:generated-worlds#select)",
    "search": [
      "reproducibility",
      "generator type",
      "MOD setup",
      "generator version",
      "biome",
      "Fantasy Realms",
      "legacy generator",
      "collision"
    ],
    "practice": {
      "cases": [
        "Generate a maze again with the same inputs",
        "Generate a cave with the same seed"
      ],
      "fields": [
        "Generator",
        "Seed",
        "Map",
        "Reachable floor tiles"
      ],
      "question": "If you pass the same seed to the maze and cave generators, will the walls and passages line up?",
      "choices": [
        "Everything lines up",
        "Changing the generator changes the layout",
        "They always become mirror-symmetric"
      ],
      "correct": 1,
      "hint": "Keep the seed and dimensions fixed and name the one condition you changed.",
      "explanation": "Changing the generator changes the layout in this example. Rerunning the same generator with the same inputs reproduces the layout."
    },
    "sourceRevision": "45d375e1478ea821658349967679a588e5028694baf859155d1969fc8543b6da"
  },
  {
    "id": "world-visits-intro",
    "title": "Choose one world today, or visit one after another",
    "source": "## What you can do before setting out {#learn}\n\nWhen you want to pick the scenery yourself, open Play and then MME on the title screen. Choose World lets you search by category or name. With Random Draw, you can give the game a theme or geography and let it pick the destination.\n\nAs you advance in Mugen Jigen, you visit other worlds. If the selected world has several floors, the visit uses one of its playable floors. The display shows both how far you have progressed in Mugen Jigen and which floor of the source world you are visiting.\n\n## Read the two floor numbers {#try}\n\n[Compare visit displays](lesson:world-visits-intro). Use the examples to tell your current Mugen Jigen floor from the floor inside the world. When you open a world in standalone MME, that world's own floor layout gives you an idea of what to expect. [Visiting worlds in Mugen Jigen](article:mugen-jigen#visits)",
    "search": [
      "MME",
      "Mugen Jigen",
      "world",
      "Random Draw",
      "Choose World",
      "outer floor",
      "source floor"
    ],
    "practice": {
      "cases": [
        "Choose a world directly",
        "Visit a world in Mugen Jigen"
      ],
      "fields": [
        "Outer floor",
        "Source world floor"
      ],
      "question": "What does 120F mean in “Mugen Jigen 120F / Source World 2F/3F”?",
      "choices": [
        "The floor reached inside the destination",
        "The floor reached in Mugen Jigen",
        "The total floors in the world"
      ],
      "correct": 1,
      "hint": "Is 120F next to Mugen Jigen or Source World?",
      "explanation": "120F is the floor reached in Mugen Jigen. You're visiting 2F of the 3 floors in the source world."
    },
    "sourceRevision": "257f14c4e26da7bd11345c214c2808dbbdb839d5230a70d7e06cba24c91cf556"
  },
  {
    "id": "world-visits-use",
    "title": "Narrow the candidates for a random draw",
    "source": "## Start with your favorite geography or theme {#try}\n\n[Compare draw conditions](lesson:world-visits-use). Keep the seed fixed and compare a draw based on a theme with one based on geography. Read the selected world's information to see which condition is fixed first in each method. The comparison leaves your actual destination as it was.\n\nIn Random Draw, Theme Random searches within your chosen theme, and Geography Random searches within your chosen geography. Mega Discovery chooses both theme and geography for you. Mega Chaos uses its own draw rules.\n\n## Check if you can depart now {#learn}\n\nIn Choose World, open the details to check geography, the performance rating and required MODs. There's also a setting to include heavy and experimental worlds in draws. If a required MOD or terrain is missing, the game shows why the world can't be opened.\n\nUse Use in Free Play to set it as a Free Play destination. Pick up an MME game in Saved Runs. When a save won't open, check its required MODs and verify which save you'd discard before going ahead. [MME Saved Runs](article:generated-worlds#resume)",
    "search": [
      "MME",
      "theme",
      "geography",
      "Theme Random",
      "Geography Random",
      "performance",
      "Use in Free Play"
    ],
    "practice": {
      "cases": [
        "Theme Random",
        "Geography Random"
      ],
      "fields": [
        "Method",
        "Theme",
        "Geography",
        "World"
      ],
      "question": "Which method fixes the geography before drawing?",
      "choices": [
        "Theme Random",
        "Geography Random",
        "Both work the same way"
      ],
      "correct": 1,
      "hint": "Look at the condition fixed first by each method.",
      "explanation": "Theme Random uses a specified theme. Geography Random uses a specified geography."
    },
    "sourceRevision": "1dbbb90a7972a0a4c72d319d018334da8521be178cbdc143deb2487aae33c6a7"
  },
  {
    "id": "world-visits-analysis",
    "title": "How visits are drawn and how a run resumes",
    "source": "## How does Mugen Jigen draw destinations? {#learn}\n\nMugen Jigen groups runnable candidates into families of experiences before drawing. These include built-in and MOD generators, legacy generators, biomes, recipes, Fantasy Realms, WorldGen 4.5 and MME. It picks uniformly from available families, then picks a candidate from that family, then a floor inside the candidate.\n\nWhen two entries with different names or displays run the same content, the draw treats them as one candidate. Standalone MME applies your chosen theme, geography and other conditions to its own pool of MME worlds. It also checks the distributed catalog against what you can start with your enabled setup.\n\n## Work out what happens when your setup changes {#try}\n\n[Compare outer progress and visit conditions](lesson:world-visits-analysis). The exercise calculates the departure floor for two practice checkpoints. In the main game, if you change MODs during a visit on 120F, you restart that floor with a new destination. If you've cleared 120F, a new visit starts on the next outer floor. Both ways, you keep the progress you reached and your hero's growth.\n\nIf you have a legacy Mugen Jigen resume slot, check the save format and floor number on the screen. If you've added a special dungeon and Other Special Dungeons appears, check the save slot for that destination. See [MOD setup and saves](article:mods#saves) for MODs needed to resume standalone MME and how to quarantine saves.",
    "search": [
      "Mugen Jigen",
      "draw families",
      "inner floor",
      "resume",
      "MOD setup",
      "CLEAR",
      "quarantine",
      "special dungeons"
    ],
    "practice": {
      "cases": [
        "A visit in progress at 120F",
        "120F cleared"
      ],
      "fields": [
        "Saved outer floor",
        "Departure floor after the change"
      ],
      "question": "If you change the MOD setup after clearing 120F, on which floor does the game make a new visit?",
      "choices": [
        "119F",
        "120F",
        "121F"
      ],
      "correct": 2,
      "hint": "The result of the completed visit on 120F has been saved.",
      "explanation": "After a clear, the new visit is on 121F. If you change setup partway through 120F, you revisit 120F."
    },
    "sourceRevision": "dea967403cd3caf3b9f794500d92e544050509cc6ce82aad00b50d27d9a13730"
  },
  {
    "id": "block-combine-intro",
    "title": "Choose four ingredients for a dungeon",
    "source": "## Swap one block {#try}\n\n[Build a combination in BlockDim](lesson:block-dim). Pick an option in each of the four fields. Change only the 1st block and open Combination Details. The same dimension can make a different dungeon. What caught your eye first: the level, the depth or the terrain options?\n\n## What do the four fields control? {#learn}\n\nThe dimension sets the base level of the dungeon. The 1st, 2nd and 3rd blocks carry values that raise or lower the level and change the width or depth. Their generator types also influence what kinds of floors take shape.\n\nNESTED is set separately from the four fields. Keep the dimension and all three blocks the same and change NESTED to see how the level moves. When you feel like setting out, see [how to start a BlockDim run](article:block-dim#launch).",
    "search": [
      "BlockDim",
      "Dimension",
      "1st",
      "2nd",
      "3rd",
      "NESTED",
      "Combination Details"
    ],
    "sourceRevision": "66e0db0ef3ecec5c6a2f6bd86bdeb3e9961f1b946d74c703e303074a8e77f191"
  },
  {
    "id": "block-combine-use",
    "title": "Pick the draw that suits your next run",
    "source": "## What would you like to control next? {#learn}\n\nUnder Combination Draw, Draw a combination with these conditions lets you target the sum of the three block level modifiers. Use it if you like the current dimension but want to try other terrain candidates. With an equal-odds draw, each candidate in a field has the same chance. Either way, you can check Combination Details before deciding to start.\n\nIf you'd rather jump into a dungeon close to your hero's current level, select Draw for Current Level and Start. It uses the hero's level to pick the NESTED value and dimension band first, then looks for a close combination within it. This action starts a run.\n\n## See what changes with the same target {#try}\n\n[Compare three level modifiers](lesson:block-combine-use). Keep the dimension and NESTED the same and compare the three block modifiers, combined level and generator types. Look for a combination that keeps the sum and combined level steady but changes the terrain options, like rearranging a room.\n\nRun History & Saves lists previous runs and bookmarks. Bookmark a favorite before departing if you like, then use Restore to current selection to bring it back. If a candidate requires a missing MOD, install the indicated pack or pick a different candidate. [Records and starting again](article:block-dim#launch)",
    "search": [
      "conditional draw",
      "equal odds",
      "level modifier",
      "current level",
      "preferred type",
      "Run History & Saves",
      "Restore to current selection"
    ],
    "practice": {
      "cases": [
        "Forgotten",
        "Rust Avenue"
      ],
      "fields": [
        "Sum of level modifiers",
        "Combined level",
        "Generator type",
        "Depth"
      ],
      "question": "With Dimension A and NESTED 1 fixed, what changes when you swap just the 1st block?",
      "choices": [
        "Only the combined level",
        "Terrain candidates and depth",
        "Both stay the same"
      ],
      "correct": 1,
      "hint": "Both 1st blocks have a level modifier of 0.",
      "explanation": "Both combinations are level 1. The terrain candidates change, and depth goes from 3 to 2."
    },
    "sourceRevision": "5b74e4f11b45ebb3643225220fe9318f5acc352f36042549b9880f843472fe57"
  },
  {
    "id": "block-combine-analysis",
    "title": "Predict the draw at the boundary between Lv2600 and Lv2601",
    "source": "## Calculate the combined level and the search separately {#learn}\n\nThe displayed level is the dimension's base level plus the sum of the three level modifiers plus 2600 × (NESTED − 1), with a minimum of 1. Depth is 1 plus the sum of the three depth modifiers, clamped to 1–15. If there is no boss floor specified within that range, the boss is on the deepest floor. Duplicate generator types are merged.\n\nIn Draw for Current Level and Start, standard dimensions place Lv2600 in NESTED 1, Dimension Z, and Lv2601 in NESTED 2, Dimension A. Within the selected band, the search minimizes the absolute difference between the hero level and the combined level before applying its lower bound. It sorts the sums of the 2nd and 3rd block level modifiers. For each 1st block, it checks the sums immediately below and above the remaining target. One of those is nearest, so this yields the same minimum gap as checking every combination in the fixed band. If multiple blocks have the same modifier, the draw takes the number of combinations into account.\n\n## Make a prediction, then cross the boundary {#try}\n\n[Check the level boundary](lesson:block-combine-analysis). Pass two practice hero levels, Lv2600 and Lv2601, to the same draw logic as “Draw for Current Level and Start”. The exercise holds the draw’s random input fixed for comparison. You choose the hero level. The first two results give you the drawn NESTED setting and dimension. The exercise leaves your hero and saves as they are.\n\nThe last four results are a manual combination. Carry over the drawn NESTED setting and keep standard Dimension A and the Forgotten, Oil-Slick Floor, and Deep Forest blocks fixed. All three level modifiers are 0. At NESTED 1, the combination in Dimension A gives Lv1. What happens at NESTED 2? Both have depth 3, a boss on 3F, and the same default seed from the four selection IDs.",
    "search": [
      "combination formula",
      "absolute value",
      "Lv2600",
      "Lv2601",
      "Dimension Z",
      "boss floor",
      "seed"
    ],
    "practice": {
      "cases": [
        "Hero Lv2600",
        "Hero Lv2601"
      ],
      "fields": [
        "Drawn NESTED",
        "Drawn dimension",
        "Combined level in Dimension A",
        "Manual depth",
        "Manual boss floor",
        "Manual default seed"
      ],
      "question": "At hero Lv2601, which band does the draw select, and what level do you get by combining in Dimension A at that NESTED?",
      "choices": [
        "NESTED 2, Dimension Z / combined Lv2601",
        "NESTED 2, Dimension A / combined Lv1",
        "NESTED 2, Dimension A / combined Lv2601"
      ],
      "correct": 2,
      "hint": "Check which dimension the draw selects at Lv2601. For the manual calculation, carry over NESTED and add its contribution to Dimension A’s base level of 1.",
      "explanation": "The draw gives NESTED 1 and Dimension Z at Lv2600, then NESTED 2 and Dimension A at Lv2601. The manual example keeps Dimension A and adds 2600 to its base level of 1, giving Lv2601."
    },
    "sourceRevision": "195f5ccda93dad4892be58ea3eeb34c2ba8985dcd07635c33bf6541fa048b20f"
  },
  {
    "id": "create-world-intro",
    "title": "Open Popit and give a flag a new home",
    "source": "## Start by getting a tool out {#learn}\n\nOpen God Mode in My Worlds, then bring up Popit. Look in Toolbox for floors and walls, Goodies Bag for enemies and objects, and Decorations for extras. There are lots of tools to choose from. For now, just place one flag.\n\nYou can grab that same flag again with the two-ring Popit Cursor. If the flag ends up in the wrong spot, move it again or choose Undo. Try Redo if you want to restore the edit you just undid. See [Editing with Popit](article:workshop#edit) for how to grab on each input device.\n\n## Place an object and move it one tile {#try}\n\n[Practice building a world](lesson:workshop). After making floors and walls, try the goal that asks you to grab an enemy you placed with the Popit Cursor. Compare the preview at your cursor with what remains in the world after you confirm. When you choose a different tool, watch for the next object to change.",
    "search": [
      "My Worlds",
      "Popit",
      "Toolbox",
      "Goodies Bag",
      "cursor",
      "grab",
      "undo"
    ],
    "sourceRevision": "80b2c8953c647a34fb85d1555b3961a904904a0eccaec6990315512690ba7618"
  },
  {
    "id": "create-world-use",
    "title": "Make the visible path match the walkable one",
    "source": "## Draw a route over the image {#learn}\n\nA fresh floor color or a bit of light can make the entrance easier to spot in the same room. Change either the background or the lighting before a playtest, and you'll have an easier time telling what made the entrance clearer. Flags and floor patterns can show the way along with color.\n\nIn a project with a fixed image, tune the picture and passability separately. A door painted on the image won't let you through if the passability tool blocks that spot. Likewise, you can make something that looks like a wall walkable. Follow the route from the starting point to the stairs, taking every turn, to find any unexpected dead ends.\n\n## Keep the picture, change the passage {#try}\n\n[Compare passability settings](lesson:create-world-use). Choose “Block the passage” and “Open the passage”, then see whether opening one tile makes the stairs reachable. The door image stays the same. To add landmarks or walk the route in your own project, see [Keep your work](article:workshop#projects) for fixed-image projects.\n\nIf only a green-outlined object stays still, that object is paused for editing. Use the world-time toggle to pause everything around it too.",
    "search": [
      "fixed image",
      "passability tools",
      "background",
      "lighting",
      "color",
      "paint",
      "object pause"
    ],
    "practice": {
      "cases": [
        "Block the passage",
        "Open the passage"
      ],
      "fields": [
        "Passability settings",
        "Reach the stairs"
      ],
      "question": "If you can't walk through a door drawn on the background, what do you change to open the path?",
      "choices": [
        "Background color",
        "Passability settings",
        "Lighting brightness"
      ],
      "correct": 1,
      "hint": "Check the door in the image and the walkable area separately.",
      "explanation": "Passability settings control where you can walk on a fixed image. The background and lighting colors can serve as landmarks."
    },
    "sourceRevision": "fd355cb9c8eb4180f4ece6444a768e2fd0ddaecb8e9e43cb14f41315e9c5f897"
  },
  {
    "id": "create-world-analysis",
    "title": "Replay the same tricky spot under the same conditions",
    "source": "## Set up your playtest {#learn}\n\nLive Playtest is handy for checking your latest edits in place. Changes that occur during the test carry over when you return to God Mode. Full Play on the pause screen creates a playtest from the project as it was when you started. Return to Editing restores the earlier editing state. Use this to test the same scene from the beginning with the enemy layout intact.\n\nA project can set its starting hero level, enemy levels and clear conditions. If the condition is Stairs, check for a walkable path from the starting point to the stairs. If it's Boss, check the target enemy. Change the starting level between Full Play tests and the same enemy layout can feel different on the same terrain. Keep the victory conditions and start fixed first so you can tell which change affected the result.\n\n## Move, fight, and return to editing {#try}\n\n[See what Full Play restores](lesson:create-world-analysis). Start in the editor with a practice project containing one enemy. Pause, open “Overview” and select “Full Play”. Move at least one tile away from the starting position and defeat the enemy, in either order. Then pause, open “Overview” and select “Return to Editing”. Compare the hero’s position and the number of living enemies before Full Play, during it and after returning.\n\nReturning restores the editing state held at the start of Full Play. The exercise uses its own project. There is no need to save or reopen it. See [the two ways to playtest](article:workshop#playtest) for a comparison with live playtesting.\n\nUse a project file to keep editing it later, or a main-game MOD to make it a main-game destination. The export checks which assets and rules can be written into the MOD.",
    "search": [
      "Full Play",
      "Live Playtest",
      "Back to Editing",
      "starting point",
      "clear conditions",
      "enemy level",
      "project export"
    ],
    "practice": {
      "cases": [
        "Editing before Full Play",
        "During Full Play",
        "Editing after returning"
      ],
      "fields": [
        "Hero position (tiles)",
        "Living enemies"
      ],
      "question": "What happens to the hero’s position and the number of living enemies when you choose “Return to Editing”?",
      "choices": [
        "The hero stays in the play position and the enemy remains defeated",
        "The hero returns to the original tile and one enemy is alive again",
        "Only the hero returns to the original position"
      ],
      "correct": 1,
      "hint": "Compare the editing results from before Full Play and after returning.",
      "explanation": "Full Play runs in a separate state. Going back to editing restores the editing state held at the start, including the hero’s position and the enemy. The exercise does not reopen a saved project."
    },
    "sourceRevision": "38bafe8aab3a967e1e85966d1d9001065fd1d6a9d000d843bf8e8ad5d2256f0f"
  },
  {
    "id": "mod-workflow-intro",
    "title": "Before using new terrain, check the pack and version",
    "source": "## Three things to check before installing {#learn}\n\nA MOD is a pack that adds terrain, visuals, sound or other content to the game. A project may need a particular MOD. Start by checking where the file came from, the pack name and its version.\n\nOpen Mod Manager on the title screen, choose Check & Import, and select a .yuactionmod file. An enabled pack becomes available in the game. If it requires another pack, get the required version first and check the installation instructions. For example, a dungeon someone built and the floor art it uses may come in separate packs.\n\n## Read the status of a practice file {#try}\n\n[Install a practice MOD](lesson:mod-workflow-intro). After installing, check its name and version and see whether it's ready to use. The exercise provides its own adventure and MOD file. If you get stuck during a normal install, see [installation and dependencies](article:mods#dependencies).",
    "search": [
      "Mod Manager",
      "pack",
      "version",
      "install",
      "Check & Import",
      ".yuactionmod",
      "enable"
    ],
    "practice": {
      "cases": [
        "Before installation",
        "Install the practice MOD"
      ],
      "fields": [
        "Pack ID",
        "Version",
        "Enabled packs"
      ],
      "question": "After installing the practice file, where do you check that it's ready to use?",
      "choices": [
        "In the file name alone",
        "In the list of enabled packs",
        "In the hero's level"
      ],
      "correct": 1,
      "hint": "After selecting the file, look at the result of validation and enabling.",
      "explanation": "After validation, check the ID and version in the list of enabled packs."
    },
    "sourceRevision": "a1ffe78c4a1d45980c8c65c45b3914382d6795665e7a55c848917c7b4784e60f"
  },
  {
    "id": "mod-workflow-use",
    "title": "Set a pack aside, update it or delete it",
    "source": "## Pick the action that fits your plans {#learn}\n\nChoose Disable pack to play without a pack for a while. It stays on your device so you can enable it again. Use Update enabled mods to bring the enabled packs from your distribution up to date. Remove pack deletes a manually installed file. A pack may be protected from deletion if another one uses it.\n\nTo switch on the next launch, schedule an action under Mods at next launch. If your plans change, select Cancel scheduled action. If the change requires discarding a save, the scheduled operation stops at startup and shows Incomplete. When switching immediately, check which saved runs will no longer work before confirming.\n\n## See what happens after canceling a scheduled change {#try}\n\n[Compare changes with a practice MOD](lesson:mod-workflow-use). Schedule, cancel, then disable a pack and see when the enabled set changes. Switching to vanilla disables add-on MODs. Check separately which packs you can keep and whether you'll still be able to resume a run. [MOD setup and saved runs](article:mods#saves)",
    "search": [
      "update",
      "disable",
      "delete",
      "schedule",
      "cancel scheduled action",
      "vanilla",
      "resume"
    ],
    "practice": {
      "cases": [
        "Schedule a change",
        "Cancel scheduled action",
        "Disable an enabled pack"
      ],
      "fields": [
        "Next scheduled action",
        "Enabled packs",
        "Stored packs"
      ],
      "question": "Which action sets a pack aside so you can use the same version later?",
      "choices": [
        "Remove pack",
        "Disable pack",
        "Cancel scheduled action"
      ],
      "correct": 1,
      "hint": "All you need is to play without the pack for now.",
      "explanation": "Disabling removes the pack from the available choices but leaves the same pack in storage. Scheduling actions manage the next launch."
    },
    "sourceRevision": "eff5b4c15f6d7ec910097adf82441e6673e1f4fc7115dfe66c07a3f0a90dee16"
  },
  {
    "id": "mod-workflow-analysis",
    "title": "Trace the references behind two similarly named versions",
    "source": "## Read the arrows between packs {#learn}\n\nSuppose project A needs art from terrain pack B. Draw an arrow from A to B. This network of relationships is a dependency graph. In MOD 3.0, the pack ID and supported version range must match, along with the export rules from the pack publishing the asset and the allow rules from the pack referencing it. Only one version of a given ID can be active at a time.\n\nIf the required version is missing, check A's requested range and what B actually exports. A cycle, where following the arrows brings you back to where you started, also prevents loading in the required order. If an optional dependency lists a fallback candidate, the same usage rules apply to that candidate.\n\n## Compare two setups that look alike {#try}\n\n[Compare the active version of a practice pack](lesson:mod-workflow-analysis). Record the pack ID, versions and active setup, and compare before and after the update. In the main game, if you remove a version referenced by a saved run, read which record will be affected on the confirmation screen. The game blocks changes to a MOD referenced by a standalone MME save.\n\nTwo files can have the same name and version but different contents. Regular run saves identify the setup using the ID, version and a content fingerprint among other details. For an older format or a project export, also validate in the environment you'll play in and check which versions and assets are needed. [Installation checks](article:mods#dependencies)",
    "search": [
      "dependency graph",
      "pack ID",
      "export",
      "allow",
      "compatibility",
      "cycle",
      "content fingerprint"
    ],
    "practice": {
      "cases": [
        "Install the first version",
        "Install the newer version"
      ],
      "fields": [
        "Pack ID",
        "Version",
        "Enabled packs"
      ],
      "question": "What happens to the older version when a newer version of the same ID is enabled?",
      "choices": [
        "Both are enabled",
        "The older version is disabled",
        "The older ID changes automatically"
      ],
      "correct": 1,
      "hint": "Each pack ID can have one enabled version.",
      "explanation": "When a newer version of the same ID is enabled, the older one leaves the active setup. You can check any stored older version separately."
    },
    "sourceRevision": "d722daecc1d88ce8545eb276da2a88618ab1792fdce8f0911c367adf8917cc4f"
  },
  {
    "id": "play-setup-intro",
    "title": "Find controls that feel right and text you can read",
    "source": "## Check how it feels on your first steps {#learn}\n\nTry moving with the movement keys and pointer on keyboard and mouse, the bottom-left stick on touch, or the left stick on a gamepad. Then switch weapons, open the pause menu and close it again. Check the button labels for your device in [Basic Controls](article:basic-controls#move).\n\nIf text is too small, change Text Size. To resize the in-game buttons or control hints, use Interface Size. Start with the volume low and bring it to a comfortable level. To pick up a previous adventure, go to Play on the title screen and select Continue or use the resume option for its mode.\n\n## Find the same action on another input device {#try}\n\n[Try the basic controls](lesson:basic). Walk, switch weapons and pause using the controls you know best. If you have another input device, try the same goals with it. If you have one, use it to check how to move and how to return from the menu.",
    "search": [
      "keyboard",
      "mouse",
      "touch",
      "gamepad",
      "Text Size",
      "Interface Size",
      "Continue"
    ],
    "sourceRevision": "4cc56e94c80bd58231723aeb0542b9b6023f83f588b6ca4de235994e9a6a2797"
  },
  {
    "id": "play-setup-use",
    "title": "Auto-attack, or walk to the next enemy too?",
    "source": "## Keep the decisions you want to make yourself {#learn}\n\nWant to choose your own route and attack automatically when you're in range? Try Auto Attack. It targets enemies within your current weapon's reach and a clear line of attack. Auto Battle can find enemies and move toward them too. Directional input temporarily pauses automatic movement, so you can steer around places you want to avoid.\n\nPointer behavior changes what happens when you point somewhere with a mouse or touch. If aiming with a gamepad feels difficult, adjust Right-stick aim assist. Try each setting with the input you normally use to see what it changes.\n\n## Pick help that fits the situation {#try}\n\n[Compare control assists](lesson:play-setup-use). Think about which help fits a narrow passage where you want to choose your route, and which fits a stretch where movement can be automatic. If music is hard to hear or an on-screen marker is hard to see, adjust one option at a time in [Settings options](article:settings#options) based on what's giving you trouble.",
    "search": [
      "Auto Attack",
      "Auto Battle",
      "Pointer behavior",
      "aim assist",
      "right stick",
      "manual movement"
    ],
    "practice": {
      "cases": [
        "Move manually and automate attacks",
        "Move toward the next enemy automatically"
      ],
      "fields": [
        "Attack assist",
        "Movement assist"
      ],
      "question": "If you want to choose where to move, what can help attack enemies in range?",
      "choices": [
        "Auto Attack",
        "Auto Battle",
        "Interface Size"
      ],
      "correct": 0,
      "hint": "Think about whether you need the game to find an enemy and walk toward it.",
      "explanation": "Auto Attack targets enemies in reach with a clear line of attack. Auto Battle assists with movement too."
    },
    "sourceRevision": "d9bf782a8a72f9b023631803dba4cb5a92f405078639959f4ac75da5942ff2c7"
  },
  {
    "id": "play-setup-analysis",
    "title": "Can't resume? Check three parts of the setup",
    "source": "## Adventure, project and device each need preparation {#learn}\n\nImporting an adventure save overwrites the hero, mode resume data and settings at the destination. Export any adventure you want to keep first. Move your projects separately as .yuworld.json files and add the original music files again at the destination. Get the matching versions of required MODs too. [How to transfer saves](article:settings#saves)\n\nAdventure modes use their own save slots. If you can't get the MOD version that a standalone MME save references, discarding another save won't bring the version back. Modes handle older saves in different ways. Before moving a save to Quarantined saves, check what you can use to retrieve the original data.\n\n## Choose a recovery step {#try}\n\n[Try importing with practice data](lesson:play-setup-analysis). Compare canceling at the confirmation screen with confirming the import. If your adventure is back but the project list is empty, check [how to open project files](article:workshop#projects) before choosing the same adventure file again.\n\nTo use the browser version offline, first open it while online and check that the screens and worlds you want are available. If free storage or connectivity runs out during an update, the game may stay on the old version. Some worlds and audio may still need downloading. If you have trouble, check whether it starts while connected, then see the [troubleshooting guide](article:troubleshooting#problems).",
    "search": [
      "save JSON",
      "backup",
      "overwrite",
      "quarantined saves",
      "offline",
      "PWA",
      "free storage"
    ],
    "practice": {
      "cases": [
        "Cancel at confirmation",
        "Confirm the import"
      ],
      "fields": [
        "Hero level",
        "Resume data",
        "Saved projects"
      ],
      "question": "When you confirm transferring the adventure JSON, what happens to your My Worlds projects?",
      "choices": [
        "They are added with the adventure",
        "You open project files separately",
        "They're added if you confirm twice"
      ],
      "correct": 1,
      "hint": "In-game adventures and editable projects are saved in different places.",
      "explanation": "The adventure JSON restores the hero, adventures and settings. Projects use .yuworld.json files."
    },
    "sourceRevision": "0c309356d92875114fba9a34c837fc56e52cce13428d50a6084d5281ad1b3385"
  },
  {
    "id": "math-log-intro",
    "title": "The exponent counts how often you multiply by 10",
    "source": "10, 100, 1,000. Start at 1 and add one zero to the right each time you multiply by 10. A little number that tells you how many times you multiplied saves you from counting all those zeros.\n\n## How many times did we multiply by 10? {#learn}\n100 is what you get after multiplying by 10 twice, so write it as 10². The little 2 is the exponent. If you haven't multiplied 1 by 10 at all, the result is still 1. That's why 10⁰ equals 1.\n\nIn this game's arrow notation, 10² can appear as “10↑2”. At Lv1, combat power is 100 J, shown as “10↑2 J” with arrows. J is the unit on the combat power display. A separate calculation determines attack damage.\n\n## Read it back as 100 {#try}\nIn [Read the right side of the arrow](lesson:math-log-intro), compare arrow notation at Lv1 with the number. Count on your fingers how often you multiply 1 by 10, then pick the resulting number.\n\nYou might expect combat power to rise every time you level up. In this game Lv5 and Lv6 both show 200 J. Try reading the level and exponent separately.",
    "search": [
      "combat power",
      "exponent",
      "power",
      "powers of 10",
      "arrow notation",
      "100 J"
    ],
    "practice": {
      "cases": [
        "Lv1",
        "Lv5",
        "Lv6"
      ],
      "fields": [
        "Scientific notation (J)",
        "Arrow notation (J)",
        "Base-10 logarithm"
      ],
      "question": "What value in J does the Lv1 arrow display “10↑2 J” represent in the game?",
      "choices": [
        "20 J",
        "100 J",
        "1,000 J"
      ],
      "correct": 1,
      "hint": "Start at 1. Each time you multiply by 10, add a zero.",
      "explanation": "1 × 10 × 10 = 100. The 2 on the right means multiply by 10 twice."
    },
    "sourceRevision": "e8252bb2d41d890a96b87cae5154a3c4e0f373f9fc22361dd0e5912724a238a1"
  },
  {
    "id": "math-log-use",
    "title": "Subtract logarithms to see the ratio",
    "source": "When you divide powers of 10, you can cancel matching factors of 10. You can divide 10,000 by 1,000 without writing out all the zeros.\n\n## Compare 10,000 and 1,000 {#learn}\nWhat exponent do you raise 10 to in order to get a given positive number? That exponent is the base-10 logarithm, also called the common logarithm. For 1,000 the common logarithm is 3, and for 10,000 it's 4. Since 10⁴ ÷ 10³ = 10¹, 10,000 is 10 times 1,000.\n\nFor positive numbers A and B, subtract the common logarithm of B from that of A to get the logarithm of the ratio A/B. A difference of 0 means they're equal. A difference of 1 means tenfold. A difference of 0.1 gives 10 raised to the 0.1 power, about 1.26 times.\n\n## From Lv11 to Lv21 {#try}\nIn [Read the combat power ratio](lesson:math-log-use), compare Lv11 with Lv21. The game displays 1,000 J and 10,000 J. Use the difference between the logarithms to pick the ratio.\n\nTen times the original is 1,000% of it. To describe how much it increased, subtract the original 100% for an increase of 900%. The wording determines the number to report. Common logarithms also come up when you [read audio amplitude ratios in dB](article:eq-analysis#learn).",
    "search": [
      "logarithm",
      "base-10 logarithm",
      "rules of exponents",
      "ratio",
      "percentage increase",
      "dB",
      "percentage"
    ],
    "practice": {
      "cases": [
        "Lv11",
        "Lv21"
      ],
      "fields": [
        "Scientific notation (J)",
        "Arrow notation (J)",
        "Base-10 logarithm"
      ],
      "question": "How many times the Lv11 combat power is the Lv21 combat power?",
      "choices": [
        "1 time",
        "10 times",
        "100 times"
      ],
      "correct": 1,
      "hint": "Subtract the two base-10 logarithms to get the exponent of the ratio.",
      "explanation": "4 − 3 = 1. The ratio is 10¹, or 10 times."
    },
    "sourceRevision": "9645d9037bcc214d68af40a975962edde5c3dd9fd61fbdc39b41cb6927a6cb09"
  },
  {
    "id": "math-log-analysis",
    "title": "Compare values even when the numbers overflow",
    "source": "At Lv3063, combat power in scientific notation is about 1.58×10³⁰⁸ J. At Lv3064 it is about 2.00×10³⁰⁸ J. The screen shows both, but the limit of what the computer can hold as a number falls right between them.\n\n## Factor out the larger term before adding {#learn}\nThe game can hold a huge total damage value as a base-10 logarithm. Let m and s be the larger and smaller logarithms of two positive values. Their original sum is 10^m × (1 + 10^(s−m)). Take the base-10 logarithm of both sides to get m + log₁₀(1 + 10^(s−m)). Factoring out the larger value keeps the power of 10 inside the parentheses at most 1.\n\nAdd 10¹⁵ damage twice in a synthetic example. The logarithm is 15 + log₁₀(2) ≈ 15.30103 and the total displayed is 2.00×10¹⁵. Add 1 more and the mathematical total is 2,000,000,000,000,001. The game's log calculation lacks the precision to distinguish that extra 1 and the display stays the same. Total damage and the combat power display calculated from level are separate values.\n\n## Find the limit for the number itself {#try}\nIn [Find where converting to a number stops working](lesson:math-log-analysis), compare the base-10 logarithms 308.2 and 308.3 for Lv3063 and Lv3064. The largest finite binary double-precision floating-point value is about 1.79769×10³⁰⁸. Its base-10 logarithm is about 308.25472. Use that threshold to decide which power of 10 would exceed the limit.\n\nThe game's scientific notation gets its coefficient and exponent directly from the logarithm. It can display values beyond the limit for expanding the whole number. If you're investigating small differences, check the precision of the stored logarithm along with [display rounding](article:power-analysis#learn).",
    "search": [
      "log domain",
      "overflow",
      "double precision",
      "floating point",
      "TOTAL DAMAGE",
      "addition",
      "largest finite value"
    ],
    "practice": {
      "cases": [
        "Lv3063",
        "Lv3064"
      ],
      "fields": [
        "Base-10 logarithm",
        "Scientific notation (J)",
        "Number itself fits as a finite value"
      ],
      "question": "Which goes over the double-precision limit when converted back to a number?",
      "choices": [
        "Lv3063 only",
        "Lv3064 only",
        "Both"
      ],
      "correct": 1,
      "hint": "The base-10 logarithm of the largest finite value is about 308.25472. Compare both logarithms with it.",
      "explanation": "The logarithm 308.2 for Lv3063 is within range. The 308.3 for Lv3064 exceeds the limit."
    },
    "sourceRevision": "d73fb36f79ac822ab75ca3a042d793e3d9d2ede11c3c49188b3af502bb6a3141"
  },
  {
    "id": "math-towers-intro",
    "title": "One word for a hundred zeros",
    "source": "Write 1 and then 100 zeros. Lose count once and you've written a different number. Even a number this long has a short name.\n\n## What is a googol? {#learn}\nA googol is 10¹⁰⁰, what you get by multiplying 1 by 10 a hundred times. Count the leading 1 and it has 101 digits. Use digit count to describe how long it is, and the exponent to show how large it is in a short space.\n\n## Look between Lv980 and Lv981 {#try}\n[Watch combat power reach a googol](lesson:math-towers-intro). At Lv980 combat power is still below 10¹⁰⁰. At Lv981, scientific notation shows 1.00×10¹⁰⁰ J. The Japanese Large Numbers field in the same result shows “1グーゴル J”, meaning one googol.\n\nAfter looking at the display, give the number of zeros and the total digit count separately. For example, 10³ is 1,000: three zeros and four digits. To try a shorter number, start by [reading one billion in different formats](article:power-intro#learn).",
    "search": [
      "googol",
      "10 to the 100th power",
      "large numbers",
      "Japanese Large Numbers",
      "101 digits",
      "combat power"
    ],
    "practice": {
      "cases": [
        "Lv980",
        "Lv981"
      ],
      "fields": [
        "Scientific notation (J)",
        "Japanese Large Numbers (J)",
        "Digits in the integer part"
      ],
      "question": "How many digits are in the integer part of Lv981 combat power?",
      "choices": [
        "100 digits",
        "101 digits",
        "102 digits"
      ],
      "correct": 1,
      "hint": "The exponent tells you the number of zeros. Count the leading 1 too.",
      "explanation": "A 1 and 100 zeros make 101 digits. That's one googol."
    },
    "sourceRevision": "8cbc84fca44a6d044b664263498a059159e3cf62dae37ca6f99da406da3edc9e"
  },
  {
    "id": "math-towers-use",
    "title": "Read an exponent tower from the top",
    "source": "Look at a tower of four 2s and decide where you'd start. With the same four 2s, moving the parentheses changes the result by a lot.\n\n## Move the parentheses and read the result {#try}\nIn [Compare two groupings](lesson:math-towers-use), check each result. Once you've worked out which one groups from the right, look at “2↑↑4”, the notation for a tower of four 2s.\n\nIn combat power arrow notation, you can see decimals such as 10↑2.3. The game uses this to represent combat power with a rounded real exponent. Read integer-height towers separately, even when the arrows look the same.\n\n## What changes if you group from the right? {#learn}\nIn 2^(2^(2^2)), start at the top with 2^2 = 4. Then 2^4 = 16. Last comes 2^16 = 65,536. Group from the left as ((2^2)^2)^2 and you get 256. The usual convention for a tower without parentheses is to group from the right.\n\nOne arrow means exponentiation, so 10↑100 is 10¹⁰⁰. Another large number with base 10, the googolplex, is 10^(10^100). Its exponent on the bottom 10 is a googol.",
    "search": [
      "exponent tower",
      "right associativity",
      "parentheses",
      "arrow notation",
      "googolplex",
      "powers"
    ],
    "practice": {
      "cases": [
        "Group from the left",
        "Group from the right"
      ],
      "fields": [
        "Result",
        "Tetration notation"
      ],
      "question": "What do you get when you group four stacked 2s from the right?",
      "choices": [
        "16",
        "256",
        "65,536"
      ],
      "correct": 2,
      "hint": "First, the rightmost 2² is 4. Use that 4 as the exponent for the next 2.",
      "explanation": "2^(2^(2²)) = 2¹⁶ = 65,536. Grouping from the left gives 256."
    },
    "sourceRevision": "4ae74476127b06e7768c758c60f983e834a6eb764af3456d004b067d0d2b9c39"
  },
  {
    "id": "math-towers-analysis",
    "title": "One storey higher: how many digits?",
    "source": "2↑↑4 is 65,536. Add another storey and 65,536 becomes the exponent. Before trying to write out the whole number, work out how many digits it would take.\n\n## Add a new base underneath {#learn}\nDefine integer-height tetration for an integer base b of at least 2. At height 0, T(0)=1. Adding a storey gives T(n+1)=b^(T(n)). For base 2, heights 3, 4 and 5 give 16, 65,536 and 2^65,536. With another arrow, 2↑↑↑3=2↑↑(2↑↑2)=65,536. And 2↑↑↑4=2↑↑65536. You can work with that last expression without writing out the number.\n\nThe base-10 logarithm of 2^65,536 is 65,536×log₁₀(2), about 19,728.3018. For a positive integer, drop the fractional part of the base-10 logarithm and add 1 to get the digit count, so it has 19,729 digits.\n\n## Integer heights and fractional heights {#try}\n[Check the digit count at height 5](lesson:math-towers-analysis) shows height 5 using the logarithm. Now look at combat power 100, displayed as “2↑↑3.45”. 100 lies between heights 3 and 4. The game finds this fractional height by interpolation.\n\nThe game connects height 0 to 1 using T(r)=1+r and extends higher with T(h+1)=2^(T(h)). Trace that backward to find a height for a given number. At 0.5, the value is 1.5. Change the initial curve to 1+r² and the integer heights still agree, but the value at 0.5 becomes 1.25. Defining integer heights and filling in fractional heights are separate choices.",
    "search": [
      "tetration",
      "Knuth arrows",
      "hyperoperations",
      "exponent tower",
      "super-logarithm",
      "recursion",
      "digit count",
      "interpolation"
    ],
    "practice": {
      "cases": [
        "100",
        "2↑↑5"
      ],
      "fields": [
        "Tetration notation",
        "Base-10 logarithm",
        "Decimal digit count"
      ],
      "question": "How many digits do you need to write 2↑↑5 as a decimal integer?",
      "choices": [
        "19,728 digits",
        "19,729 digits",
        "65,536 digits"
      ],
      "correct": 1,
      "hint": "2↑↑5 is 2 to the power of 65,536. Add 1 to the integer part of the base-10 logarithm.",
      "explanation": "65,536×log₁₀(2) ≈ 19,728.30, so the digit count is 19,729."
    },
    "sourceRevision": "eb6179104f5e30f9bcdb58375e11cce438c8abf499b916f6ca5883e6f0421330"
  },
  {
    "id": "math-chance-intro",
    "title": "Same draw rules, same outcome every time?",
    "source": "Draw 16 times with the same candidates and rules. If you do it again with another seed, will you get the same number of hits? With 16 draws, you can count and compare on the spot.\n\n## Compare two small sets of draws {#try}\nIn [Draw 16 times with each seed](lesson:math-chance-intro), compare seeds 27 and 28 without changing the weights. One gives 9 recipes, the other 14. The candidates and rules are the same. The seed changes the sequence of numbers used for the draws.\n\nTo reproduce the result, choose the same seed again. When you [regenerate a maze from a seed](article:maze-intro#learn), also keep the starting value and generation settings the same.\n\n## Which result is more likely? {#learn}\nThis exercise groups terrain choices as generators and recipes and gives them weights 2 and 6. Recipes get 6 of the total weight of 8. The chance of drawing a recipe once is 6÷8, or 75%.\n\nThat percentage describes a single draw. Draw 16 times and count to see how often it actually comes up. Set a group's weight to 0 to take it out of the draw.",
    "search": [
      "probability",
      "proportion",
      "random draw",
      "random numbers",
      "weight",
      "seed",
      "recipe"
    ],
    "practice": {
      "cases": [
        "Seed 27",
        "Seed 28"
      ],
      "fields": [
        "Trials",
        "Generator 1",
        "Generator 2",
        "Recipe",
        "Theoretical recipe probability (%)"
      ],
      "question": "Which seed drew the recipe more often in these 16 draws?",
      "choices": [
        "Seed 27",
        "Seed 28",
        "The same count"
      ],
      "correct": 1,
      "hint": "Both use the same weights. Look at the recipe counts alone.",
      "explanation": "Seed 27 gave 9 and seed 28 gave 14. With the same probability, the actual counts can still vary."
    },
    "sourceRevision": "285aef56269b0af97c492b194fe14ab3e521afc4f75093f1237fb4ed444edfdc"
  },
  {
    "id": "math-chance-use",
    "title": "How do the weights share out the odds?",
    "source": "There are two generators and one recipe. Three candidates might make you expect a recipe once in three draws. This draw chooses the group first.\n\n## Separate the group from its candidates {#learn}\nWith a generator weight of 2 and a recipe weight of 6, generators as a group get 2÷8 or 25%, and the recipe gets 6÷8 or 75%. Split the 25% between the two generators and each gets 12.5%. With weights 4 to 4, each generator gets 25% and the recipe gets 50%.\n\nGive the draw a score. Let the two generators be worth 0 and 1 points and the recipe 6 points. With weights 2 to 6, the expected value is 0×0.125 + 1×0.125 + 6×0.75 = 4.625 points. That tells you what the average approaches over many draws. Any single draw scores 0, 1 or 6.\n\n## Change the weights alone {#try}\nIn [Draw with two sets of weights](lesson:math-chance-use), try weights 2 to 6 and 4 to 4 with the same candidates and seed. Calculate a recipe's probability first, then compare the fractions you actually drew. With [Free Play weights](article:free-play#generation) you can also set candidates individually.\n\nTo describe how much you usually get, you can use a mean or a median. If five records are 0, 1, 1, 2 and 12, the mean is 3.2 and the median, in the middle of the sorted list, is 1. The mean helps you look at overall returns including the big draw. The median answers what the middle draw was.",
    "search": [
      "weighted draw",
      "conditional probability",
      "probability",
      "expected value",
      "mean",
      "median",
      "generator",
      "recipe"
    ],
    "practice": {
      "cases": [
        "Weights 2 to 6",
        "Weights 4 to 4"
      ],
      "fields": [
        "Trials",
        "Generator 1",
        "Generator 2",
        "Recipe",
        "Theoretical recipe probability (%)"
      ],
      "question": "The generator weight is 2 and the recipe weight is 6. What is the theoretical probability of a recipe?",
      "choices": [
        "25%",
        "50%",
        "75%"
      ],
      "correct": 2,
      "hint": "Add the weights, then divide the recipe weight by the total.",
      "explanation": "6÷(2+6)=0.75, so the theoretical recipe probability is 75%."
    },
    "sourceRevision": "b8d76a4d70f79638e30890e03fe658dfd10a134c9e7ad876a1f156d5445fb0fa"
  },
  {
    "id": "math-chance-analysis",
    "title": "How many hits should you get in 128 draws?",
    "source": "Draw 128 times with the same weights and one seed gives 90 recipes while another gives 101. To compare with the calculated 96, it helps to know both the mean and how far the count tends to spread.\n\n## Estimate counts with a binomial distribution {#learn}\nAssume each draw has the same probability p of success and draws are independent. Let I be 1 on success and 0 otherwise. Its mean is p and its variance is p(1−p). Since I² equals I, you can calculate the variance as p−p². The number of successes K in n draws is the sum of these I values. Independence lets the variances add, giving a binomial distribution with mean np and variance np(1−p).\n\nCall a recipe a success and use p=0.75 and n=128. The mean is 96 and the variance is 24. Standard deviation is the square root of variance, or around 4.90 draws. “Success” just labels the result you're counting and says nothing about which outcome is preferable.\n\n## Keep the conditions and change only the length {#try}\nIn [Compare 16 and 128 draws](lesson:math-chance-analysis), try seeds 27 and 28. With the same seed, the 16 draws are the start of the 128-draw sequence. Calculate the theoretical mean for weights 2 to 6 and look at how far the displayed counts are from it.\n\nThe game uses pseudorandom numbers determined by a seed. Independence in the ideal model and variation from observing two seeds are different kinds of evidence. Record why you picked each seed and how many trials you ran to make it easier to consider why the numbers differed.",
    "search": [
      "binomial distribution",
      "expected value",
      "standard deviation",
      "variance",
      "pseudorandom numbers",
      "trial count",
      "observed results"
    ],
    "practice": {
      "cases": [
        "Seed 27, 16 draws",
        "Seed 27, 128 draws",
        "Seed 28, 128 draws"
      ],
      "fields": [
        "Trials",
        "Generator 1",
        "Generator 2",
        "Recipe",
        "Theoretical recipe probability (%)"
      ],
      "question": "If the recipe probability is 75%, what's the theoretical expected count in 128 draws?",
      "choices": [
        "90 draws",
        "96 draws",
        "101 draws"
      ],
      "correct": 1,
      "hint": "Express the single-draw probability as a decimal and multiply by 128.",
      "explanation": "128×0.75=96. The counts 90 and 101 were observed with the two seeds."
    },
    "sourceRevision": "af893700df14d4b124695cb04a7fcd3f3dcb5da79086440adf4261c7d5d02ede"
  },
  {
    "id": "math-combinations-intro",
    "title": "Three modifiers make the dungeon's level",
    "source": "In BlockDim, choose a dimension and combine three blocks. Swapping just one block can change the dungeon's level, so you can predict where the numbers will land before you leave.\n\n## Add modifiers to the base level {#learn}\nPractice Dimension A has a base level of 1. With modifiers 20, 10 and 18 and NESTED at 1, 1+20+10+18 gives Lv49. Swap 10 for 12 in the middle and the total rises by 2, to Lv51.\n\nNESTED starts at 1, and every increment adds 2,600. Set NESTED to 2 for that same combination to get Lv2,651. If the base and modifiers add up to less than 1, the level is set to Lv1.\n\n## Change only the middle block {#try}\nIn [Change one block modifier](lesson:math-combinations-intro), compare 10 and 12 in the middle while keeping the dimension and both end blocks fixed. Leave NESTED at 1 and check the level after choosing 12.\n\nIn [BlockDim combinations](article:block-dim#dimensions), swapping blocks can also change depth and terrain. Watch the level first to make it easier to see which modifier affected it.",
    "search": [
      "BlockDim",
      "combination",
      "modifier",
      "dimension",
      "base level",
      "NESTED"
    ],
    "practice": {
      "cases": [
        "Middle modifier 10",
        "Middle modifier 12"
      ],
      "fields": [
        "Level with NESTED 1",
        "Level with NESTED 2"
      ],
      "question": "With NESTED at 1, what level do you get by changing the middle modifier to 12?",
      "choices": [
        "Lv49",
        "Lv51",
        "Lv2,651"
      ],
      "correct": 1,
      "hint": "To Dimension A's base level of 1, add the modifiers 20, 12 and 18.",
      "explanation": "1+20+12+18=51. With NESTED 2, you add another 2,600."
    },
    "sourceRevision": "2b2efa130501f5137cf2faadf038020f3be99a833142a962d26f676aa67e29d0"
  },
  {
    "id": "math-combinations-use",
    "title": "Count how many choices you can make",
    "source": "Three options in the first slot, two in the middle and three in the last. Before writing them all out, fix your first pick and count how many ways you can fill the rest.\n\n## Each pick branches into more choices {#learn}\nHold the first choice fixed. Each of the 2 middle choices has 3 choices at the end, for 2×3=6 ways. Take all three first choices and you get 3×6=18. When every choice leaves the same number of ways to continue, multiply the number of options in each slot.\n\nThe first slot in the exercise has two blocks with a level modifier of 20. They're different blocks, so they count as two ways to choose. If you're counting distinct resulting levels, both may give the same number.\n\n## Count the choices and the results separately {#try}\nIn [Count combinations from three slots](lesson:math-combinations-use), check how many candidates each slot has. How many ways can you pick one from each slot? To count distinct levels, treat identical results as one.\n\nMazes also call for different ways of counting. Two points 3 units apart horizontally and 4 vertically have a straight-line distance of 5 by the Pythagorean theorem. Walking up, down, left or right on a grid without walls takes 3+4, or 7 steps. Walls also affect [shortest distances in a maze](article:maze-use#learn). For sword reach, check distance, walls and the angle, up to 60 degrees on either side of straight ahead.",
    "search": [
      "principle of multiplication",
      "Cartesian product",
      "combinations",
      "candidate count",
      "Pythagorean theorem",
      "distance",
      "angle",
      "BlockDim"
    ],
    "practice": {
      "cases": [
        "Count options in three slots"
      ],
      "fields": [
        "First-slot options",
        "Second-slot options",
        "Third-slot options",
        "Combination count"
      ],
      "question": "How many ways can you choose one option from each of the three slots?",
      "choices": [
        "8 ways",
        "12 ways",
        "18 ways"
      ],
      "correct": 2,
      "hint": "Count the two blocks with a modifier of 20 as separate candidates.",
      "explanation": "Each first-slot option has 2×3 ways to continue, so there are 3×2×3=18 ways."
    },
    "sourceRevision": "1e399a854fbbe229e5215fe594af39fda52c4a940815b34278692620dc6d8c1c"
  },
  {
    "id": "math-combinations-analysis",
    "title": "Find the closest combination to Lv50",
    "source": "The target is Lv50. In practice Dimension A, Lv49 and Lv51 are the closest options. Both are equally close when you count the number of levels between each and the target.\n\n## Sort the two-slot sums first {#learn}\nThe game's current-level matching uses your current level to choose NESTED and a dimension band first. Within that band, it subtracts the dimension's base level and the NESTED bonus from the target. The remainder is the target for the three modifiers.\n\nNext, sort the sums of the second and third modifiers. Imagine subtracting the first modifier and finding that the remaining target falls between two sorted sums. Compare the two immediate neighbors to find the smallest gap. At either end of the list, you only need to check one side. Repeat for each first-slot candidate to find the minimum gap without listing every three-modifier sum.\n\nIn practice, the distinct second-plus-third sums are 18, 20, 28, 30 and 32. From target Lv50, subtract base level 1 and first modifier 20, leaving 29, so check 28 and 30. Binary search halves the range at each midpoint check so you can quickly find the entries before and after the insertion point.\n\n## Ties and solutions outside the selected band {#try}\nTry target Lv50 in [Find the smallest gap in a fixed dimension](lesson:math-combinations-analysis). Of the 18 practice combinations, none gives Lv50, 2 give Lv49 and 4 give Lv51. Changing the draw value can change the selected level. Both have an absolute gap of 1. The game weights the draw by the number of ways to get each set of modifiers.\n\nFor another practice catalog, suppose dimensions A and B have base levels 1 and 101 and the only modifiers are −1, 0 and 0. With target Lv100 and A selected, the minimum of 1 gives Lv1. Select B by hand and the result is Lv100. Read the match as the result of a search in the dimension fixed at the start.",
    "search": [
      "constrained optimization",
      "binary search",
      "pair sum",
      "absolute difference",
      "current-level matching",
      "ties",
      "BlockDim"
    ],
    "practice": {
      "cases": [
        "Draw value 0",
        "Draw value 0.75"
      ],
      "fields": [
        "Selected level",
        "Difference from the target",
        "Absolute difference"
      ],
      "question": "In the fixed dimension, what is the smallest absolute difference from target Lv50?",
      "choices": [
        "0",
        "1",
        "2"
      ],
      "correct": 1,
      "hint": "Count how many levels away the result is, whether above or below the target.",
      "explanation": "Lv49 and Lv51 are each 1 level away. This dimension has no Lv50 combination."
    },
    "sourceRevision": "59b8a057cac7617d0c8bc58232ab7c9d9f22bfa8157519afe38ff6ccd2d2676e"
  },
  {
    "id": "audio-wave-intro",
    "title": "Count the waves to see the pitch",
    "source": "## Two sounds of the same length {#try}\n\nTurn your device volume down before listening. If a sound feels uncomfortable, stop playback. You can also compare the waveforms in silence.\n\nHere are two sounds of the same length, one low and one high. In which wave are the crests closer together? Start by comparing the same stretch of each waveform.\n\n[Compare the two waves](lesson:audio-wave-intro)\n\n## How many times does it repeat in a second? {#learn}\n\nPluck a rubber band and it vibrates back and forth around its resting position. Vibrations from an instrument or a speaker can travel through the air to your ears. Frequency tells you how many times a vibration repeats per second. It is measured in hertz (Hz).\n\nThe lower tone here is 500 Hz and the higher tone is 1,000 Hz. The higher one goes through twice as many cycles in the same time. A doubling of frequency is an octave. How far the wave rises from its center is its amplitude, which can change independently of how fast it repeats.",
    "search": [
      "pitch",
      "frequency",
      "hertz",
      "vibration",
      "octave",
      "sine wave"
    ],
    "practice": {
      "cases": [
        "500 Hz",
        "1,000 Hz"
      ],
      "fields": [
        "Frequency (Hz)",
        "Period (ms)",
        "Waveform (amplitude −0.12 to +0.12)"
      ]
    },
    "sourceRevision": "38b0440218c5c595acea703c15090275595f50cd4050489c35ebee5b26f39866"
  },
  {
    "id": "audio-wave-use",
    "title": "Same note, different instrument",
    "source": "## When waves share a note {#learn}\n\nA flute and a string instrument can play the same note and still sound different. One clue to their timbre is which frequencies are present and how much of each one you hear.\n\nTake a 500 Hz wave and add waves at 1,000 Hz and 1,500 Hz. The fundamental frequency is 500 Hz. The other two are harmonics at twice and three times that frequency. The combined wave still repeats over the period of the 500 Hz wave. Timbre also depends on how the sound starts and changes over time.\n\nDigital audio stores values measured at regular intervals. Sampling decides when to measure the wave. Quantization rounds the measured height to a value you can store.\n\n## Keep 500 Hz and change the sound {#try}\n\nIf you plan to listen, lower your device volume first. If you are comparing graphs, look at 500 Hz and then the other two frequencies. With the harmonics added, what happened to the clue you use for pitch? What happened to the shape of the wave? The overall strength of the signal can change too. Which version you prefer is up to you.\n\n[Compare a wave with and without harmonics](lesson:audio-wave-use)  \n[Measure the strength at each frequency](article:eq-analysis#learn)",
    "search": [
      "harmonics",
      "fundamental frequency",
      "timbre",
      "spectrum",
      "sampling",
      "quantization"
    ],
    "practice": {
      "cases": [
        "Fundamental wave",
        "Wave with added harmonics"
      ],
      "fields": [
        "Fundamental frequency (Hz)",
        "Amplitude at 500 Hz",
        "Amplitude at 1,000 Hz",
        "Amplitude at 1,500 Hz",
        "Waveform (amplitude −0.12 to +0.12)"
      ],
      "question": "What stayed the same when harmonics were added to the original wave?",
      "choices": [
        "Fundamental frequency",
        "All frequency components",
        "Waveform shape"
      ],
      "correct": 0,
      "hint": "Check the value at 500 Hz, then compare 1,000 Hz and 1,500 Hz.",
      "explanation": "Both waves have a fundamental frequency of 500 Hz. Adding harmonics changes the shape of the wave."
    },
    "sourceRevision": "b41b1ae8a8d00e01b51a015af789fb5a1d2a936c293ad174c5889c95605ebca4"
  },
  {
    "id": "audio-wave-analysis",
    "title": "Can you recover the original pitch from the samples?",
    "source": "## Flip the sign and the sample points line up {#try}\n\nSample a 30 kHz sine wave at 48 kHz and the samples seem to come from a different frequency. Compare the 30 kHz and 18 kHz plots over the same stretch of time. The curves show the sine waves and the dots show the samples. At each sample time, the dots mirror each other across the horizontal axis. This experiment is silent.\n\n[Investigate the aliased wave](lesson:audio-wave-analysis)\n\n## What 48,000 readings a second can miss {#learn}\n\nAt 48,000 samples per second, sample n is taken at n/48000 seconds. Since 30,000 = 48,000−18,000, sin(2π×30000n/48000) can be written as sin(2πn−2π×18000n/48000). For integer n, that equals −sin(2π×18000n/48000). If you measure amplitude magnitude, both show a component at 18 kHz.\n\nWhen samples make a continuous wave appear to have a different frequency, that is aliasing, sometimes called frequency folding. The Nyquist frequency is half the sample rate, or 24 kHz here. In recording, a filter attenuates components above the limit before sampling. This limit comes from the measurement process. Human hearing has its own limits.",
    "search": [
      "frequency folding",
      "aliasing",
      "Nyquist frequency",
      "sample rate",
      "Fourier",
      "30 kHz",
      "18 kHz"
    ],
    "practice": {
      "cases": [
        "Sample 30 kHz",
        "Compare with the 18 kHz wave"
      ],
      "fields": [
        "Frequency visible in the samples (Hz)",
        "Maximum difference after reversing the sign",
        "Sine wave and sample points"
      ],
      "question": "At a sample rate of 48 kHz, what frequency does 30 kHz alias to?",
      "choices": [
        "6 kHz",
        "18 kHz",
        "24 kHz"
      ],
      "correct": 1,
      "hint": "Write 30,000 as 48,000−18,000 and see what remains at the sample times.",
      "explanation": "The 30 kHz samples match those of an 18 kHz sine wave with its sign reversed."
    },
    "sourceRevision": "81d9641fddbe86b8478ba50c8d5d78a268364e55cbf8fbba33ad1bae7a6182bb"
  },
  {
    "id": "audio-level-intro",
    "title": "What happens when the wave gets taller?",
    "source": "## Compare two levels {#try}\n\nTurn your device volume down before listening. If a sound bothers you, stop playback. The waveforms and numbers are enough to do the comparison in silence.\n\nHere are two short sounds at the same pitch, both 1,000 Hz. Compare the plots on the same scale. The crests arrive at the same times, but one wave reaches higher.\n\n[See the difference in the waveforms](lesson:audio-level-intro)\n\n## From wave height to volume {#learn}\n\nAmplitude is how far a wave moves away from its center. These sounds have amplitudes of 0.05 and 0.10. The second signal is stronger. When the frequency is the same, you may be able to hear a difference in how loud the sounds seem.\n\nTo turn down just the music, use the volume control in the Music Player. To lower other sounds too, such as adventure sound effects, use Master volume in Settings. [Music Player controls](article:music#player) · [Game audio settings](article:settings#options)",
    "search": [
      "volume",
      "amplitude",
      "waveform",
      "signal level",
      "master volume",
      "peak"
    ],
    "practice": {
      "cases": [
        "Amplitude 0.05",
        "Amplitude 0.10"
      ],
      "fields": [
        "Frequency (Hz)",
        "Maximum waveform amplitude",
        "Waveform (amplitude −0.12 to +0.12)"
      ]
    },
    "sourceRevision": "65b2ca6a4398c3dc2e176cfcdb36c44f6f5dba31ca52335cf01c8464f0b0c20e"
  },
  {
    "id": "audio-level-use",
    "title": "How much louder is twice the amplitude?",
    "source": "## Compare two versions of the same wave {#try}\n\nTake a 1,000 Hz tone. Use amplitude 0.05 as the reference and compare it with 0.10. Read the wave at the highest point of its crest and work out the ratio. To listen as well, lower your device volume first.\n\n[Measure the ratio of two amplitudes](lesson:audio-level-use)\n\n## Where 6 dB and 3 dB come from {#learn}\n\nA ratio in decibels (dB) needs a reference and a quantity to compare. The amplitude ratio here is 0.10 ÷ 0.05 = 2, so the difference is 20 × log₁₀(2) ≈ 6.02 dB. A positive result means the amplitude is above the reference.\n\nFor sound waves of the same shape traveling through the same medium, sound intensity is proportional to the square of the pressure amplitude. Twice the amplitude gives four times the intensity, and 10 × log₁₀(4) ≈ 6.02 dB. If you double the intensity itself, 10 × log₁₀(2) ≈ 3.01 dB.\n\nWhen you pause an adventure, settings for standard BGM and User Music let you turn the sound down or stop playback. Check whether the music is still audible and whether its playback position keeps advancing. [Volume and pause settings](article:settings#options)",
    "search": [
      "decibel",
      "dB",
      "amplitude ratio",
      "intensity ratio",
      "peak",
      "attenuation"
    ],
    "practice": {
      "cases": [
        "Amplitude 0.05",
        "Amplitude 0.10"
      ],
      "fields": [
        "Original signal amplitude",
        "Change from reference (dB)",
        "Waveform (amplitude −0.12 to +0.12)"
      ],
      "question": "With amplitude 0.05 as the reference, about how many dB higher is 0.10?",
      "choices": [
        "+3.01 dB",
        "+6.02 dB",
        "−6.02 dB"
      ],
      "correct": 1,
      "hint": "Find the amplitude ratio and multiply its base-10 logarithm by 20.",
      "explanation": "The amplitude ratio is 2, so 20 × log₁₀(2) ≈ 6.02 dB."
    },
    "sourceRevision": "dff10d92453ce53261e1b684805522a33f3686262f0c70364be22fd361d12820"
  },
  {
    "id": "audio-level-analysis",
    "title": "Can a digital meter tell you the sound pressure at your ear?",
    "source": "## Different dB scales measure different things {#learn}\n\nThe sample peak is the largest absolute sample value. A peak of 0.10 relative to amplitude 1 gives 20 × log₁₀(0.10) = −20 dBFS. The reference for dBFS is the maximum amplitude defined for the digital signal, called full scale. Sound pressure at the ear can be measured in dB SPL, which uses a reference of 20 µPa in air. LUFS measures the loudness of digital audio with defined frequency weightings and measurement intervals.\n\nPlay the same digital signal on different equipment or change the volume and the sound pressure at your ear can change. To estimate it from the digital signal, you need to know the playback equipment and where you are measuring, among other details.\n\n## Look at the wave with a flat top {#try}\n\nIn this illustration, a wave with amplitude 0.12 is held within ±0.10. Compare the original wave with the one that has a flattened crest. Where did the values change? This is clipping. Changing the shape also introduces frequency components that were absent from the original wave. You can inspect the waveform in silence.\n\n[Investigate waveform limits and units](lesson:audio-level-analysis)  \n[Peaks between samples](article:audio-dynamics-analysis#learn)",
    "search": [
      "dBFS",
      "dB SPL",
      "LUFS",
      "clipping",
      "sound pressure",
      "loudness",
      "peak"
    ],
    "practice": {
      "cases": [
        "Original waveform",
        "Illustration clipped at ±0.10"
      ],
      "fields": [
        "Peak amplitude of the waveform",
        "Sample peak (dBFS)",
        "Waveform (amplitude −0.12 to +0.12)"
      ],
      "question": "Can you work out the dB SPL at your ear from a waveform reading of −20 dBFS alone?",
      "choices": [
        "You need the playback equipment and measurement position, among other details",
        "It is always −20 dB SPL",
        "It is always 20 dB SPL"
      ],
      "correct": 0,
      "hint": "What happens when you change the device volume while playing the same digital signal?",
      "explanation": "The dBFS reference is the digital full-scale amplitude. Sound pressure depends on the playback equipment, volume, and measurement position."
    },
    "sourceRevision": "0ad2c0de41c3fdcda18f0813967eb63d6cd83789fd6cd01810d6b0f4ee0472b3"
  },
  {
    "id": "audio-deesser-intro",
    "title": "Catch the moment a high sound jumps out",
    "source": "## Find the burst of high frequencies {#try}\n\nTurn your device volume down before playing the sound. Stop whenever something feels uncomfortable. You can also compare the numbers for the high-frequency component in silence.\n\nA low tone continues while a short high tone comes in over it. Switch the processing on and off and look for where the difference appears. Compare the two components and you will see that the low tone is still there.\n\n[Compare the high tone before and after processing](lesson:audio-deesser-intro)\n\n## Soften the sharp S in a voice {#learn}\n\nSometimes an S or SH sound jumps out of a vocal. These sounds are called sibilants. A de-esser reduces a selected high-frequency band when it stands out. This short synthetic example lets you hear or see a high tone emerge against a low one.\n\nOpen De-esser from Sound Quality in the Music Player. If only one moment sounds too sharp, check which frequency band stands out and when it happens before turning down the whole track. [Sound quality in the Music Player](article:music#effects)",
    "search": [
      "de-esser",
      "sibilance",
      "s sounds",
      "high frequency",
      "listening",
      "frequency band"
    ],
    "practice": {
      "cases": [
        "No processing",
        "With de-esser"
      ],
      "fields": [
        "Change at 650 Hz (dB)",
        "Change at 6,500 Hz (dB)"
      ]
    },
    "sourceRevision": "311acebfaf52fe6fcc2876f9efc529dfb225942999c87b8beea1f795eb2fee9e"
  },
  {
    "id": "audio-deesser-use",
    "title": "Soften the high band only when it stands out",
    "source": "## Decide when processing should kick in {#learn}\n\nIf a frequency band sounds too strong throughout a track, you can turn it down with EQ. If it jumps out at just a few moments, a de-esser can respond when energy in that band rises.\n\nAfter choosing a detection frequency, set the threshold that tells the effect when to act and the limit on how much it can reduce the band. A lower threshold makes it respond to quieter sounds. A lower Mix blends in more of the original sound. A track may need bright sounds in some places, so how much reduction works best depends on the track.\n\n## See whether the low tone stays put {#try}\n\nIf you want to listen, turn down your device volume first. The practice sound mixes a 650 Hz tone with two 6,500 Hz bursts of different lengths. Leave the de-esser on and change only the threshold, from −27 dB to −20 dB. The readings show the change from the unprocessed signal during the longer burst. Check what happens to both the high and low components. Listen if you want to decide which setting sounds better to you.\n\n[Check how the chosen band changes](lesson:audio-deesser-use)  \n[Compare EQ bandwidths](article:eq-use#learn)",
    "search": [
      "de-esser",
      "EQ",
      "frequency band",
      "threshold",
      "maximum reduction",
      "mix"
    ],
    "practice": {
      "cases": [
        "Threshold −27 dB",
        "Threshold −20 dB"
      ],
      "fields": [
        "Change at 650 Hz (dB)",
        "Change at 6,500 Hz (dB)"
      ],
      "question": "Which threshold reduced the 6,500 Hz component more?",
      "choices": [
        "Threshold −27 dB",
        "Threshold −20 dB",
        "Both were the same"
      ],
      "correct": 0,
      "hint": "Look for the more negative change at 6,500 Hz.",
      "explanation": "At −27 dB, the 6,500 Hz component fell by about 6 dB. At −20 dB, it fell by about 2.55 dB. The 650 Hz component changed by about 0.01 dB or less in both cases."
    },
    "sourceRevision": "a17a1f432f56f6bab8e633588c8061d694533cfe0af60bf8be1120bfbff142fc"
  },
  {
    "id": "audio-deesser-analysis",
    "title": "Why a shorter high tone is reduced less",
    "source": "## From detection to gain reduction {#learn}\n\nThe game's de-esser first isolates the target band and tracks its strength over time. This smoothed level is the envelope. Once the detected level crosses the threshold, the requested reduction grows by the amount over the threshold × (1−1/ratio), up to the reduction limit. For a detected level of −16 dB, a threshold of −27 dB, a ratio of 4:1 and a 6 dB limit, 11 × (1−1/4) = 8.25 dB, so the requested reduction is capped at 6 dB.\n\nReduction increases over the attack time. When the detected level drops, the effect eases off over the release time. The game's dynamic de-esser adjusts a peaking EQ near the target band. Other designs can reduce the whole signal when it triggers or split the signal into bands and reduce one of them. On devices without dynamic processing support, the game falls back to a static band adjustment.\n\n## Compare a long high tone and a short one {#try}\n\nBoth samples mix a 650 Hz low tone with a 6,500 Hz high tone of the same peak amplitude. The 300 ms high tone begins 450 ms into its sample and fades in and out over 10 ms each. The 10 ms high tone begins at 960 ms and fades in and out over 2 ms each. Select either duration to measure the amplitude before and after processing and see the change without playing sound.\n\nTo listen, turn down your device volume first, then compare “Play before processing” and “Play after processing”. Select “Stop” at any time. Processing reduces the long high tone by about 6 dB and the short one on its own by about 0.41 dB. The difference is hard to hear in such a short sound, so check the 6,500 Hz reading as well. A short tone immediately after a long one can be reduced more if the effect has yet to release fully.\n\n[Measure and listen at two durations](lesson:audio-deesser-analysis)",
    "search": [
      "envelope",
      "attack",
      "release",
      "ratio",
      "Range",
      "gain reduction",
      "split-band processing"
    ],
    "practice": {
      "cases": [
        "300 ms high tone",
        "10 ms high tone"
      ],
      "fields": [
        "Amplitude before processing",
        "Amplitude after processing",
        "Change at 6,500 Hz (dB)"
      ],
      "question": "Starting fresh with no reduction left over, which tone is reduced more?",
      "choices": [
        "300 ms high tone",
        "10 ms high tone",
        "Both are reduced equally"
      ],
      "correct": 0,
      "hint": "Attack is the time it takes for reduction to build. Compare the change at 6,500 Hz in the two results.",
      "explanation": "The longer tone gives the effect time to approach the reduction limit. The shorter tone ends sooner."
    },
    "sourceRevision": "48c8a2c9eacc1dea50b8442016c2f143c365df30f10214689a7f31093b5be368"
  },
  {
    "id": "audio-dynamics-intro",
    "title": "Is the volume jump between tracks or in the middle of one?",
    "source": "## Listen for three kinds of change {#learn}\n\nOne track is quiet, then the next one comes in much louder. To even out differences between tracks, track-based loudness correction measures each track as a whole and assigns it a single gain adjustment.\n\nIf one track has both quiet and loud sections, the real-time leveler can adjust the gain as it plays. A limiter helps keep brief peaks within a set ceiling. When you are choosing a tool, start by noticing when the sound gets loud.\n\nA compressor slows the rise in level above a threshold. In a simple example with a 4:1 ratio, 4 dB above the threshold at the input becomes 1 dB above it at the output. When you turn on the game's limiter, it uses a Web Audio compressor together with the game's own peak protection. The playback leveler adjusts the level separately over time. Both are optional settings.\n\n## Notice where the level changes {#try}\n\nThe exercise measures peaks in silence. Select each case and compare its two readings. You'll see the contrast between clips, between the first and second halves of one signal, and before and after processing a brief peak.\n\n[Compare three kinds of volume difference](lesson:audio-dynamics-intro)  \n[Where to find the sound settings](article:music#effects)",
    "search": [
      "loudness correction",
      "leveler",
      "limiter",
      "track change",
      "peak",
      "dynamics",
      "compressor",
      "compression",
      "threshold",
      "compression ratio"
    ],
    "practice": {
      "cases": [
        "Difference between tracks",
        "First and second halves of a track",
        "Brief peak"
      ],
      "fields": [
        "Reference peak",
        "Comparison peak"
      ]
    },
    "sourceRevision": "3543cc09ff51374958d35dd841f63f7200d553952c2bcabe962a5ed49e44bd99"
  },
  {
    "id": "audio-dynamics-use",
    "title": "One gain for the whole track, or gain that changes as it plays?",
    "source": "## Compare the first and second halves {#try}\n\nBoth measurements use the same three-second, 1 kHz sine wave. Its amplitude rises from 0.025 to 0.10 halfway through. Select Fixed track-based correction and Real-time leveler in turn and compare the displayed gains for the first and second halves.\n\n[Compare how the two adjustments behave](lesson:audio-dynamics-use)\n\n## When each adjustment gets its value {#learn}\n\nTrack-based loudness correction sets the gain from the loudness of the entire track. As long as the analysis and settings stay the same, that gain stays fixed throughout playback. Tracks that cannot be analyzed and silent tracks receive no boost based on analysis.\n\nThe real-time leveler changes gain in response to measurements during playback. When the signal drops below the gate threshold, the target adjustment heads toward 0 dB. Follow the gain through both halves of the clip. For a track that ought to start softly, you might prefer the option that changes less.",
    "search": [
      "fixed gain",
      "integrated LUFS",
      "loudness normalization",
      "leveler",
      "gate",
      "silence"
    ],
    "practice": {
      "cases": [
        "Fixed track-based correction",
        "Real-time leveler"
      ],
      "fields": [
        "Gain in first half (dB)",
        "Gain in second half (dB)"
      ],
      "question": "Which applies the same adjustment to the first and second halves of the same clip?",
      "choices": [
        "Track-based loudness correction",
        "Real-time leveler",
        "Always both"
      ],
      "correct": 0,
      "hint": "One uses the analysis of the entire track. The other follows the signal as it plays.",
      "explanation": "Fixed correction stays the same throughout the track when the analysis and settings are unchanged. The leveler changes with the signal."
    },
    "sourceRevision": "384757afca690b7d952c75926daaaa96748ed03751d5e7a418a8d9ea95a83c72"
  },
  {
    "id": "audio-dynamics-analysis",
    "title": "The peak that hides between samples",
    "source": "## Sample a 12 kHz sine wave {#learn}\n\nSampling 12 kHz at 48 kHz gives four points per cycle. Shift the starting phase by π/4 and the absolute value at each point is 1/√2 times the original amplitude. At amplitude 0.08, the ideal continuous wave peaks at about −21.94 dB relative to 1. The highest sample magnitude is about −24.95 dBFS. The continuous wave crests between samples.\n\nTrue peak estimates the peak by approximating the continuous waveform. The game's analysis measured about −21.94 dBTP for this synthetic example. The game's final limiter is checked against the actual output samples. Keep those two kinds of peak in mind when comparing their limits.\n\n## Compare two peaks in silence {#try}\n\nFor the same 12 kHz sine wave, compare the sample peak (dBFS) with the estimated true peak (dBTP).\n\n[Compare the sample peak and estimated true peak](lesson:audio-dynamics-analysis)\n\nHere's a worked example of track-based correction. If the target is −18 LUFS and the track measures −24 LUFS, a boost of +6 dB would reach the target. With an estimated peak of −4 dBTP and a ceiling of −1 dBTP, the peak allows a boost of only +3 dB. Compare those values with the configured maximum boost of +12 dB. Take the smallest of the three, +3 dB.\n\nIn the playback chain, track-based correction comes before EQ, de-esser, leveler, and limiter. To account for later processing or device volume, measure each stage separately. Broadcast loudness standards also define their units and measurement methods. The game's analysis supports mono and stereo, and its default correction target is −18 LUFS.",
    "search": [
      "true peak",
      "dBTP",
      "dBFS",
      "limiter",
      "attack",
      "loudness",
      "interpolation"
    ],
    "practice": {
      "cases": [
        "Sample peak (dBFS)",
        "Interpolated peak estimate (dBTP)"
      ],
      "fields": [
        "Peak (dB)"
      ],
      "question": "In the synthetic 12 kHz example, which peak is closer to the reference amplitude of 1?",
      "choices": [
        "Sample peak",
        "Interpolated peak estimate",
        "Both are the same"
      ],
      "correct": 1,
      "hint": "Use the phase shift to see whether any sample lands on the crest of the continuous wave.",
      "explanation": "The crest falls between samples. The interpolated estimate for this signal is about −21.94 dBTP."
    },
    "sourceRevision": "a1dadeab5415fb9af8f30d956c60728afb3fa6c09ee3257d7e63129c82152fb6"
  },
  {
    "id": "audio-playback-intro",
    "title": "Choose a track, listen, and stop when you like",
    "source": "## Try it with two practice tracks {#try}\n\nSelect Track A or Track B. The exercise uses a synthesized track to check playback, pause, resume, and stop automatically. Read the track name and the result of each check on the screen.\n\nYou can also play and stop a short sample of the selected track. Turn your device volume down before you play it, and stop if the sound bothers you.\n\n[Choose and control a practice track](lesson:audio-playback-intro)\n\n## Open the Music Player during an adventure {#learn}\n\nDuring an adventure, open the Music Player from Music on the pause menu. Add audio files in Library, or link a folder if your device supports it, then choose a track. You can also restore the standard BGM from Music on the pause menu. The exercise uses its own tracks and needs no files or folders from your device.\n\n[Library and playback controls](article:music#player)",
    "search": [
      "Music Player",
      "choose a track",
      "play",
      "pause",
      "resume",
      "stop",
      "standard BGM"
    ],
    "practice": {
      "cases": [
        "Track A",
        "Track B"
      ],
      "fields": [
        "Current track",
        "Played",
        "Paused",
        "Resumed",
        "Stopped"
      ]
    },
    "sourceRevision": "83b19ae20bfb1d74d424bef7e130eda1170b0270dfa4fd8e08009eb0c1b8bc55"
  },
  {
    "id": "audio-playback-use",
    "title": "What if you want one track for this whole floor?",
    "source": "## When a track ends and when a floor changes {#learn}\n\nSometimes a new floor is the perfect moment for a new song. Track advance in the Music Player lets you choose what sends you to the next track.\n\n- End of track advances when playback ends and leaves the track alone on a floor change.\n- End of track and floor change advances when either event happens.\n- Floor change only repeats the current track while you stay on the same floor, even when it reaches the end.\n\nSequential playback and shuffle control which track comes next. You can choose when tracks change and which order they play in separately.\n\n## Compare the two events {#try}\n\nSelect each track-advance setting and read which track the exercise reports after the track ends and after the floor change is confirmed. This comparison is silent. Look for the setting that keeps Track A on the current floor and switches to Track B on the next floor.\n\n[Compare track advance settings](lesson:audio-playback-use)",
    "search": [
      "track advance",
      "floor change only",
      "end of track",
      "shuffle",
      "sequential",
      "repeat"
    ],
    "practice": {
      "cases": [
        "End of track",
        "End of track and floor change",
        "Floor change only"
      ],
      "fields": [
        "Just after the track ends",
        "Just after the floor change is confirmed"
      ],
      "question": "Which setting repeats the same track on the current floor and advances to a new track when you change floors?",
      "choices": [
        "End of track",
        "End of track and floor change",
        "Floor change only"
      ],
      "correct": 2,
      "hint": "Look separately at what happens when the track ends and when the floor changes.",
      "explanation": "Floor change only repeats the track on the same floor and advances to another track on the next floor."
    },
    "sourceRevision": "453145854ca62115f7e96c05d11f8f22dae768be889d720fdd5bde1d72976bea"
  },
  {
    "id": "audio-playback-analysis",
    "title": "What happens to the next track when you turn back from the stairs?",
    "source": "## The track queued and the track playing {#learn}\n\nWhen the floor change controls when a track advances, the player can pick the next track ahead of time. If you cancel the move, the floor has stayed the same and that queued pick does not advance the playback order. While the pick is queued, reaching the end of the current track does not trigger another selection. When the move is confirmed, the queued track plays.\n\nIf a track goes missing, check permission for the linked folder or whether the original file moved. An adventure save exported as JSON does not carry your music library to another device. Keep the audio files and use an import or linking method that the new device supports. [Save and transfer an adventure](article:settings#saves)\n\n## Try canceling, then try confirming {#try}\n\nThe exercise uses Floor change only. Select Cancel the floor change and Confirm the floor change in turn to compare what happens when the next floor is proposed during Track A. The checks run in silence. Compare the candidate track, the current track, and the number of tracks added to playback history. The exercise leaves your file permissions alone.\n\n[Find out when the next track is chosen](lesson:audio-playback-analysis)",
    "search": [
      "track advance",
      "queued track",
      "cancel",
      "confirm floor change",
      "audio files",
      "offline",
      "transfer",
      "file permissions"
    ],
    "practice": {
      "cases": [
        "Cancel the floor change",
        "Confirm the floor change"
      ],
      "fields": [
        "Queued track",
        "Current track",
        "Tracks added to playback history"
      ],
      "question": "With Floor change only, which track stays on if you cancel the move partway through Track A?",
      "choices": [
        "Track A",
        "Queued Track B",
        "Neither track plays"
      ],
      "correct": 0,
      "hint": "The queue holds the next candidate. Check whether the floor change was confirmed.",
      "explanation": "Canceling leaves Track B's queued selection unused, so Track A continues on the current floor."
    },
    "sourceRevision": "d18162280b530801de6ed1fb1b0200696526d229c0a3b8a40903ea5d141e342d"
  },
  {
    "id": "image-collision-intro",
    "title": "Try walking across the bridge in the picture",
    "source": "## Change the path and keep the picture {#try}\n\nBoth cases use the same bridge image. Choose the open and blocked crossings and see whether the stairs are reachable from the start. The maps show the walkable tiles and which of them you can reach.\n\n[Compare the bridge maps](lesson:image-collision-intro)\n\n## Keep the picture and the path separate {#learn}\nA fixed image lets you lay your own picture over the terrain. To layer bridge rails or leaves in front of other objects, put them in the foreground. Passability settings determine which tiles the hero can enter. That check is called collision.\nTo change a path in your own project, use the passability tool in Toolbox in Popit. Then try crossing the bridge in a playtest. [Projects with images](article:workshop#projects)",
    "search": [
      "fixed image",
      "foreground",
      "passability",
      "image",
      "bridge",
      "collision"
    ],
    "practice": {
      "cases": [
        "The bridge tile is passable",
        "The bridge tile is blocked"
      ],
      "fields": [
        "Reachable tiles",
        "Fewest moves to the stairs",
        "Passability map (■ wall, · reachable floor, × unreachable floor, S start, G stairs)"
      ],
      "question": "With the same bridge picture, what changed whether you could get across?",
      "choices": [
        "Picture color",
        "Passability settings",
        "Foreground placement"
      ],
      "correct": 1,
      "hint": "The bridge picture is the same. Compare the floor settings.",
      "explanation": "With the same bridge picture, changing the tiles where walking is allowed can change whether you can reach the stairs."
    },
    "sourceRevision": "112b32d9b600c58f4338af69fcb551ae7c7036e8ec1d89f49b4923c428afebb9"
  },
  {
    "id": "image-collision-use",
    "title": "Divide an image into 8-pixel tiles",
    "source": "## Lay a grid over the image {#learn}\nDivide an image 64 pixels wide by 56 pixels high into 8-pixel tiles, and you get a grid 8 tiles wide by 7 high. With 7-pixel tiles it is 10 wide by 8 high, with only 1 pixel of the image remaining in the rightmost column. If you bring in passability settings from a separate file, match them to the grid width and height determined by the image's pixel dimensions.\n\n## Open one tile through the wall {#try}\n\nThe practice image covers 8 columns by 7 rows. Coordinates start at (0,0) at the top left and increase to the right and down. The start is at (2,3) and the stairs are at (6,3). Compare a blocked column x=4 with one that has a gap at y=2. With up, down, left and right moves, the stairs are six steps away through the gap.\n\n[Connect a path through the grid](lesson:image-collision-use)",
    "search": [
      "fixed image",
      "pixel",
      "passability grid",
      "8 pixels",
      "stairs",
      "coordinates"
    ],
    "practice": {
      "cases": [
        "Grid without a wall",
        "Close the central column",
        "Open one tile in row 2"
      ],
      "fields": [
        "Reachable tiles",
        "Fewest moves to the stairs",
        "Passability map (■ wall, · reachable floor, × unreachable floor, S start, G stairs)"
      ],
      "question": "After opening one tile in row 2, what's the fewest moves from the start to the stairs?",
      "choices": [
        "4 moves",
        "6 moves",
        "The stairs are unreachable"
      ],
      "correct": 1,
      "hint": "To cross the blocked column, first go up to row 2 from the row with the stairs.",
      "explanation": "Go sideways from the start, go through the opening in row 2 and return to the row with the stairs. The shortest path with four-direction movement takes 6 moves."
    },
    "sourceRevision": "a51e339750eb4ad66ade1ccd4782348d1cad36d15f3f664ef830dc17958fd953"
  },
  {
    "id": "image-collision-analysis",
    "title": "Which colors become walkable?",
    "source": "## Turn a passability PNG into 0s and 1s {#learn}\nWhen importing a passability PNG, the game combines R, G and B as (299R + 587G + 114B)÷1000. By default, if that result and the opacity α are both at least 128, the tile is passable and gets 0. Otherwise it is blocked and gets 1. This is the import rule. A separate region PNG uses fully opaque grayscale (α=255), with each tile's value as its region ID.\n\n## Find the white tile that blocks movement {#try}\nInspect a 3×3 mask. The tile at top center is white with α127, and the one at bottom center is white with α128. Predict where the same white gives different passability, and check the imported values. The top center is 1 and the bottom center is 0.\nRLE records consecutive tiles with the same value as a run and its length. If reading it back yields the same nine values, only the representation changed. When you edit passability, check the edges, entrances and exits too.\n[Inspect the passability mask](lesson:image-collision-analysis)",
    "search": [
      "collision PNG",
      "RGBA",
      "luminance",
      "threshold",
      "RLE",
      "region ID",
      "alpha"
    ],
    "practice": {
      "cases": [
        "White with α127",
        "White with α128"
      ],
      "fields": [
        "Passability mask value"
      ],
      "question": "Which white becomes passable after import?",
      "choices": [
        "White with α127",
        "White with α128",
        "Both white tiles"
      ],
      "correct": 1,
      "hint": "Both have the same RGB for white. The opacity threshold is 128, inclusive.",
      "explanation": "A value of 0 means passable and requires opacity and the computed RGB value to be at least 128. Even white is blocked with α127 and gets 1."
    },
    "sourceRevision": "cc5c20d3ff9c3d06e9466bc9cbd2d3157bdfff737b59870b251de04954a1929e"
  },
  {
    "id": "visual-materials-intro",
    "title": "Make the same orange see-through",
    "source": "## Put a pattern under the orange {#try}\n\nChoose both orange samples and compare how much of the pattern underneath you can see. The first six digits of the color code are the same. What changes at the end of the code and in the opacity field?\n\n[Try color and opacity](lesson:visual-materials-intro)\n\n## Three values make a color {#learn}\n#FF8000 is red FF, green 80 and blue 00, or 255, 128 and 0 in decimal. RGB combines red, green and blue values. A HEX color code writes those numbers in base 16. The last 80 in #FF800080 is the opacity value. A value of 255 is fully opaque, and 0 is fully transparent.\nYou can paint floors and some parts of objects in Popit. To change the look of the whole scene, adjust the background or lighting. [Tools in Popit](article:workshop#edit)",
    "search": [
      "color",
      "RGB",
      "HEX",
      "transparency",
      "paint",
      "alpha"
    ],
    "practice": {
      "cases": [
        "Orange at α255",
        "Orange at α128"
      ],
      "fields": [
        "HEX",
        "Opacity α"
      ],
      "question": "Which component changes when you make the sample see-through?",
      "choices": [
        "Red",
        "Blue",
        "Opacity"
      ],
      "correct": 2,
      "hint": "Compare the first 6 digits of the color code and the extra 2 at the end separately.",
      "explanation": "Both RGB values are 255, 128, 0. Only opacity changes from 255 to 128."
    },
    "sourceRevision": "291b93e1d172d64316a6b6319feeeb61d6d6a9f62001cfb120e587e9f89f4419"
  },
  {
    "id": "visual-materials-use",
    "title": "Change the hue while keeping the value fixed",
    "source": "## Which control would you move? {#learn}\nWhich RGB channel would you change to give a color a blue tint? If you're unsure, try H (hue) in HSV. H picks the kind of color and S is saturation. V is the largest of the RGB components after converting each to the 0–1 range.\n\n## Go from orange to blue {#try}\n\nChoose the orange and blue samples to see what happens when H goes from about 30° to 210° while S and V stay at 1. The code changes from #FF8000 to #0080FF. The two colors can look different in brightness even with the same V. When you color a signpost arrow, check whether its shape and direction still tell you where to go.\n\n[Change just the hue](lesson:visual-materials-use)\n[Adjust display readability](article:settings#options)",
    "search": [
      "HSV",
      "hue",
      "saturation",
      "value",
      "display",
      "assets",
      "visibility"
    ],
    "practice": {
      "cases": [
        "Orange, H about 30 degrees",
        "Blue, H 210 degrees"
      ],
      "fields": [
        "HEX",
        "Hue H",
        "Saturation S",
        "Value V"
      ],
      "question": "Which value differs between the two examples when saturation and value stay the same?",
      "choices": [
        "H (hue)",
        "S (saturation)",
        "V (value)"
      ],
      "correct": 0,
      "hint": "S and V are both still 1 in the two samples.",
      "explanation": "Keep S and V at 1 and set H to 210 degrees. The RGB value becomes (0,128,255)."
    },
    "sourceRevision": "5297796e6f85df8e3cf6adacf0679198fdcc67ce4362e06aef138920ca09214c"
  },
  {
    "id": "visual-materials-analysis",
    "title": "When do the tile patterns meet at a corner?",
    "source": "## Record drawing directions as bits {#learn}\nTile patterns join when tiles in the same connection group are next to each other. North is 1, northeast is 2 and east is 4. Add the values of directions that have neighbors in the same group. Keep the northeast corner only when north and east are both present. Apply that rule to every corner and the 256 patterns in 8 directions reduce to 47.\nColors get their own display processing. The gray #808080 has all three RGB components at 128, S at 0 and V at 128÷255. During color editing, the control can remember the previous H. When converting back to 8-bit RGB, it rounds to the nearest integer.\n\n## Check the tile to the northeast {#try}\nWith northeast alone, the value after removing the corner is 0. Add north and east and it is 1+2+4, or 7. Compare these 8-direction rules for drawing connected tiles with [four-direction movement in a maze](article:maze-analysis#learn).\n[Connect tile corners](lesson:visual-materials-analysis)",
    "search": [
      "connected tiles",
      "eight neighbors",
      "Blob47",
      "bits",
      "hue",
      "achromatic colors",
      "collision check"
    ],
    "practice": {
      "cases": [
        "Northeast only",
        "North and northeast",
        "North, northeast and east"
      ],
      "fields": [
        "Neighbor pattern value",
        "Value after filtering corners"
      ],
      "question": "Which layout keeps the northeast corner?",
      "choices": [
        "Northeast only",
        "North and northeast",
        "North, northeast and east"
      ],
      "correct": 2,
      "hint": "Northeast needs both north and east.",
      "explanation": "With northeast alone, 2 becomes 0. With north and northeast, 3 becomes 1. North, northeast and east together keep 7."
    },
    "sourceRevision": "ce506920e04c27ed336fa8c9c2d9a72c01654a771d0e9d3addd93214c39b5cee"
  },
  {
    "id": "generation-compute-intro",
    "title": "Make different terrain with the same seed",
    "source": "## Swap the method {#try}\nTake seed 27 from the maze and use it to make rooms and passages. Keep the 15×15 dimensions. Put the maps side by side, then find a passage with no branches and a slightly wider room.\n[Compare terrain with the same seed](lesson:generation-compute-intro)\n\n## Note the method and the seed {#learn}\nA seed is the starting point for the sequence of numbers used to generate terrain. One method places rooms and connects them. Another digs paths through a board enclosed by walls. To come back to terrain you liked, write down the method and size along with the seed.\n[What makes the same maze again](article:maze-intro#learn) · [Advanced Generation in Free Play](article:free-play#generation)",
    "search": [
      "terrain generation",
      "seed",
      "rooms",
      "cave",
      "plains",
      "maze"
    ],
    "practice": {
      "cases": [
        "Maze, seed 27",
        "Rooms, seed 27"
      ],
      "fields": [
        "Total floor tiles",
        "Reachable tiles",
        "Terrain map (■ wall, · reachable floor, × unreachable floor, S start)"
      ],
      "question": "With seed 27 fixed, what happens to the two examples when you change how they are made?",
      "choices": [
        "Same shape",
        "Different shapes",
        "Rooms cannot be made"
      ],
      "correct": 1,
      "hint": "Even with the same dimensions, digging passages and placing rooms shape the floor differently.",
      "explanation": "On 15×15 maps, the maze has 97 floor tiles and the rooms have 70. The floor tiles are in different places too."
    },
    "sourceRevision": "218a8aadfd4b8f628abab7e3cc51cd19ebd607dbf4574bcd3dc898795aaa32bf"
  },
  {
    "id": "generation-compute-use",
    "title": "Choose terrain by how much you can walk",
    "source": "## Put the seed 27 maps side by side {#learn}\nOn the 15×15 maps, the numbers of floor tiles reachable from near the center are 70 for rooms, 38 for cave and 158 for plains. The center of the rooms map was a wall, so that measurement starts at the nearest passage. For seed 28 the counts are 30, 88 and 162. The seed can change the size of the accessible area even with the same method.\n\n## Choose the scenery you want to play in {#try}\n\nStart with the rooms, cave and plains for seed 27. Scan the maps for wide stretches and narrow bends. Then keep the terrain type and select seed 28 to see how the reachable floor count changes. The cave, for example, goes from 38 to 88 tiles.\n\n[Compare terrain with two seeds](lesson:generation-compute-use)\n[Choosing a world and checking performance](article:generated-worlds#select)",
    "search": [
      "terrain generator",
      "reachable area",
      "line of sight",
      "cave",
      "plains",
      "comparison"
    ],
    "practice": {
      "cases": [
        "Rooms, seed 27",
        "Cave, seed 27",
        "Plains, seed 27",
        "Rooms, seed 28",
        "Cave, seed 28",
        "Plains, seed 28"
      ],
      "fields": [
        "Total floor tiles",
        "Reachable tiles",
        "Terrain map (■ wall, · reachable floor, × unreachable floor, S start)"
      ],
      "question": "With seed 27, which terrain has the most floor tiles reachable from the start?",
      "choices": [
        "Rooms",
        "Cave",
        "Plains"
      ],
      "correct": 2,
      "hint": "Look at both total floor tiles and tiles reachable from the start. Compare the reachable counts.",
      "explanation": "Rooms have 70, the cave 38 and the plains 158. These are the results with seed 27 on 15×15 maps."
    },
    "sourceRevision": "06fc37e0ebb46d0ca4126def337a24cc19b1591b1b899921a172724c99f4a09c"
  },
  {
    "id": "generation-compute-analysis",
    "title": "There are 158 floor tiles. One is out of reach.",
    "source": "## Measure floor tiles and reachable tiles separately {#try}\n\nThe 15-by-15 plains map from seed 4 has 158 floor tiles. You can reach 157 from the center by moving up, down, left or right. Compare seeds 27 and 4 and look for the one floor tile marked × in the seed-4 map.\n\n[Count the same map two ways](lesson:generation-compute-analysis)\n\n## Compare different methods with the same input {#learn}\nThe maze generator digs ahead while a path is available and goes back to an earlier fork when it runs out of options. This is depth-first search. The cave updates the whole grid at once, counting walls in a 3×3 neighborhood including the center tile. After 5 updates it checks floor connectivity. One neighborhood update pass takes work proportional to the area of the grid.\nGenerating a fixed sequence from a seed is pseudorandom number generation. To trace a result, record the method, version, size, inputs and MOD setup. For fixed terrain and other generation methods, check how each world uses the seed. [Specify a seed in MME](article:generated-worlds#seed)",
    "search": [
      "reachability",
      "depth-first search",
      "pseudorandom numbers",
      "generator version",
      "local rules",
      "computational complexity"
    ],
    "practice": {
      "cases": [
        "Plains, seed 27",
        "Plains, seed 4"
      ],
      "fields": [
        "Total floor tiles",
        "Reachable tiles",
        "Terrain map (■ wall, · reachable floor, × unreachable floor, S start)"
      ],
      "question": "With seed 4, how many floor tiles are unreachable from the start?",
      "choices": [
        "0 tiles",
        "1 tile",
        "4 tiles"
      ],
      "correct": 1,
      "hint": "Subtract the number of reachable floor tiles from the total.",
      "explanation": "The start connects to 157 of the 158 floor tiles. There is no route to the remaining tile."
    },
    "sourceRevision": "581d0b7320f13d51c591b6941ed197df4025c74632c9fa7bf16e39ac8a0c3d86"
  },
  {
    "id": "dependency-graph-intro",
    "title": "What does an add-on borrow?",
    "source": "## Get the packs it borrows from first {#learn}\nA terrain pack may borrow walls or floors from another pack. If it can't run without that other pack, the relationship is a required dependency. Check the release notes for required MODs, and make sure the packs you already have are enabled. Disabling keeps a pack's file on your device. Deleting removes it.\n\n## Put two sample packs together {#try}\nThe practice pack Addon 1.0.0 needs Base. Compare selecting Addon alone with selecting Base 1.0.0 as well. Once the game lists them in load order, see which name comes first.\n[Get the required packs](lesson:dependency-graph-intro)\n[Manage MODs in the main game](article:mods#dependencies)",
    "search": [
      "MOD",
      "dependency",
      "asset pack",
      "enable",
      "disable",
      "example"
    ],
    "practice": {
      "cases": [
        "Addon 1.0.0 only",
        "Addon and Base 1.0.0"
      ],
      "fields": [
        "Validation result",
        "Load order"
      ],
      "question": "When you use both packs, which loads first?",
      "choices": [
        "Addon",
        "Base"
      ],
      "correct": 1,
      "hint": "Check which pack Addon needs.",
      "explanation": "Base is a required dependency of Addon. Validation succeeds with a combination that can load Base first."
    },
    "sourceRevision": "e20b9b93c1400b31982f525e584dc596b65bcbce45e5270345cc7b1df4a4c752"
  },
  {
    "id": "dependency-graph-use",
    "title": "A newer version may not work with your pack",
    "source": "## Compare Base 1.0.0 and 2.0.0 {#try}\nThe exercise includes Base 1.0.0 and 2.0.0. Addon 1.0.0 needs a stable Base release from 1.0.0 up to, but excluding, 2.0.0. Switch between them to see which passes validation. Note a working combination so you can return to it later.\n[Try the available versions](lesson:dependency-graph-use)\n\n## Check before changing the setup {#learn}\nIf you plan to resume a run, first check which MODs the save requires. Switching to vanilla disables add-on MODs. The game tries a scheduled action once on the next launch.\nUse a project file to keep editing on another device. To use the same terrain as a main-game destination, use a main-game MOD. [MODs and saves](article:mods#saves) · [Exporting a project](article:workshop#projects)",
    "search": [
      "compatibility",
      "version",
      "required MODs",
      "update",
      "vanilla",
      "project file"
    ],
    "practice": {
      "cases": [
        "Addon and Base 1.0.0",
        "Addon and Base 2.0.0"
      ],
      "fields": [
        "Validation result",
        "Load order"
      ],
      "question": "Which Base version can be used with Addon 1.0.0?",
      "choices": [
        "1.0.0",
        "2.0.0",
        "Both work"
      ],
      "correct": 0,
      "hint": "Base must be at least 1.0.0 and lower than 2.0.0.",
      "explanation": "Base 2.0.0 is outside the range. Base 1.0.0 works with Addon."
    },
    "sourceRevision": "6e51c535cfc2dc6810bfca8b96afe183fabc7b5e9800680de071ef462f04c186"
  },
  {
    "id": "dependency-graph-analysis",
    "title": "When there's no pack you can load first",
    "source": "## Make each pack a vertex {#learn}\nWrite the pack names down, and draw an arrow from each pack to the pack it needs. That's a dependency graph. To load dependencies first, follow the arrows and put packs with no outgoing arrows first. If A needs B and B needs A, neither can come before the other. The game's validation rejects that cycle.\nThe stable versions allowed by “^1.0.0” start at 1.0.0 and stop before 2.0.0. If an optional dependency is missing, the pack definition can select a different generator or leave out some assets.\n\n## Tell a cycle from a missing optional dependency {#try}\nValidate A and B with their mutual dependency, then check the example with an optional pack missing. That one is set up to replace the forest generator with the built-in cave generator and leave out the rain sound. When packs aren't all available, use the reason shown to choose your next action.\n[Check the order and fallback](lesson:dependency-graph-analysis)",
    "search": [
      "dependency graph",
      "cycle",
      "alternative",
      "fallback",
      "load order",
      "SemVer"
    ],
    "practice": {
      "cases": [
        "A and B require each other",
        "An optional pack is missing"
      ],
      "fields": [
        "Validation result",
        "Fallback generator",
        "Omitted asset"
      ],
      "question": "In which example is there no valid load order even with both packs present?",
      "choices": [
        "A and B require each other",
        "An optional pack is missing"
      ],
      "correct": 0,
      "hint": "Follow the arrows from both packs to see which has to come first.",
      "explanation": "A and B each need the other loaded first. The missing optional pack example can use the cave generator and leave out the rain sound."
    },
    "sourceRevision": "2f2279a02d1609264f686f82d1820f0f46f6e548921c9b8090d9affc31d6b45b"
  },
  {
    "id": "game-design-intro",
    "title": "Lay a path and go try it",
    "source": "## Put something on the route {#try}\n\nCompare a project with an open path and one with a wall across the middle. Trace a walkable route from the start to the stairs. If the path bends just before the stairs, where do you expect to see them first?\n\n[Check a path in a small project](lesson:game-design-intro)\n\n## Time to build, time to walk {#learn}\nIn God Mode in My Worlds, make terrain with Wall Brush or Floor Brush in Toolbox in Popit. After placing enemies from Goodies Bag, switch to Live Playtest and take a walk. If a corner left you unsure of the way, add a decoration or landmark there to help show the route.\n[Popit basics](article:workshop#edit) · [Practice making a world](lesson:workshop)",
    "search": [
      "My Worlds",
      "Popit",
      "creation",
      "design",
      "Floor Brush",
      "Live Playtest"
    ],
    "practice": {
      "cases": [
        "The path is open",
        "Block the path with a wall"
      ],
      "fields": [
        "Can reach the stairs",
        "Fewest moves",
        "Project map (■ wall, · reachable floor, × unreachable floor, S start, G stairs, E enemy)"
      ],
      "question": "Which setup would you choose to playtest reaching the stairs in this example?",
      "choices": [
        "The path is open",
        "Block the path with a wall"
      ],
      "correct": 0,
      "hint": "Look at the wall between the starting point and the stairs.",
      "explanation": "With the path open you can reach the stairs from the start in 6 moves. Fill the column with a wall and you can't reach them."
    },
    "sourceRevision": "af8ce2eb467d9f659bf9e4681ae8964a3073948ea7fd905a540dee6e29043b69"
  },
  {
    "id": "game-design-use",
    "title": "A detour can still lead to an exit",
    "source": "## Rework the route to the same stairs {#learn}\nThe example is 9×7 tiles. The start is at (1,3), the stairs at (7,3), and a Lv1 enemy at (5,3). On a straight path you reach the stairs in 6 moves. Block the inside of column x=4 and the stairs end up in a different section from the start. Leave a one-tile opening in row y=1 and the shortest route takes 10 moves. Walk the route to feel how the corner changes your view and where you first spot the enemy.\n\n## Choose a corner {#try}\n\nChoose the straight route, the blocked wall and the wall with a gap near the top. Trace the route from the start to the stairs on each map. The enemy stays in the same place. If the stairs are the clear condition, leave a way to reach them even if it takes a detour.\n\n[Open a way around](lesson:game-design-use)\n[Using stairs](article:exploration#stairs)",
    "search": [
      "route design",
      "stairs",
      "clear conditions",
      "passage",
      "line of sight",
      "level design"
    ],
    "practice": {
      "cases": [
        "Go straight",
        "Block the middle wall",
        "Open the upper row"
      ],
      "fields": [
        "Can reach the stairs",
        "Fewest moves",
        "Project map (■ wall, · reachable floor, × unreachable floor, S start, G stairs, E enemy)"
      ],
      "question": "If you open one tile in the upper row, what's the fewest moves to the stairs?",
      "choices": [
        "6 moves",
        "10 moves",
        "The stairs are unreachable"
      ],
      "correct": 1,
      "hint": "Compared with the straight path, count the moves up to the opening and down again.",
      "explanation": "Add 6 sideways moves and 4 moves up to the open row and back down, for 10 moves total."
    },
    "sourceRevision": "75213292adcfbb748e69e52661c9ada44878ce5403f37497736861a5cbdd6b15"
  },
  {
    "id": "game-design-analysis",
    "title": "When a test gets confusing, change one rule at a time",
    "source": "## Decide what the playtest should tell you {#learn}\nIf the goal is the stairs, check for a route from the start. If it's a boss, check the boss placement. Defeat All Enemies calls for defeating every enemy, and Survive calls for lasting the given time. If you change both route length and enemy strength, you may struggle to tell which one affected difficulty. Decide before the playtest, for example, to change only the route.\n\n## Check the state after the enemy is gone {#try}\n\nThis comparison starts with a one-enemy project and supplies a prepared after-combat state with the enemy gone. Compare the enemy count after returning from Live Playtest to God Mode and after undoing the change in the history. Open Workshop Practice to try the controls yourself. In a regular project, selecting Full Play and then Back to Editing restores the project from before the test.\n\n[Compare what happens to the edit after the enemy is gone](lesson:game-design-analysis)\n[Playtest controls in the main game](article:workshop#playtest)\n[Try the Workshop controls yourself](lesson:workshop)",
    "search": [
      "Full Play",
      "Live Playtest",
      "project restoration",
      "game design",
      "clear conditions",
      "Undo"
    ],
    "practice": {
      "cases": [
        "Before the playtest",
        "Return to God Mode with the prepared after-combat state",
        "Undo from history"
      ],
      "fields": [
        "Enemies in the project"
      ],
      "question": "How many enemies are in the example when you return to God Mode after the enemy is gone in Live Playtest?",
      "choices": [
        "0 enemies",
        "1 enemy",
        "2 enemies"
      ],
      "correct": 0,
      "hint": "To restore the layout, use the history or run a Full Play test instead.",
      "explanation": "Live Playtest changes persist when you return to God Mode. The example has 0 enemies. Undoing from history restores the count to 1."
    },
    "sourceRevision": "1a06c5f32fd6950b89ab19aa0735e218aeea7f8c8d358a1a85fbc1b49133a745"
  }
];
