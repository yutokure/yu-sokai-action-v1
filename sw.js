const RUNTIME_BUILD_ID = "dabac673c5d6ffaea059308d85d210c3eb7b8bd1100885d2cef56abd682e0c3e";
const CACHE_VERSION = `yu-sokai-action-runtime-${RUNTIME_BUILD_ID}`;
const RUNTIME_FILES = [
  {
    "path": "./assets/audio/bgm/bgm-abstract-realm.ogg",
    "sha256": "32f9fbc570eb077742b0bd337b9e82aa5457b79063d4fefe72d6886e9f1722be",
    "precache": false
  },
  {
    "path": "./assets/audio/bgm/bgm-battle.ogg",
    "sha256": "b6a678cbc15986b77ec80274cf51dfa1249a1211a19290c0706ae805ab3c65ad",
    "precache": false
  },
  {
    "path": "./assets/audio/bgm/bgm-calm-childhood-friends.ogg",
    "sha256": "455be1ba414d6f38769f65c702c242889b576e3cfd37defb3745e4c96157a40c",
    "precache": false
  },
  {
    "path": "./assets/audio/bgm/bgm-calm-home.ogg",
    "sha256": "338d7e0b7ece7e1e9a0e0188e3bedaf33cd1591322073a24e4c1185494ca5ad9",
    "precache": false
  },
  {
    "path": "./assets/audio/bgm/bgm-calm-innocence.ogg",
    "sha256": "2de6154a5a65eeaad281d3d4864d01330cc871b270a0bc63f96418094a371dbb",
    "precache": false
  },
  {
    "path": "./assets/audio/bgm/bgm-calm-peaceful-days.ogg",
    "sha256": "b6687ebe681d57cd286badb783ff851b3e39ed7208ac8efbdd30ce796834066b",
    "precache": false
  },
  {
    "path": "./assets/audio/bgm/bgm-calm-sand-castles.ogg",
    "sha256": "bd226ae573659d63f85f3941ad2c4e287cb2c4cfc235ccc32ae24cd8c85f2a0d",
    "precache": false
  },
  {
    "path": "./assets/audio/bgm/bgm-calm-summer-memories.ogg",
    "sha256": "28f57bbcc9518cb07c16413defe645b57a287c01581d2e84f6c5ebdca4b85a95",
    "precache": false
  },
  {
    "path": "./assets/audio/bgm/bgm-evil-ancient-evil.ogg",
    "sha256": "f8f43784bbf92cca6f99e32714b9eb5cf1a645501909046be7da18e2d9742e4c",
    "precache": false
  },
  {
    "path": "./assets/audio/bgm/bgm-evil-apocalypse.ogg",
    "sha256": "87ed78158e82819bd714895bb9ffdf325a89f3c728bcb9ac7538dccd3207e289",
    "precache": false
  },
  {
    "path": "./assets/audio/bgm/bgm-evil-catacombs.ogg",
    "sha256": "c79014c7e8779353b961e7ee771555d8340681d3c434e2a88548b64fa2bcf7a3",
    "precache": false
  },
  {
    "path": "./assets/audio/bgm/bgm-evil-whispers.ogg",
    "sha256": "d1b2c3a55500a470b2f4832893f5c2d69ded2513b76fc0b7a10ff22167742b86",
    "precache": false
  },
  {
    "path": "./assets/audio/bgm/bgm-exploration-grasslands.ogg",
    "sha256": "4d41886cada208aa4ecb68ced6efed2514665dc5d3378609e7176ccc7f73fd17",
    "precache": false
  },
  {
    "path": "./assets/audio/bgm/bgm-exploration-military-base.ogg",
    "sha256": "32f64b950a4d48f2e269709f149b4e523fe00fa2f5b17157c573606ba011ffef",
    "precache": false
  },
  {
    "path": "./assets/audio/bgm/bgm-exploration-mines.ogg",
    "sha256": "4bc813e13af72eed07540f03a57f7b59fb445ca0a39177184e7e268dd065246e",
    "precache": false
  },
  {
    "path": "./assets/audio/bgm/bgm-exploration-prairie-nights.ogg",
    "sha256": "9076401669e1c111bd90e41ee95bd59312d88b030df0126630de107d7c06fd4a",
    "precache": false
  },
  {
    "path": "./assets/audio/bgm/bgm-exploration-sneaking.ogg",
    "sha256": "b4f57eafca6183b246e79f28c9c6d4b7c2a23d463c57ba301e1617467540c651",
    "precache": false
  },
  {
    "path": "./assets/audio/bgm/bgm-exploration-tropical-island.ogg",
    "sha256": "1484568c18cc8b2f8145e1096bf47789c8355f826c3d1cb6c8f5633ee8b69a8e",
    "precache": false
  },
  {
    "path": "./assets/audio/bgm/bgm-s31-production.ogg",
    "sha256": "0f244d6279340dade59f77be412fe34e4d57dd901c0052ed9eb25c68e641f07b",
    "precache": false
  },
  {
    "path": "./assets/audio/bgm/bgm-s31-robotic-city.ogg",
    "sha256": "fa072b34e2ac39266499cdac09450f6d959964b3db698e263998ca92931f3d81",
    "precache": false
  },
  {
    "path": "./assets/audio/bgm/bgm-town-bazaar.ogg",
    "sha256": "10f85484c5e67abc0bc4548ce3fe0d1f4629bf824aface0ca3c103cfb8d3b693",
    "precache": false
  },
  {
    "path": "./assets/audio/bgm/bgm-town-home.ogg",
    "sha256": "5a247820b305486dbd9ffbc887d59424f154e1bd93dbec7331a0885991b1f732",
    "precache": false
  },
  {
    "path": "./assets/audio/bgm/bgm-town-sunshine-coast.ogg",
    "sha256": "3993fd391acf62fc8bda3448185768eeb996d9259e66b55c9e3edcb345382043",
    "precache": false
  },
  {
    "path": "./assets/audio/bgm/bgm-town-time-stands-still.ogg",
    "sha256": "854d97ea01cb399f7bb1c0ccbf5398563ad1e61f4cd119e1168f4bdedcb71b85",
    "precache": false
  },
  {
    "path": "./assets/audio/se/se-attack-hit.wav",
    "sha256": "7db1b151be34dd7721eb4eb8efd6f9123e660751e4317256dbc1abfd3abe7500",
    "precache": true
  },
  {
    "path": "./assets/audio/se/se-enemy-clear.ogg",
    "sha256": "f93704774170a5fe45c71acfa8f6b945e9e7de7704d35b90a82b486508cb35be",
    "precache": true
  },
  {
    "path": "./assets/audio/se/se-enemy-defeat.ogg",
    "sha256": "ccde43cb3e6cfd26af5c6ffae406f29b6820b2607fc296bb62406851c4bb21ba",
    "precache": true
  },
  {
    "path": "./assets/audio/se/se-footstep.wav",
    "sha256": "abc8c898d5ca6a2c76ae4b937e1947a4a08f3c5702d55d7dd7760628a15226f4",
    "precache": true
  },
  {
    "path": "./assets/audio/se/se-health-recover.wav",
    "sha256": "a9631af5a97ebcd513e7da10e7f524e7b200471d6993d478073d9d7463749c10",
    "precache": true
  },
  {
    "path": "./assets/audio/se/se-level-up.ogg",
    "sha256": "8d5baaac62ec0ebe441492e02faeafd74a8930751c5dcc4d41a29ce03699cb53",
    "precache": true
  },
  {
    "path": "./assets/audio/se/se-player-death.wav",
    "sha256": "9fcd3ec63e0a46830685437af333f3460aa2e49403138161edf46fc633f7ddcb",
    "precache": true
  },
  {
    "path": "./assets/audio/se/se-ui-confirm.ogg",
    "sha256": "4f3ce26e20ef1ae176b8be2b89f9f099b689d7b730d993095d27348da1a93b4b",
    "precache": true
  },
  {
    "path": "./assets/blockdata.json",
    "sha256": "cb52b5d41e22826f577cc1ea4e192636eb3463b0c13f2b4777c308b9628bf08e",
    "precache": true
  },
  {
    "path": "./assets/bundled-mods-index.json",
    "sha256": "1b9aac4df139c45fcaff8199ce1b5b303a283e86945f8cb23ca96857dbf6b4b6",
    "precache": true
  },
  {
    "path": "./assets/characters-alpha.png",
    "sha256": "ebcf9873ea065d67e93a16f9aed38e2d2fbe85e72d3baf742e7209dbc562544d",
    "precache": true
  },
  {
    "path": "./assets/characters-atlas.png",
    "sha256": "e569bc79ad09dcd322eec1cba14f74b0cb028d9c9c1d550feb5dd073fec65fca",
    "precache": false
  },
  {
    "path": "./assets/guide/adventure-overview.png",
    "sha256": "dd9b8a7042f7310a98582ac5e208c14771dd8717f3245ed41a3584e738bfed8e",
    "precache": true
  },
  {
    "path": "./assets/guide/block-dim-dimension.png",
    "sha256": "4f1231a09bfdbe344c5e019b944d41f9fe275b3b1f6c305eca23e1f65ef9ad6f",
    "precache": true
  },
  {
    "path": "./assets/guide/challenge-world-selection.png",
    "sha256": "92292476cdc12d28165147379c324b9bcc050fc6f26805a4ced143a457cca635",
    "precache": true
  },
  {
    "path": "./assets/guide/combat-gun.png",
    "sha256": "b16fd857fbd2d3f2df094ff68a841856873cc39193b8c427b934a482349f5479",
    "precache": true
  },
  {
    "path": "./assets/guide/combat-sword.png",
    "sha256": "47f624e713f6cfdee44852bc3303852f6059d5b7a970771da9d9d64fba617a46",
    "precache": true
  },
  {
    "path": "./assets/guide/exploration-full-map.png",
    "sha256": "aa90743e38d1364945b97bb3c40fde4e035753829cfde6caccd280d8bfeb6c9f",
    "precache": true
  },
  {
    "path": "./assets/guide/free-play-generator-settings.png",
    "sha256": "dbd92923bbf3e5fcc58f7a1508444757bf7c69ce17c9c7ce7a5f4368acca7c38",
    "precache": true
  },
  {
    "path": "./assets/guide/generated-worlds-world-selection.png",
    "sha256": "b6f311430ccee213e263decd0d5c10fd3dc1bab8a782a435c55287272e015988",
    "precache": true
  },
  {
    "path": "./assets/guide/ltaplus-eq-measurements.png",
    "sha256": "02a63a2cb80883ddb8cea09a3fc8a9bbbbbe5edec244b7b5c381b3670ccc5a22",
    "precache": true
  },
  {
    "path": "./assets/guide/ltaplus-maze-paths.png",
    "sha256": "b0ad40553e12033e0bd6d780cd4ef5f4a3b19c547073f18ec1d9a8c782ab9911",
    "precache": true
  },
  {
    "path": "./assets/guide/mods-install.png",
    "sha256": "1530eb4c42982c587ce1a09b4043db4e26e2637adc4fedaddf76d91b2fb6813d",
    "precache": true
  },
  {
    "path": "./assets/guide/mugen-jigen-visit-progress.png",
    "sha256": "9dd8a612df6aa0cf6166e17762143291baa0b22c79862ae611987737976ce151",
    "precache": true
  },
  {
    "path": "./assets/guide/music-effects.png",
    "sha256": "893df7add617647a305db01f1a1b6e696033a3087eeb7d2268728cf964000324",
    "precache": true
  },
  {
    "path": "./assets/guide/reward-exp.png",
    "sha256": "b4880cf7406e6a270db496b93886ad84f772413663db755bc8cd3e1b306509fb",
    "precache": true
  },
  {
    "path": "./assets/guide/reward-hp.png",
    "sha256": "ec2185e6627652cd9b6461a77ce557b5933ad19d8ad0bcf255053accb13225e2",
    "precache": true
  },
  {
    "path": "./assets/guide/settings-save-data.png",
    "sha256": "c44d526c888e2b78518ffe2060f84a608fa5a59af8d86b4370211111e9894fcb",
    "precache": true
  },
  {
    "path": "./assets/guide/workshop-placement.png",
    "sha256": "1eb43db925f5db96766d555d2071f0a7d8d30f2b7f42a820caf7f0577fb1fe36",
    "precache": true
  },
  {
    "path": "./assets/guide/workshop-playtest.png",
    "sha256": "14b4d32f6fbbb2ccb2520b35190c23c282a4569088d7bd2f663516a98855a367",
    "precache": true
  },
  {
    "path": "./assets/guide/workshop-puppet.png",
    "sha256": "4ca044596a40c7330fba67e0b4765651ebf6ce394393c13ac3c9720ff75ead01",
    "precache": true
  },
  {
    "path": "./assets/hero-directional-gold-source.png",
    "sha256": "5f9a16c3980e956a5aaa28d71b06026a95c9f1fad810bfaab6043c043eca28c5",
    "precache": false
  },
  {
    "path": "./assets/hero-directional-gold.png",
    "sha256": "4067a3884c16093ddd1d51f25ce14f2b7245e6b9ca25a360d78fe5b1c3f5acf9",
    "precache": true
  },
  {
    "path": "./assets/hero-directional-source.png",
    "sha256": "94a8a4ed654e7734387e91791cee9924b69223e2d71b90b8341c3624f694c787",
    "precache": false
  },
  {
    "path": "./assets/hero-directional.json",
    "sha256": "32a532c391f926b41af00eaf932b8e831bff08b13f1a8e47bd0e22132e6f00db",
    "precache": true
  },
  {
    "path": "./assets/hero-directional.png",
    "sha256": "9665b95a0010236bcbf0ee581fe995f9f1ba16ac69d2761d411c82ef0a6a8347",
    "precache": true
  },
  {
    "path": "./assets/hero-portrait-awakened.png",
    "sha256": "a650b6de55df8652377f7e613278a93c6a8e37d67eb71163cf5c6ddf7016be76",
    "precache": true
  },
  {
    "path": "./assets/hero-portrait-normal.png",
    "sha256": "28ed5c7090847fe163f2b2874b050b51073713f4861b9ea66120d9ee2ce6bf17",
    "precache": true
  },
  {
    "path": "./assets/hero-weapon-gun.png",
    "sha256": "c05c1bb74bde48d27d629f837e4605450a1e9271821a9745abcbc7e89b049ebc",
    "precache": true
  },
  {
    "path": "./assets/hero-weapon-sword.png",
    "sha256": "018d2cedf9c918aff5ed57955ff27e177fbde196e2df63d76353167d2ae67e90",
    "precache": true
  },
  {
    "path": "./assets/icon.svg",
    "sha256": "44358f70890d76c5e17cbc93c0d682a53abfa3eacc5ea97e4052ce84951218f9",
    "precache": true
  },
  {
    "path": "./assets/tiles-atlas.png",
    "sha256": "69b29905be7b0f9f6b54f1466fbeeaef695ef12f875e2725ef629a1f9c8bd914",
    "precache": true
  },
  {
    "path": "./index.html",
    "sha256": "92ceb60e74e0a2d2513faa111bf14d00e325c9039fbb8fbc8d4aeb6e442d1d70",
    "precache": true
  },
  {
    "path": "./legacy-dungeontypes/FantasicalAndSci-fiAndDremerPack.js",
    "sha256": "569f905c27d11009c0db8a4f416c3555c0a6dfbc05801695b61eb766a9b99113",
    "precache": true
  },
  {
    "path": "./legacy-dungeontypes/abstract_spectrum_pack.js",
    "sha256": "ec024b547e445aa4ffc91cbcc4d4fe6169b78dba2d8c39d562cceabe859e43c9",
    "precache": true
  },
  {
    "path": "./legacy-dungeontypes/abyssal_whorl.js",
    "sha256": "1fd656f08db5deada157525a5a042e93c7109289ce5d75c7b1393601cfe206bf",
    "precache": true
  },
  {
    "path": "./legacy-dungeontypes/amber_marsh.js",
    "sha256": "dafcad900bae3e74ca1957c2278f51c4b8692fc800dbe18d37c7def8547438b2",
    "precache": true
  },
  {
    "path": "./legacy-dungeontypes/ancient_enigma.js",
    "sha256": "c969c1e55771c742b3df3cda2e22505e9dd1677c8e3c8cb611c8bb9d4ef1bab9",
    "precache": true
  },
  {
    "path": "./legacy-dungeontypes/arabian_legends_pack.js",
    "sha256": "b42dbf65a6995a0a04c25337fe22e0f2417264e3c9f6d1b83c13002171f9da7c",
    "precache": true
  },
  {
    "path": "./legacy-dungeontypes/axis_gallery.js",
    "sha256": "43e78a7d5ebeba0cfffc69cfb216f064edfb8899551eeb93de208a7c6a44713b",
    "precache": true
  },
  {
    "path": "./legacy-dungeontypes/bamboo_hollows.js",
    "sha256": "4551cb5e1c10affe02904c5deb1b9d06ea9ac9f66bb15428a26d730729e8e357",
    "precache": true
  },
  {
    "path": "./legacy-dungeontypes/beach_shore.js",
    "sha256": "c2b5c17fc2ce58a7ddbc86f444b56939d32e2f0d16b2c2893c3e1bd3f5b5d48a",
    "precache": true
  },
  {
    "path": "./legacy-dungeontypes/biome_convergence_megapack.js",
    "sha256": "635453edf942ea269977bdad7aa09107ebed717d0ca0ee92b42b56327d132d03",
    "precache": true
  },
  {
    "path": "./legacy-dungeontypes/bomb_fields.js",
    "sha256": "1610ab87efe7247ad3cd1e091b812bcf305898662d8b5f352b343de72ba07fc5",
    "precache": true
  },
  {
    "path": "./legacy-dungeontypes/celestial_dynasty.js",
    "sha256": "dd684a8a92f9d49d6cfffe9d63c212050eb6c15317c80ac4600a1171dedb88b4",
    "precache": true
  },
  {
    "path": "./legacy-dungeontypes/churning_karst.js",
    "sha256": "9c6a0b454f190650e8627ddf1e539b97ac8266af925cb91470864ced5aa457e0",
    "precache": true
  },
  {
    "path": "./legacy-dungeontypes/classic_jrpg_legends_pack.js",
    "sha256": "19b5b693caa1f1745f9ba171f630e14083011a4c46fbae6205e43f4c1f86b6ce",
    "precache": true
  },
  {
    "path": "./legacy-dungeontypes/clockwork_labyrinth.js",
    "sha256": "563dd7cbf51540863937053bb3fe16e415f47880440f70edee742e390ed39021",
    "precache": true
  },
  {
    "path": "./legacy-dungeontypes/conveyor_foundry.js",
    "sha256": "db9d5d1c96a72c99ec069eda0d5283b784fd683e7d35571a1af2112a3cabfedd",
    "precache": true
  },
  {
    "path": "./legacy-dungeontypes/coral_garden.js",
    "sha256": "c1ab8b751242982db2c829cf28271f63fba4e4d3f4c4923acebcad9bd18062d3",
    "precache": true
  },
  {
    "path": "./legacy-dungeontypes/corridor_patterns.js",
    "sha256": "3cac4688b38474c098343cc9095984ea507f5561c879f6626dbe359c2fd00e41",
    "precache": true
  },
  {
    "path": "./legacy-dungeontypes/dark_caverns.js",
    "sha256": "d1921b4fec9aa728062d06707907bc82740a570df332fa185a1f895f71f1c165",
    "precache": true
  },
  {
    "path": "./legacy-dungeontypes/desert_field.js",
    "sha256": "aa4b69612458c316c499607de835868cfca1029b3fda339276923df485bc6ad9",
    "precache": true
  },
  {
    "path": "./legacy-dungeontypes/echo_vaults.js",
    "sha256": "3968a7d57d5b46f69d4d8b4d07cc424871c8f161926d0a84060e1aa89957e02c",
    "precache": true
  },
  {
    "path": "./legacy-dungeontypes/egyptian_sun_kings.js",
    "sha256": "c1438025d638c2cb70accd25f5f0baeb2802dcb8d894bd71cbfd8275d40ea9ea",
    "precache": true
  },
  {
    "path": "./legacy-dungeontypes/emberglass_caverns.js",
    "sha256": "ff912fe090b03da37cea8f5870c17ecbcb510095e5ce091dd17a518743c2a367",
    "precache": true
  },
  {
    "path": "./legacy-dungeontypes/enchanted_forest_pack.js",
    "sha256": "d681ccbfdf4c2249f658ba14cba2d5134d1bf7b253db52c67db307dd6c438e06",
    "precache": true
  },
  {
    "path": "./legacy-dungeontypes/fairytale_wonderlands_pack.js",
    "sha256": "28c70873fc38e66c2f5996593a834bb5c66be474c77c5e5be23f34364619d1d5",
    "precache": true
  },
  {
    "path": "./legacy-dungeontypes/forest_caverns.js",
    "sha256": "e1967d3637ffe88441de9bac6e6f07b262e0d9912eacf3cba4149626e5a86026",
    "precache": true
  },
  {
    "path": "./legacy-dungeontypes/fungal_bloom.js",
    "sha256": "603c51d69589e44d2d85ecca2d46f978da8b5b525d13e73fa0097d5e2db262e9",
    "precache": true
  },
  {
    "path": "./legacy-dungeontypes/geometric_structures.js",
    "sha256": "9f5afe1e1e5944c258c487d0abc546744e44eda500c388b1ea6135abc832f297",
    "precache": true
  },
  {
    "path": "./legacy-dungeontypes/grand_medieval_city.js",
    "sha256": "38fe7298f0df6cd3acd172795eff25d821d7d762cddf74cf38b6639884fdf738",
    "precache": true
  },
  {
    "path": "./legacy-dungeontypes/horror_expansion.js",
    "sha256": "bda7273142437e6871f180cf6af838a5556872c02eeca2bdabb4d04914377129",
    "precache": true
  },
  {
    "path": "./legacy-dungeontypes/icy_caverns.js",
    "sha256": "909e3261112fb2efd8a99e37f9c8a72160ffff528b3c32b34663fad388bde91a",
    "precache": true
  },
  {
    "path": "./legacy-dungeontypes/irradiated_plains.js",
    "sha256": "65792894035806b7a943cceb2b53434d9f035530ce1529c6b0cf3bc15e42e1c4",
    "precache": true
  },
  {
    "path": "./legacy-dungeontypes/lava_caves.js",
    "sha256": "f03bdab43ed000eece6676f9b3b82816c5dc9f9e1892fc029587cc027f45376c",
    "precache": true
  },
  {
    "path": "./legacy-dungeontypes/luminescent_glade.js",
    "sha256": "09573f0177b118dded7a4942af97b62b4b1c8070fa98a9c9c4e06230356bee4e",
    "precache": true
  },
  {
    "path": "./legacy-dungeontypes/manifest.json.js",
    "sha256": "30244193a2b141f33646dd55d3f841f03ac97bc7c069f8ce15231c244088e7b5",
    "precache": true
  },
  {
    "path": "./legacy-dungeontypes/medieval_stronghold.js",
    "sha256": "e05cf524bae247e06c42d006b9a45f2ac22ad7215fd1c816716bd9c767bd2b2e",
    "precache": true
  },
  {
    "path": "./legacy-dungeontypes/modern_metropolis_pack.js",
    "sha256": "28098a44b7ae5cae83b1fe4f9bc39e31ebba90304f65f85a7b5ae74498779a66",
    "precache": true
  },
  {
    "path": "./legacy-dungeontypes/natural_roadways_pack.js",
    "sha256": "da4ca905e31a49214e72b78f3e0572b872b0464284fdf6473420206b38476a28",
    "precache": true
  },
  {
    "path": "./legacy-dungeontypes/nature_expansion.js",
    "sha256": "214d9f682eff121d6f002582fb9bb86e93b8ae3e2d32834aa76c2b0973ed05e4",
    "precache": true
  },
  {
    "path": "./legacy-dungeontypes/neo_research_arcology.js",
    "sha256": "75687242803c4f58f1fdf40ff8067441bb279f27bb0d92df6444a128376556d3",
    "precache": true
  },
  {
    "path": "./legacy-dungeontypes/noise_interference_pack.js",
    "sha256": "695da4268cd988a28fd8034fbd6a33411e4b7fa05e0d0f24d61f8fc242318eae",
    "precache": true
  },
  {
    "path": "./legacy-dungeontypes/oneway_labyrinth.js",
    "sha256": "d2c0723c8b76e25b95913c71b4e71a4d7afd0e55901e6825b44deae8080164fa",
    "precache": true
  },
  {
    "path": "./legacy-dungeontypes/overgrown_ruins.js",
    "sha256": "d3a80fcd96837b4097385cfe5a0ea97e51acf38f93d0b8098a35a03127fae189",
    "precache": true
  },
  {
    "path": "./legacy-dungeontypes/paddy_field_paths.js",
    "sha256": "f9776121f85b8a22111a177e40e62e80eaef467b1b0f2bb51862b83c89264148",
    "precache": true
  },
  {
    "path": "./legacy-dungeontypes/plains_variations_pack.js",
    "sha256": "0e7ca0698a36f6748203ff54fa34536f52aa2db297ad4c97abbfe34b4f627636",
    "precache": true
  },
  {
    "path": "./legacy-dungeontypes/poison_bogs.js",
    "sha256": "ad3e6c9656b78eb20ecf3364ab1ad6cac7172524577298e9a86724715cfd9dc9",
    "precache": true
  },
  {
    "path": "./legacy-dungeontypes/prismatic_stalactites.js",
    "sha256": "e39ab06f2c0c1b5088f390f6e0c0bb8977fb2345dfc145dfcb46ccc22b401db0",
    "precache": true
  },
  {
    "path": "./legacy-dungeontypes/retro_overworld_pack.js",
    "sha256": "ded7de042d31de5253b83ed5b2011d818db2cf53b965c1b119b2f4b135377c64",
    "precache": true
  },
  {
    "path": "./legacy-dungeontypes/ring_city.js",
    "sha256": "7694ee19b1d2f5dc1b8af81c789f4752845d05ac914936e30bc28395c3e232e7",
    "precache": true
  },
  {
    "path": "./legacy-dungeontypes/ruined_labyrinth.js",
    "sha256": "1fa02a7b69fd431f3afbc88d4e2d0813d08b7d5d3e455ae4929f17f80246f8d7",
    "precache": true
  },
  {
    "path": "./legacy-dungeontypes/sandstorm_desert.js",
    "sha256": "e7e4d566f6a98a407984b237628e7919b65a0a25c697a8ded70bb03ec23314e6",
    "precache": true
  },
  {
    "path": "./legacy-dungeontypes/serpentine_river.js",
    "sha256": "631583de091364c24fa31d70762d13b59663dae7a0f860b9e9da3cc41bef2997",
    "precache": true
  },
  {
    "path": "./legacy-dungeontypes/sf_expansion.js",
    "sha256": "2994a8b998bdb37d86bc0ed625c482178eff5ad39dbbe8b63b9f92608ae89cba",
    "precache": true
  },
  {
    "path": "./legacy-dungeontypes/skyrim_nordic_legends.js",
    "sha256": "7cd4b17a66a0cf9cdda0be8a17028675c8bc2733d3e733e9a43e808cf36bbb39",
    "precache": true
  },
  {
    "path": "./legacy-dungeontypes/skyward_bastions.js",
    "sha256": "156c8468403260f8c1b40dd5020665459fd46cb48bfcae5112863ff4f3c1fef3",
    "precache": true
  },
  {
    "path": "./legacy-dungeontypes/star_wars_galactic_saga_pack.js",
    "sha256": "b7bc05756ecaac60eefa0e61c3652a60a96f64cec52e7f2cf3f8936d1211fc18",
    "precache": true
  },
  {
    "path": "./legacy-dungeontypes/starlit_canopy.js",
    "sha256": "09d4cbad7975c3a90f3fd02cee9950a44732151c47259c373a7a7e891bf4284e",
    "precache": true
  },
  {
    "path": "./legacy-dungeontypes/storybook_realms_grand_pack.js",
    "sha256": "d467fd4d0ee9b1afdb158345bcbcbe0b65d55f4d1a4a3d9220719bd1cfd915df",
    "precache": true
  },
  {
    "path": "./legacy-dungeontypes/tidal_catacombs.js",
    "sha256": "162346825cd990a93656d9811e224191c0a1cc7243682ec91e42e5bdfae3c664",
    "precache": true
  },
  {
    "path": "./legacy-dungeontypes/traditional_japan_expansion.js",
    "sha256": "a1910db35a19588abb6706c9b0911c49f033f69ca77daf1b856f466196ccb4ac",
    "precache": true
  },
  {
    "path": "./legacy-dungeontypes/underground_prison.js",
    "sha256": "0b4f0135372311fedb02d57bd3b2dca704b9d6d848d179b52541e008421cfc63",
    "precache": true
  },
  {
    "path": "./legacy-dungeontypes/visceral_crimescene_pack.js",
    "sha256": "5cb06306ca06fb748c69ac6295bc2996b7bc4539485d577a48385dead1863c89",
    "precache": true
  },
  {
    "path": "./legacy-dungeontypes/western_frontier.js",
    "sha256": "6987fcb3c46e47d09707edb4a13b0626f2f63d618c8fd8fcc6a6c9bc5423d481",
    "precache": true
  },
  {
    "path": "./legacy-dungeontypes/wide_maze_variations_pack.js",
    "sha256": "fe762a35458a6add1a51bfe10de2074c9a3cb29f959f12aaa56a0d8b4622993b",
    "precache": true
  },
  {
    "path": "./manifest.webmanifest",
    "sha256": "4afc4c9b89082ebbcf6f3f28afe5c45dd32a6e34289642fd2a634c7ce930b3c6",
    "precache": true
  },
  {
    "path": "./schemas/mme-compiled-world-v1.schema.json",
    "sha256": "752e375b1f02771aebd9baaa4ad6ad1b1a648587d6a00cfd781807e2d6fe5da2",
    "precache": true
  },
  {
    "path": "./schemas/mme-compiled-world-v2-strict-v1.schema.json",
    "sha256": "f41eaba7944bb1a690af27a4e893131dc23139f3d465aa11102b1d4ed9e471f3",
    "precache": true
  },
  {
    "path": "./schemas/mme-compiled-world-v2.schema.json",
    "sha256": "72e5d345825e4b1d9ab1bd353fbc6b7498e3fcd0abae1ba6d171a304c8db72fe",
    "precache": true
  },
  {
    "path": "./schemas/mme-composite-recipes-v1.schema.json",
    "sha256": "862127932f00fe665777d144ea52631018e52cf3f148380f3fadf4491bc2c59b",
    "precache": true
  },
  {
    "path": "./schemas/mme-decay-content-v1.schema.json",
    "sha256": "e49bbcc8be6bcc8c1cb7a753d83d85bf0880c396591d5022375d96be01a4e95b",
    "precache": true
  },
  {
    "path": "./schemas/mme-logical-world-authoring-v1.schema.json",
    "sha256": "0c3384bd5cfaea5703b60926c679b127c15d07eff8287e6c8cf5b930314bda0b",
    "precache": true
  },
  {
    "path": "./schemas/mme-logical-world-authoring-v2-strict-v1.schema.json",
    "sha256": "0d02bc31730a265e885a27e0e7947348bc887e229b46a6061f7d826e32f3a04e",
    "precache": true
  },
  {
    "path": "./schemas/mme-logical-world-authoring-v2.schema.json",
    "sha256": "89aa1fb612aa5b80eb287e07d37022f78a894679c03373e63752c6a961f11439",
    "precache": true
  },
  {
    "path": "./schemas/mme-route-composition-v1.schema.json",
    "sha256": "1faad5cba9e7b540adc3c7ffdaa83458c584168b9de5c682737b53012a329c59",
    "precache": true
  },
  {
    "path": "./schemas/mme-spatial-intent-v2.schema.json",
    "sha256": "f0d52e7b9882bd21df94d3d078cd77e06f653c9a8fe85e3d7f9c90e4d28fdcee",
    "precache": true
  },
  {
    "path": "./schemas/mme-thematic-stage-profile-v1.schema.json",
    "sha256": "9e1d9193c5adf5e8b1dacd6b43f0cf4c812672161b3304b8f6a55db12a4c7887",
    "precache": true
  },
  {
    "path": "./schemas/mme-thematic-stage-profile-v2.schema.json",
    "sha256": "45f539b82908839786f1abeba55294019e741c65b3927248045de5b3db9261cd",
    "precache": true
  },
  {
    "path": "./schemas/mod3/generation-graph.schema.json",
    "sha256": "6700fa6ca103ee6cdc68eaf47a2ae124001b44bfc8d5d7fc24b6a35ca68e3726",
    "precache": true
  },
  {
    "path": "./schemas/mod3/manifest.schema.json",
    "sha256": "e9c43c9c1c26eabd0ff75ba642640bcb4e35fe1dcd7c250b5a491a2c663b433e",
    "precache": true
  },
  {
    "path": "./schemas/mod3/resources.schema.json",
    "sha256": "f5aa63cfe5e7e78006dae74f36cf2140bec44d40595bf863d636704b4989c3bc",
    "precache": true
  },
  {
    "path": "./schemas/mod3/semantic-vocabulary.json",
    "sha256": "5ad9d4e7cca739c423cf5d2cc16eeea3cc1b5624864d1bebdc8a1be3ae1e6a9d",
    "precache": true
  },
  {
    "path": "./schemas/tile-atlas-approval.schema.json",
    "sha256": "d0a0b22b495ef2f27cc2ce4dad58be9790f600918a11f1b32c6bda37e526630a",
    "precache": true
  },
  {
    "path": "./schemas/tile-atlas-authoring.schema.json",
    "sha256": "4b8bf9ada5eb2fdf7bc4bd84ecd2dda1a51da988dbb1e9ea500ec185a0269103",
    "precache": true
  },
  {
    "path": "./src/adventure-save-discard.js",
    "sha256": "54a50c4b8bfe8ff87bb5249bf160a22379ee2e0ad9d2a37767a80566267d5c5c",
    "precache": true
  },
  {
    "path": "./src/attack-director.js",
    "sha256": "739902664e0730d2439606473ab7e50f72bfc3a34ac00bc6271bb8ebecfa73b8",
    "precache": true
  },
  {
    "path": "./src/audio.js",
    "sha256": "c5e6dc527eb7d12a8ea7c72712043666d77a170477756802a9100df38ac0e268",
    "precache": true
  },
  {
    "path": "./src/audio3/abortable.js",
    "sha256": "18d7118559431ba9a9f5b0867bb136d6250172a2bd397850e16c8b15455a0276",
    "precache": true
  },
  {
    "path": "./src/audio3/audio-analysis-budget.js",
    "sha256": "d944693ebb15daaf9109c4d59a195d7899559419ab14b322f901519545ec4499",
    "precache": true
  },
  {
    "path": "./src/audio3/audio-manager.js",
    "sha256": "abc83563166ed84d96a8461c827ec703dea401b890ad8c55b7494e70c6a6e046",
    "precache": true
  },
  {
    "path": "./src/audio3/audio-scene.js",
    "sha256": "d52f2f9c0a52ef31f59eedc753c3b8df97da8ed9e9c7e9fc427e6d24acecec7c",
    "precache": true
  },
  {
    "path": "./src/audio3/core-audio-assets.js",
    "sha256": "46a7f88487258c5875365ff2b2b837481c18e9a2bfb8eca19a39117222529baa",
    "precache": true
  },
  {
    "path": "./src/audio3/core-audio.js",
    "sha256": "3c160293f04ba201c382670f0ea695ab3fb6521a406adc5c821ede2cc9041aa6",
    "precache": true
  },
  {
    "path": "./src/audio3/de-esser-worklet.js",
    "sha256": "04558a5af8c2acf1cf266d3c92eb9a3730657cb78f86730276b843ce7f6a8711",
    "precache": true
  },
  {
    "path": "./src/audio3/floor-music-gate.js",
    "sha256": "6e94206088a49537480eb0697092bd2975b9df521bbb3b0f2b77041797d6ded5",
    "precache": true
  },
  {
    "path": "./src/audio3/loudness-analyzer.js",
    "sha256": "9fb415272646b0385d9c5f60aefef4ea37dcfd2a3191ee689857d1654ff176c4",
    "precache": true
  },
  {
    "path": "./src/audio3/loudness-leveler-worklet.js",
    "sha256": "a21e41663ea7dd24bd560eb0f1c34a217657295742a4a27974c193f59c592d77",
    "precache": true
  },
  {
    "path": "./src/audio3/music-analysis-work.js",
    "sha256": "9a1e62c2b07a76e807206125098be631897f4a02271bc28270ab9a66e4045c92",
    "precache": true
  },
  {
    "path": "./src/audio3/music-decode-frame.html",
    "sha256": "cffcc2a9a65a3f174a8fde5e4c0d055df4f09da8c887974c92b231eb857a583a",
    "precache": true
  },
  {
    "path": "./src/audio3/music-decode-frame.js",
    "sha256": "329100ef334fbc695c1e86d0411fdf309de57db470d09985af090e89b9645c5c",
    "precache": true
  },
  {
    "path": "./src/audio3/music-effects-config.js",
    "sha256": "3ddbec9c2fca98656dc6b4a9fb76427764eb3b993b952b4761ca3555115b7091",
    "precache": true
  },
  {
    "path": "./src/audio3/music-effects-dsp.js",
    "sha256": "e61e6fa4677e78641c58d748de5621acb0ea8c3b7e712344e50f3d02031775e4",
    "precache": true
  },
  {
    "path": "./src/audio3/music-effects-edit.js",
    "sha256": "a3eee7b2aa0092ccdc86529c35db59ced779899fa723c6f951219cf17f4a130d",
    "precache": true
  },
  {
    "path": "./src/audio3/music-effects-menu.js",
    "sha256": "f8234d3bdbdc3905b612f44798ff2421b6d1880296c96ed804a7d4b6f084d884",
    "precache": true
  },
  {
    "path": "./src/audio3/music-floor-diagnostics.js",
    "sha256": "d5c8f6cabd9158c63717fe5425a3f94682e0de92fcebd6cc1c2704b2bedeb99e",
    "precache": true
  },
  {
    "path": "./src/audio3/music-floor-fallback.js",
    "sha256": "9c2688bbb9c09abcd7d2ee7f0eff716fe9bc21bd1caecbb6fabac5358a07d96f",
    "precache": true
  },
  {
    "path": "./src/audio3/music-host-adapter.js",
    "sha256": "bf2aaf3628c1c82ea856a0fc84a29b7845e5f32d5892e96d00b0a2798c1b6065",
    "precache": true
  },
  {
    "path": "./src/audio3/music-io-arbiter.js",
    "sha256": "a950949dfd24eee1f7ddae0bdb2270723bf74d5b3f1b68b9eb09657e6a851925",
    "precache": true
  },
  {
    "path": "./src/audio3/music-library.js",
    "sha256": "d6a7530d273fc21adc7b51bf911fa9da8258cc0a59ee494770b1ab746d42716d",
    "precache": true
  },
  {
    "path": "./src/audio3/music-limiter-worklet.js",
    "sha256": "32326539021c91a0d157a78c115fe96c1064deb35aa553f83ff50cc6f29bbcdd",
    "precache": true
  },
  {
    "path": "./src/audio3/music-loudness-worker-client.js",
    "sha256": "e9847dbd59773243ed5cf86322042aec13e807c287fc1b4bcfbc16cbe9ed2110",
    "precache": true
  },
  {
    "path": "./src/audio3/music-loudness-worker.js",
    "sha256": "b556584a9efd0fc49101ad688a9bf13f7dffa1968ac0024b4c7a502abcdffef1",
    "precache": true
  },
  {
    "path": "./src/audio3/music-meter.js",
    "sha256": "b2a6c61b603a259306ebfcbea7ea45e29025484a1fb74cdc68ff79f93fdef506",
    "precache": true
  },
  {
    "path": "./src/audio3/music-navigation-policy.js",
    "sha256": "482c2018b390fb5badd28abd46cd64dc56d425caae882519ad9977836ada5a84",
    "precache": true
  },
  {
    "path": "./src/audio3/music-performance.js",
    "sha256": "9dd8aa8c4a088f74fd43ee0b8560be652dbcc0d863a7dbe05fc2c3180f499afc",
    "precache": true
  },
  {
    "path": "./src/audio3/music-player-view.js",
    "sha256": "7e1c48bcc37e25b71c98229b000dbab599da52eecb392e8719596a676fd5a0b5",
    "precache": true
  },
  {
    "path": "./src/audio3/music-player.js",
    "sha256": "7b7e9300125e3a6dd4194cf926568ebfee839c85de3bf88a3a9991c99009ae45",
    "precache": true
  },
  {
    "path": "./src/audio3/music-read-model.js",
    "sha256": "e613798e34dc8f2b3e849df9934233a392c4d44843f7060c0ab4ee026b510a2e",
    "precache": true
  },
  {
    "path": "./src/audio3/music-recovery.js",
    "sha256": "e1c147595a6f5741bf589a26429f293b36dc0e54d74435c2a424aa7dcd84d9e5",
    "precache": true
  },
  {
    "path": "./src/audio3/music-source-lifecycle.js",
    "sha256": "64000fd707f2c3a8138b4bda8e8c2a9eced5307b54117ca37d3cbec75aee6402",
    "precache": true
  },
  {
    "path": "./src/audio3/playlist-navigator.js",
    "sha256": "33bf492bb40aad0f526384980b2dafcff586e8901cdd946c5e225dedf68d07e8",
    "precache": true
  },
  {
    "path": "./src/audio3/sfx-burst-gate.js",
    "sha256": "d5045bd64bc7ca9e42235b88345e864448ca2a5ff13948ecb5351154ae2e2063",
    "precache": true
  },
  {
    "path": "./src/audio3/tauri-music.js",
    "sha256": "21e1750e2d844399df068314c14cc51259243d6af025c9f7810b5cdd32ba933a",
    "precache": true
  },
  {
    "path": "./src/blockdim-match.js",
    "sha256": "f4d58ed096599772291406ef60324a9f83eb14419a7170a20153f32d22be8096",
    "precache": true
  },
  {
    "path": "./src/blockdim-random.js",
    "sha256": "15f766851b9ba84845f46974d3fc43c612c65192b50c6621a93f916152109b58",
    "precache": true
  },
  {
    "path": "./src/blockdim-records.js",
    "sha256": "5b5db10103f248f6a77421a092241719dc3526ccd1a25e801ffd086b0a464314",
    "precache": true
  },
  {
    "path": "./src/blockdim-screen.js",
    "sha256": "c46deeb4dc38a8d3e2f2c75648d306fcbf346b627c2939d40682321a7aed603f",
    "precache": true
  },
  {
    "path": "./src/challenge-dungeons.js",
    "sha256": "0e1faf8369338c6903b4b1c0454ce1282344208a2fb4d614307cc705d7cfe6d1",
    "precache": true
  },
  {
    "path": "./src/challenge-save.js",
    "sha256": "f5c3891fca319c425d56d422bff191908e212506b3bc52cf63a5104f62495f17",
    "precache": true
  },
  {
    "path": "./src/challenge-terrain.js",
    "sha256": "9ac9b96fa53a465a5f3f3c06c315d4ef93ae8d0f110c6e78887c12efa8647fd2",
    "precache": true
  },
  {
    "path": "./src/challenge-visit.js",
    "sha256": "315e97ffcbd6f7d2532aac8ee4d956ca2e8489824a4fb931ddd07a74f5706061",
    "precache": true
  },
  {
    "path": "./src/combat-audio.js",
    "sha256": "46d2ad16c846dc0f1a5f1fb6aea167a62f5a940a2469086bdf09e04f5bd0c1f2",
    "precache": true
  },
  {
    "path": "./src/combat-boss-hud.js",
    "sha256": "941af3f6eead85aa36155610ac538434ded65390f25e2168b44845dfb5cfe4d7",
    "precache": true
  },
  {
    "path": "./src/combat-combo-hud.js",
    "sha256": "0f3c2365243c5a87a4dbadc449181a827f2db7fb1ecb8862bcd915b264340b82",
    "precache": true
  },
  {
    "path": "./src/combat-damage-style.js",
    "sha256": "cff589c1181c569e50cc42d12122c71651012e8471f093dcb8eb9234cce6bc59",
    "precache": true
  },
  {
    "path": "./src/combat-enemy-info.js",
    "sha256": "0913d6d453a12f9e26911072d691e8c247380881079e7661e1fe77027672aef7",
    "precache": true
  },
  {
    "path": "./src/combat-feedback.js",
    "sha256": "5ec858924d0e8b58d770f4bbf66b80967f813f8ae768272ce65c5559bf0e346f",
    "precache": true
  },
  {
    "path": "./src/combat-hud-layout.js",
    "sha256": "798a017dc9f8b609981b3a996776e7d8548bb1bcafda6f9b8afdd34de294aac3",
    "precache": true
  },
  {
    "path": "./src/combat-motion.js",
    "sha256": "966830eae1db5da00fa5883e1121db8fefdd2776aa5c3016cbe0639d1f753f05",
    "precache": true
  },
  {
    "path": "./src/combat-player-hud.js",
    "sha256": "8e35655eca0dcddd0f16df9f4a0bb31d0e5d266056849373a467dc8e19183a30",
    "precache": true
  },
  {
    "path": "./src/combat-power.js",
    "sha256": "6d6c1984f0333e7d4d58b74ec66b078f1851611d0dbf2f178027926bccd9ee49",
    "precache": true
  },
  {
    "path": "./src/combat-rewards.js",
    "sha256": "e4588e1e9e2c25c9b6402014e5216834a22d7b0e1dcd8c85a15f0763f9def97c",
    "precache": true
  },
  {
    "path": "./src/combat-rhythm.js",
    "sha256": "16103d555780fc453a13f32909f973a4223e09b2fc376ec8aa2d294543921b81",
    "precache": true
  },
  {
    "path": "./src/combat-targeting.js",
    "sha256": "4e6cd0c184ea43c0a827564c611a6b60ff380c2aa67ecb01462a8d7632de49e7",
    "precache": true
  },
  {
    "path": "./src/combat-ui-chrome.js",
    "sha256": "44861f5955e789eb88b846aeb3c9cc500902c8c3505fea3113d273294b83f256",
    "precache": true
  },
  {
    "path": "./src/combat-ui-icons.js",
    "sha256": "d3d5ae65e77ab4bb36b9615074e9ba9d347549b9327f965d253249547ea5cd5c",
    "precache": true
  },
  {
    "path": "./src/combat-ui-tokens.js",
    "sha256": "b4c7f2d9c07747055136369ed18d79bbb564a07ce3c0734f7b9522e1bc7f9e46",
    "precache": true
  },
  {
    "path": "./src/combat-vfx.js",
    "sha256": "c8f4d203e94b97ecdbf341694ad477a915de28f8b2e5dff736da35f63c2f6422",
    "precache": true
  },
  {
    "path": "./src/combo.js",
    "sha256": "e4051bdd8c37d6e710d06aa9ae20b47ad54de49641d3c87188d54de38da3f931",
    "precache": true
  },
  {
    "path": "./src/continue-checkpoint.js",
    "sha256": "4b847923ab19d5d5022252a1d41ef292acc76f6c2654205de69550f6c87a77bc",
    "precache": true
  },
  {
    "path": "./src/core-visuals/appearance.js",
    "sha256": "81d8acf0e9995f7bf68e66cf45b1d3117e49190a6974ac8ba5c93e4c9902fec9",
    "precache": true
  },
  {
    "path": "./src/core-visuals/bindings.js",
    "sha256": "6f6ac9f10a5eb519640bb3bfe601e48256488e60b76422d66000faa677c2d3ba",
    "precache": true
  },
  {
    "path": "./src/core-visuals/catalog.generated.js",
    "sha256": "def9eba72be4f100f2b4439953503abcdf17f0b8953e112e18b24ae9a1def049",
    "precache": true
  },
  {
    "path": "./src/core-visuals/catalog.js",
    "sha256": "0c45bb0c1324829f1cdc6d64c93a55793ffd51151baeedfcb3ba54aed227ff96",
    "precache": true
  },
  {
    "path": "./src/core-visuals/catalog.source.json",
    "sha256": "269c9ebb2f4523de18bfd197a54120fe16377ab62acf79304143c652c3a7f4ff",
    "precache": true
  },
  {
    "path": "./src/core-visuals/geometry.js",
    "sha256": "de0942032db7e84de1309894f0555dfab4b64c3dc730121f62df5e201529a4f4",
    "precache": true
  },
  {
    "path": "./src/core-visuals/neutral-assets.js",
    "sha256": "88d0f5995ab6aa74a41bf4b4684a6214c15c9cad325caf48cf446ce7a5fa9912",
    "precache": true
  },
  {
    "path": "./src/core-visuals/palette-contract.js",
    "sha256": "f1eb2eea720506aa587ec817b33586e822dbba851792a997eca2637028e01709",
    "precache": true
  },
  {
    "path": "./src/core-visuals/semantic-geometry.js",
    "sha256": "87125a2ac2e3ab84392014c2f86697d20768960828fd698e2cc74f4117efe130",
    "precache": true
  },
  {
    "path": "./src/core-visuals/semantic-landmarks.js",
    "sha256": "84d28403a75f9c22a5b175341e54920ad5b631160b0123c32d3b5cfe3fa73b46",
    "precache": true
  },
  {
    "path": "./src/core-visuals/semantic-migration.js",
    "sha256": "6f84ccf577b69d52cfa4f78f084d70c54b60256758bd8f18273abaf7c0a40dc0",
    "precache": true
  },
  {
    "path": "./src/core-visuals/similarity-audit.js",
    "sha256": "9b296c3f83e93e54107051dbf403cb9a53aa015fe7cdf7ccae6e8e4eff1c5c51",
    "precache": true
  },
  {
    "path": "./src/core-visuals/standard-tiles-contract.generated.js",
    "sha256": "06a011f3a5822abc23e45962180471a2cf7f9158344929fc8008efe85443960d",
    "precache": true
  },
  {
    "path": "./src/core-visuals/theme-policy.js",
    "sha256": "f9967f823c6b38da747b4d0a2ee1ee4ee36a88e214dd121bfdd5e8b39bb47449",
    "precache": true
  },
  {
    "path": "./src/database.js",
    "sha256": "c1f2e3a6e6c9522597adc136f86f61e31b2d0aa71323cd2f41b55303fad740aa",
    "precache": true
  },
  {
    "path": "./src/developer-console.js",
    "sha256": "c22b3bbd05dd612d4be1231f0c8c93170219cd37f4c5dceb52796f94f9f67610",
    "precache": true
  },
  {
    "path": "./src/editor3/collision-codec.js",
    "sha256": "56ea15fa2096023d82316aeabc201e76923383fa2d4675523f0a2be6aa9574d9",
    "precache": true
  },
  {
    "path": "./src/editor3/collision-grid-editor.js",
    "sha256": "4ebb946b1b3fe9bdd5818421d7dc03cbc62bb98d3e1d9586273022a2d1b5f424",
    "precache": true
  },
  {
    "path": "./src/editor3/fixed-image-files.js",
    "sha256": "b947a58c878235afa361a58aabe395a0dee6557cf4b5a4f83e0f4c5f2078f882",
    "precache": true
  },
  {
    "path": "./src/editor3/mod-exporter.js",
    "sha256": "3bd582fc872a548eab7d2cf1a459bf4bf5945255f8e56fed181d98ae4d55f7b4",
    "precache": true
  },
  {
    "path": "./src/editor3/package-menu.js",
    "sha256": "841c7890f2e619115e25894cad7d45a1a970af286c858e3e6edce2c38f2bd7b1",
    "precache": true
  },
  {
    "path": "./src/editor3/starter-dialog.js",
    "sha256": "e310984ff07489085d777d28ffcba0eabe5c81471221ef104b5fd2a1233ad42c",
    "precache": true
  },
  {
    "path": "./src/editor3/starter-mod.js",
    "sha256": "ecb3af77007aadafa139fa84c3e0f882f540ccf6b1dfa6234f1ebe634fa74289",
    "precache": true
  },
  {
    "path": "./src/exploration-lifecycle.js",
    "sha256": "73ff7066a684a44295c3409be80e8ec26d5e157527b6100830cac3d01b96e962",
    "precache": true
  },
  {
    "path": "./src/exploration-music-connection.js",
    "sha256": "e29cf670466db11697f879a823f1208bbded6e378f7a32d18bf56b282eb9b289",
    "precache": true
  },
  {
    "path": "./src/exploration-music-wait.js",
    "sha256": "38286723162bae23c30a387fa1891e15e00cabe07d597f9c6535d8c1f0d972b4",
    "precache": true
  },
  {
    "path": "./src/fixed-map-200-catalog.js",
    "sha256": "ddca595901a3ad0eed6462ffc5f705f91881a69eef051362cd5eadd1391d3b86",
    "precache": true
  },
  {
    "path": "./src/floor-generation.js",
    "sha256": "40908231290fb339ae8ed8fcd0e756a963a2b0a4f0844d068ad7c0ef96e92371",
    "precache": true
  },
  {
    "path": "./src/full-map-view.js",
    "sha256": "caed378c9f4b97ba4fa88c75e788da42c49a18b9690dfe0ecede139d782d3e3e",
    "precache": true
  },
  {
    "path": "./src/gamepad.js",
    "sha256": "e2d89e8da4617c8df3312d6c683946e113338010f442bddaf33e23483d7c160c",
    "precache": true
  },
  {
    "path": "./src/gameplay-map-theme.js",
    "sha256": "e2d2ab6f5cfbf8fe5129def7d07c46a19b4fbf0b71277c0eeff8cd4afaa31728",
    "precache": true
  },
  {
    "path": "./src/generation-actions.js",
    "sha256": "1b8b3a1cc2a3a16bfee4e61545dd19c81ac5d7aab2aca0316e78f7ea897f808d",
    "precache": true
  },
  {
    "path": "./src/generation-display-data.js",
    "sha256": "5f16c63f28ac60582f03e4954606c7faf7d7643439371cf8b955ab59b0b70471",
    "precache": true
  },
  {
    "path": "./src/generation-types.js",
    "sha256": "0264ca058b7ea8ab8b0e909ad9f905512a5538e41b1d0573e50ec8d7a75ce7cd",
    "precache": true
  },
  {
    "path": "./src/generator.js",
    "sha256": "b4003d03b8cd12139a57fc39633a1eaa582865d9f6160273c9a4555970706f6c",
    "precache": true
  },
  {
    "path": "./src/guide-button-layout.js",
    "sha256": "26a86f460633fc9c8076be8ae2eca901a39f483e23209f4cac66da546a35ff68",
    "precache": true
  },
  {
    "path": "./src/guide-layout-state.js",
    "sha256": "89fb10022571a9ca34c3d6e08362d916c815a111898de3a8ff346c133944e715",
    "precache": true
  },
  {
    "path": "./src/guide/articles/de.js",
    "sha256": "c449a8378153ec92ff0c84c3100e959e676c40b7be1c862a33a2bfe2f8c9e810",
    "precache": true
  },
  {
    "path": "./src/guide/articles/en.js",
    "sha256": "37901c28858ad0f2a778b600156b77aa2e4c1eae05f272b236697b8b3fe6260c",
    "precache": true
  },
  {
    "path": "./src/guide/articles/es.js",
    "sha256": "31732be00b2aaab98570e7408a8c7a86a31391a690d46ca59e0d84d6c8f9289e",
    "precache": true
  },
  {
    "path": "./src/guide/articles/fr.js",
    "sha256": "a24874cb83735fbccb91eea00585a8be96e3508a5508b168a0706c66ae6d320e",
    "precache": true
  },
  {
    "path": "./src/guide/articles/it.js",
    "sha256": "8d475ab50e545b97f6c678e731dc612b4974fd4b2fcf38d0c233d57e35732dd4",
    "precache": true
  },
  {
    "path": "./src/guide/articles/ja.js",
    "sha256": "2d571a03b670738f07a7fe5ccc16a6d5efa78cb070e34301ca6e93ebf1d61bbe",
    "precache": true
  },
  {
    "path": "./src/guide/articles/ko.js",
    "sha256": "b62f2e4e5b374a7b5030cdec5e3d97d71119738e15f445c7e30a453314b28ed2",
    "precache": true
  },
  {
    "path": "./src/guide/articles/pt-BR.js",
    "sha256": "146d13f8191df07e9c30e80f811b52b08af5ba08f006e4f0ac119a46f20864dd",
    "precache": true
  },
  {
    "path": "./src/guide/articles/ru.js",
    "sha256": "cdc0e3e1b4a85cf8a51af1dce26dde930eb0c06ffdabb06a6d190b1a2945172c",
    "precache": true
  },
  {
    "path": "./src/guide/articles/zh-Hans.js",
    "sha256": "c1a1350ad86df9c9e17bc50462b868b0fb4f20998a368cdc00d3bd0ac179385c",
    "precache": true
  },
  {
    "path": "./src/guide/catalog.js",
    "sha256": "fe39d60b6eb06103183a3523e3cbb4b3df42fd072b0eb826f38146a8705f5ad8",
    "precache": true
  },
  {
    "path": "./src/guide/ja-guide.js",
    "sha256": "f63f9e42211947e86dc53b93dbf1f4a7c602cba98f53579046ed675acd94d703",
    "precache": true
  },
  {
    "path": "./src/guide/markup.js",
    "sha256": "9c92e38cbfd21f638a46b0f1f62051cc58c2de8ac3f1fce05509dc7845a60061",
    "precache": true
  },
  {
    "path": "./src/guide/runtime-catalog.js",
    "sha256": "039416a8baf9b9ddeec7e5b152d6e264d796499600a10c779b200cdf35e35326",
    "precache": true
  },
  {
    "path": "./src/guide/view.js",
    "sha256": "cd5e2718a16c69a7f12a6cd78ca01359b64909683bce3c4c9b825497a3588552",
    "precache": true
  },
  {
    "path": "./src/hero-sprites.js",
    "sha256": "d4a98ededf41f83fa6d2c1ceb1d2bab40964819ec2b0968b42bbc1e438927122",
    "precache": true
  },
  {
    "path": "./src/hud-effects.js",
    "sha256": "daf123273fcc7e32bfb71c6e8b8f144715a7ee7835f333dee54d674bfdee1d0a",
    "precache": true
  },
  {
    "path": "./src/learning/articles/de.js",
    "sha256": "5e6f2a42db0baa39aed03bbdadc39f82cd413f16f975601603093541da2040a8",
    "precache": true
  },
  {
    "path": "./src/learning/articles/en.js",
    "sha256": "c78a859fc8da2f98b2ebf92ef5393066e1f39a176d80cf367d7490b206dde599",
    "precache": true
  },
  {
    "path": "./src/learning/articles/es.js",
    "sha256": "25765405ce1aea63334f5b7fe071f1dfde9f157bfa3e3568053b2723557f062f",
    "precache": true
  },
  {
    "path": "./src/learning/articles/fr.js",
    "sha256": "ee1fe2095e8d3fbd7866450d5b01bbf6b8e7228be21b082b9bedcfc03470e480",
    "precache": true
  },
  {
    "path": "./src/learning/articles/it.js",
    "sha256": "4510a35e6a15b4ce937eaf624ea3f2a3122aeb3060767617b8122a51b0702a39",
    "precache": true
  },
  {
    "path": "./src/learning/articles/ja.js",
    "sha256": "71c3591a66b915199a3175f582cc0695a1f66c92777a4d08aedcd8ae205da03f",
    "precache": true
  },
  {
    "path": "./src/learning/articles/ko.js",
    "sha256": "23f566a326833f0a3997526bfbb4afa667d6b1201a7aa8dd741563ec5256581f",
    "precache": true
  },
  {
    "path": "./src/learning/articles/pt-BR.js",
    "sha256": "cb7cbc691bd054d56d593692e8234f9cd02d3c2a80a5d578cd89ddbe3635f78f",
    "precache": true
  },
  {
    "path": "./src/learning/articles/ru.js",
    "sha256": "099fda3849ff87eadb7a5b25a9b6934752966b8eba806e4958a6bca176a58bfc",
    "precache": true
  },
  {
    "path": "./src/learning/articles/zh-Hans.js",
    "sha256": "e6080f59642e936314dcd4a9c713975d60698714805c19583a5bff211bcd6c3d",
    "precache": true
  },
  {
    "path": "./src/learning/catalog.js",
    "sha256": "84f980e80981e41c2757b16601702b8e829500b670bf720fcd4f7865e0464219",
    "precache": true
  },
  {
    "path": "./src/learning/comparisons/audio.js",
    "sha256": "ff8eefe5bb939d9c342403220afb72386571e4fcb9a383e5b145243b4a7cbde4",
    "precache": true
  },
  {
    "path": "./src/learning/comparisons/computing.js",
    "sha256": "d51ce683ef7a67755d7497c6fbab0dbcb26d85d07b000594370bc8b6d63ac4c4",
    "precache": true
  },
  {
    "path": "./src/learning/comparisons/game-workshop.js",
    "sha256": "f6d749f4afa41124158a418f1e6c4f881293e36707901a6949c81de9cfbd750c",
    "precache": true
  },
  {
    "path": "./src/learning/comparisons/game.js",
    "sha256": "385bd0e2eb194561e52dafda86a423afe599cf167ac79da4660dcbc8453012eb",
    "precache": true
  },
  {
    "path": "./src/learning/comparisons/math.js",
    "sha256": "e097775d36a55e39e172e6fe1d6f99d8bf7f118f10e1b11d3256c459475c31bb",
    "precache": true
  },
  {
    "path": "./src/learning/eq-exercise.js",
    "sha256": "11d687c75147a5ba0ff403bd3b5b862325e38139bee1234e0e408f6feb2e3194",
    "precache": true
  },
  {
    "path": "./src/learning/exercise-view.js",
    "sha256": "4cac7f4e496f36ef2fa3a459481c4fdc049c7671ab6f4059c05372d53f0fa23b",
    "precache": true
  },
  {
    "path": "./src/learning/exercises.js",
    "sha256": "e930a4e3cb74ede98b86631db2051af5c8b9b9ff389c3ea8764b123cc307965b",
    "precache": true
  },
  {
    "path": "./src/learning/messages.js",
    "sha256": "754037af83e0ff77379d60a062e32d8f691786a5df0ec11cd54f5fda4aceacd1",
    "precache": true
  },
  {
    "path": "./src/learning/practice-storage.js",
    "sha256": "aa93e9d14e1aecbf73b8a6eaf4f622dafd94e0dceb91c0f735c55318b68baea9",
    "precache": true
  },
  {
    "path": "./src/legacy-ambient-effects.js",
    "sha256": "17b3303a3434962620f6622f44865d950d13702731338d26c26889f40b95aa8f",
    "precache": true
  },
  {
    "path": "./src/legacy-visual-registry.js",
    "sha256": "2e83a79058c55fdec788bac14fc9e05bcc76fe96bb86b0d8b5b715751b8d70e1",
    "precache": true
  },
  {
    "path": "./src/legacy-visuals.js",
    "sha256": "f8ec487b9b6eca9207db779e29cb0766a0626133706fefe301552b63fd255ae0",
    "precache": true
  },
  {
    "path": "./src/localization/candidates/challenge-dungeons.js",
    "sha256": "d3447be1b23471b99d50dac52784a8a805ec74ba72d77094cee5206879cc0eb2",
    "precache": true
  },
  {
    "path": "./src/localization/candidates/challenge-play.js",
    "sha256": "192cb7ecdfc7f8495cf13a5c6766f2d2235cdb6126f1462bdf4543e079ec32dd",
    "precache": true
  },
  {
    "path": "./src/localization/candidates/combat-music-display.js",
    "sha256": "dcb2c7ce6490486576b4803b95fcdebcc5cf019dac561c46d9cabb75d24d52b9",
    "precache": true
  },
  {
    "path": "./src/localization/candidates/combat-music-effects.js",
    "sha256": "253d9f13661b9e37219e875f739ac0c933287eae5c93da954488f11666f8aadb",
    "precache": true
  },
  {
    "path": "./src/localization/candidates/combat-music-player.js",
    "sha256": "2e2782234ed01049a3386d7a69eedfa544146ccd31c4bd26c1b1b531e0220703",
    "precache": true
  },
  {
    "path": "./src/localization/candidates/combat-music-runtime-ui.js",
    "sha256": "781427a7018d24c0265c48f3ec07496c4ba0a78031f58087cd2d865d8cbc68c7",
    "precache": true
  },
  {
    "path": "./src/localization/candidates/combat-music-runtime.js",
    "sha256": "214ee985235aeef2ace3aea5dea49fa3515f5d9c952e2cf39dfcd0201f774bda",
    "precache": true
  },
  {
    "path": "./src/localization/candidates/combat-music.js",
    "sha256": "56351d22fcc57f1cb3dd2017cc0e6e51fbf84806558647617246a72e1a366f6c",
    "precache": true
  },
  {
    "path": "./src/localization/candidates/detail.js",
    "sha256": "4176b6f213b3cbeb8d9029d0ac10b96b4f58ea79e4299c72d091588a1775c1c4",
    "precache": true
  },
  {
    "path": "./src/localization/candidates/editor-scene-appearance.js",
    "sha256": "aa60067a1369894b907b0912a0eea9282861444220595a2896b4ff64adb5cbe8",
    "precache": true
  },
  {
    "path": "./src/localization/candidates/editor-scene-materials.js",
    "sha256": "672e61bee5475ec546c01ddb01c8d6c4812fc442dc1419afb96134a140e1896c",
    "precache": true
  },
  {
    "path": "./src/localization/candidates/editor-scene-settings.js",
    "sha256": "d9ba4b946840f394869dda3fa7b7e282bbbacd39c700a3cc8c81b3a333f116bc",
    "precache": true
  },
  {
    "path": "./src/localization/candidates/editor-scene-validation.js",
    "sha256": "e5743c7f4d0a1dc581bc4171632f94d79a013c69d32c087092a1d5e88b45441b",
    "precache": true
  },
  {
    "path": "./src/localization/candidates/editor-settings-copy.js",
    "sha256": "88fff14da16a182ebc709c1ee11c9697c338b33655f63d650c91702de3fa9bba",
    "precache": true
  },
  {
    "path": "./src/localization/candidates/fantasy-fixed-descriptions.js",
    "sha256": "3e7c889895a721dd63a1261dd43ecd55460824213c1115c6d08a7d6b35f9f8bd",
    "precache": true
  },
  {
    "path": "./src/localization/candidates/fixed-descriptions-10-13.js",
    "sha256": "221ac161927702bddb35ac264eff860277b71785eb18f15c26191da07a90c534",
    "precache": true
  },
  {
    "path": "./src/localization/candidates/fixed-descriptions-14-17.js",
    "sha256": "efe6fbda33d7735d7a85dffc9d3c2dbf2d1a4dcb40d28e0e91967158e2366655",
    "precache": true
  },
  {
    "path": "./src/localization/candidates/fixed-descriptions-18-21.js",
    "sha256": "8597e9f205583f978c03331a0c43e0c8d284f279b83235d8619eda57bdb060d5",
    "precache": true
  },
  {
    "path": "./src/localization/candidates/fixed-descriptions-22-25.js",
    "sha256": "148494c69632cf769986ee344afcdf8809fabfec48442a100e5d4744f78a27db",
    "precache": true
  },
  {
    "path": "./src/localization/candidates/fixed-descriptions-26-29.js",
    "sha256": "802238088ee2ee68ec3608cce93c5e0df63ac8183d667386df56a912ffd9e466",
    "precache": true
  },
  {
    "path": "./src/localization/candidates/generation-biomes.js",
    "sha256": "9fa6731070ae1262f4276a7232409b15a498b7da902020c5c178dc1827947cc3",
    "precache": true
  },
  {
    "path": "./src/localization/candidates/generation-names.js",
    "sha256": "dec432092a0617421678d6706042a57cc9db2059776410278a4944ae3189d9fe",
    "precache": true
  },
  {
    "path": "./src/localization/candidates/generation-research.js",
    "sha256": "77c534a775894cd579a04e785ceb233084b4c7b41ed746311e5b9588611853ba",
    "precache": true
  },
  {
    "path": "./src/localization/candidates/generation-worlds.js",
    "sha256": "d21f5477655766eeebac329cf38f93ac2d488531c447fdd47076405a73ba8d4a",
    "precache": true
  },
  {
    "path": "./src/localization/candidates/guide.js",
    "sha256": "90f37a10514bdd0bbbadadab66911414796b282618ff337960cf28fdf82866e6",
    "precache": true
  },
  {
    "path": "./src/localization/candidates/index.js",
    "sha256": "f2ecf2184f5dd9e674ef20abb5a0e8ec5142e16c467760feb759a9ccb12cefc0",
    "precache": true
  },
  {
    "path": "./src/localization/candidates/learning.js",
    "sha256": "6fac1e5b7ee1be3572a1bf6ea432566ea3ebc1d927850695abd1433b7dc2e28d",
    "precache": true
  },
  {
    "path": "./src/localization/candidates/legacy-appearance.js",
    "sha256": "81d1ae060b8f8d8e04c36ce4f0ebdc7a7b3981a89340bd965cdbb79a6f71b88c",
    "precache": true
  },
  {
    "path": "./src/localization/candidates/lta-final.js",
    "sha256": "e53d9d5fc472df532ee6351fba751c152a41ab97cd9c20744de037ecf13d209a",
    "precache": true
  },
  {
    "path": "./src/localization/candidates/menu-shell.js",
    "sha256": "2c64408ec2fc6374be61ef7036fd80a631c7d2785e3ac9050cfde8569d56c084",
    "precache": true
  },
  {
    "path": "./src/localization/candidates/menus-research.js",
    "sha256": "53ae2fc47fae71af79ff02fab726db6ff4a2c0f3a5871324954bec827faaf1e2",
    "precache": true
  },
  {
    "path": "./src/localization/candidates/mod-startup.js",
    "sha256": "96d7442b6e52f0b2edc5d0401acae46d8c63dac3fbf02b7da04472a350cc3e7f",
    "precache": true
  },
  {
    "path": "./src/localization/candidates/navigation.js",
    "sha256": "2c460276d8b9f5884a51314e0346d7cf957bea87c2a6be7d53e58f8caa7834ef",
    "precache": true
  },
  {
    "path": "./src/localization/candidates/official-fixed-description.js",
    "sha256": "9e20f53fff8ed63ff99b486819212b7c3d14dd4463f2d6097cc934024c89ab93",
    "precache": true
  },
  {
    "path": "./src/localization/candidates/official-fixed-maps-10-14.js",
    "sha256": "b6d4a18c7c44c5067e037ca07efebc5310b30201186231f1fac06745a869c8e3",
    "precache": true
  },
  {
    "path": "./src/localization/candidates/official-fixed-maps-15-19.js",
    "sha256": "6989fe5431e2e2ced574d5a5e88c5d37579d951a96c41d85a9bb6712814e4aef",
    "precache": true
  },
  {
    "path": "./src/localization/candidates/official-fixed-maps-20-24.js",
    "sha256": "b72349faec947191dd08ae7f0b89faed8bf5bca535727258735ffbb0cced8e84",
    "precache": true
  },
  {
    "path": "./src/localization/candidates/official-fixed-maps-25-29.js",
    "sha256": "db473059a3d85152bfd1691b588cc66207f7d3cd17f68df70e96160825fa2207",
    "precache": true
  },
  {
    "path": "./src/localization/candidates/official-worlds.js",
    "sha256": "f595d35d1b72e1bce1db6fd52c9e7dea62078abe14329686069743a10ae88b5f",
    "precache": true
  },
  {
    "path": "./src/localization/candidates/pause-result.js",
    "sha256": "d09c9385fc0c7372e6fae1bbbdced6472bc8ae74c2f70fd90d822d478668487a",
    "precache": true
  },
  {
    "path": "./src/localization/candidates/research.js",
    "sha256": "59916935477ebf44c1a69e78cb963578c84f9ddc2c7819f1f00145ea5768a9e4",
    "precache": true
  },
  {
    "path": "./src/localization/candidates/save.js",
    "sha256": "f7af8d82dc699c70b144e9b1dd3199c482019ae6719c1aa4bbe5f2ccd7d7d2ec",
    "precache": true
  },
  {
    "path": "./src/localization/candidates/travel-blockdim.js",
    "sha256": "941d791cfa8d2b06ef68658e0b177368a152c8442b5a863e7b026b57de35568b",
    "precache": true
  },
  {
    "path": "./src/localization/candidates/travel-dialog.js",
    "sha256": "239e79cb40a2213baff9fe46521c9c24f627b03fcfc4a6c663fa34be536d351a",
    "precache": true
  },
  {
    "path": "./src/localization/candidates/travel-display.js",
    "sha256": "ed80533355547111a1c173751000bf6aaaf779e5269a3aa99827ac73f89e28af",
    "precache": true
  },
  {
    "path": "./src/localization/candidates/travel-generation.js",
    "sha256": "92161f1bd6f2f0b612ae7e9335f7803dd1dc4bc5270dcba07e8aff899cc3b058",
    "precache": true
  },
  {
    "path": "./src/localization/candidates/travel-save.js",
    "sha256": "1eb38d1effe8b3c12ee6b31fc0ffd706dfb20bc2b48b1e7273cec47877af964e",
    "precache": true
  },
  {
    "path": "./src/localization/candidates/travel-storage.js",
    "sha256": "a5961ea0ff7b50aa95b44f02efe395af884ba6c2e4cb566ccac25917bf6c523f",
    "precache": true
  },
  {
    "path": "./src/localization/candidates/tutorial.js",
    "sha256": "af479ff4bf0dca96ec4ce8fa8bb8c69c54ac8f8a74d7b59b6135deac7ba29b32",
    "precache": true
  },
  {
    "path": "./src/localization/candidates/workshop-interface-edit.js",
    "sha256": "d077d350cc90d76bac529e5668b5e91dfe22a54adb078bd6fe4f16a94a546bdf",
    "precache": true
  },
  {
    "path": "./src/localization/candidates/workshop-interface-file.js",
    "sha256": "56743d3dc1f45251582eedea24e31a28c6f6bb010eb867fce5f4dda33bf3e776",
    "precache": true
  },
  {
    "path": "./src/localization/candidates/workshop-interface-fixed.js",
    "sha256": "80d7651b9de964098e9917d1775159622363974f09b8163ad144ba3e349d11fe",
    "precache": true
  },
  {
    "path": "./src/localization/candidates/workshop-interface-operation.js",
    "sha256": "65e19d2c5641cdae6c974a49cd13b0689483b319937808e96dcbff3ec6bac02b",
    "precache": true
  },
  {
    "path": "./src/localization/candidates/workshop-interface-panel.js",
    "sha256": "8e34f0f085a96e9b77743d0dc455b3d6920810f203f0f00a1a9bd54510101bfa",
    "precache": true
  },
  {
    "path": "./src/localization/candidates/workshop-interface-runtime.js",
    "sha256": "e877397bdd530624ee2b4fb794a3103d5b4152d701e16e7aff5ebfe77996e5da",
    "precache": true
  },
  {
    "path": "./src/localization/candidates/workshop-interface-sandbox.js",
    "sha256": "66b6fa30bfe1e0c42f13cd84ff3e5a2c81af34368e95e89ee529137925e1dc27",
    "precache": true
  },
  {
    "path": "./src/localization/candidates/workshop-interface-tools.js",
    "sha256": "f93a6e48be2ea8d1a8fc0b4940431a8b01926f4bfc5a1e0943acc4194b90fd49",
    "precache": true
  },
  {
    "path": "./src/localization/candidates/workshop-interface.js",
    "sha256": "e7f0cd00542136374774ea2d143a993e1c683a965bbec651d995a426b7a38461",
    "precache": true
  },
  {
    "path": "./src/localization/candidates/workshop.js",
    "sha256": "c1c43929c89422723ba1dd08fc1b2b1318127b745291480e9e752a98d75d09f0",
    "precache": true
  },
  {
    "path": "./src/localization/dom.js",
    "sha256": "0d4bc11feaa4dd98febc779eeefd18f5b7f1a86cfeae6aef70b6e700fe9a5452",
    "precache": true
  },
  {
    "path": "./src/localization/index.js",
    "sha256": "a6903899681c5ea2dd4d03b336acfba5a76c0b9f466a806e27575fdaf5defc7f",
    "precache": true
  },
  {
    "path": "./src/localization/ja-blockdim.js",
    "sha256": "1b90f83d2b95a81b00a2e58e783864e0049cd3436a6cbf7564dc212c30557345",
    "precache": true
  },
  {
    "path": "./src/localization/ja-challenge-play.js",
    "sha256": "eaecfb6df6e76e027278760a31ded6c1b8de4121b4194fafd33a4e55b548adab",
    "precache": true
  },
  {
    "path": "./src/localization/ja-challenge.js",
    "sha256": "a2cbb1845870dcad9a972f08ef060f97369609570dd16e405af38f8eeb4b878d",
    "precache": true
  },
  {
    "path": "./src/localization/ja-combat-controls.js",
    "sha256": "932f8c59967cc1662b19614ddb0ca0c11eae07d6cd8e01e8ad4f0a35f8c8b652",
    "precache": true
  },
  {
    "path": "./src/localization/ja-detail.js",
    "sha256": "1f66b278f43a4516172284ba7360cf512f220038300d7848413891aedcdbf42d",
    "precache": true
  },
  {
    "path": "./src/localization/ja-file-handoff.js",
    "sha256": "62e037d1aed3b834cb23eecf0f51e5501b251a5b76ce3745a651cd47a43b869a",
    "precache": true
  },
  {
    "path": "./src/localization/ja-generation-display.js",
    "sha256": "eade54e966022b1e2a8cdb3258f8b4af740a2088d6431a7807fbbea5ac12ad75",
    "precache": true
  },
  {
    "path": "./src/localization/ja-generation-names.js",
    "sha256": "af25e52ce2f90cd3318a6c4586422b79cf5545a7a5978ed621fbd7716f5f15ff",
    "precache": true
  },
  {
    "path": "./src/localization/ja-hero-display.js",
    "sha256": "198d55d19bd71e182cbfdce381208edab24e9e7eaa2ce5b09109676afa631f99",
    "precache": true
  },
  {
    "path": "./src/localization/ja-legacy-appearance.js",
    "sha256": "2e19a8419943ed60e7f746ee47870d63f9133cc8239342eb127f16314a18ae10",
    "precache": true
  },
  {
    "path": "./src/localization/ja-map-display.js",
    "sha256": "b5a637423c3e5044afd197f28b48dffde5bd7bd0d249a3d5d94c04ad5bade06d",
    "precache": true
  },
  {
    "path": "./src/localization/ja-mme-entry.js",
    "sha256": "253580f570d785409a0b33afea9c1a83d28c437307b946477c1671dfc98a6b45",
    "precache": true
  },
  {
    "path": "./src/localization/ja-mod-bulk.js",
    "sha256": "148103f3fb8e37e22f77e80b89beb9510994ac81196d4f585bb8019c04ec841a",
    "precache": true
  },
  {
    "path": "./src/localization/ja-mod-manager.js",
    "sha256": "5f2ee243fb6c6994fdf9fd91d190f2be79d7dd9b5cd03161989dbf869053aaf0",
    "precache": true
  },
  {
    "path": "./src/localization/ja-mod-runtime.js",
    "sha256": "7599f04f9fb12f92e835445f2c4412a55455291203905f1779d52d67396c325d",
    "precache": true
  },
  {
    "path": "./src/localization/ja-music-display.js",
    "sha256": "6f1fa7532e164c1a496a7015c237f5ded71ecb446a2508fbb9d2e5c71faca04b",
    "precache": true
  },
  {
    "path": "./src/localization/ja-music-runtime.js",
    "sha256": "b65e48106a49f1438c864f23099cca65656cc29577877f06944acbcf733f58b9",
    "precache": true
  },
  {
    "path": "./src/localization/ja-music.js",
    "sha256": "e27f9653cd857408c177acbc4f645b592a4bd58815dcadc566eed60e7561cd3a",
    "precache": true
  },
  {
    "path": "./src/localization/ja-official-fantasy-fixed-description.js",
    "sha256": "ada17276faa318be06208a9b2d708f278c2e63acbd942186ba11b38280558da9",
    "precache": true
  },
  {
    "path": "./src/localization/ja-official-fixed-description.js",
    "sha256": "1f0ad4aedda9076d77417a823dcd5a39e18928bc6eee13cc171ad22195b1563b",
    "precache": true
  },
  {
    "path": "./src/localization/ja-official-worlds.js",
    "sha256": "437cd4e7cefa176d78c9d7fde166c08415aa7aae904cb4e3fdcbadcf16896f4a",
    "precache": true
  },
  {
    "path": "./src/localization/ja-pause-display.js",
    "sha256": "331b59454b567c14451445108f98493804cc6ea1f37b0409e5b6410740a43f01",
    "precache": true
  },
  {
    "path": "./src/localization/ja-pause.js",
    "sha256": "38baf7681a892dca0f46cfa98049cea1183d79f9402486697db229088886afe2",
    "precache": true
  },
  {
    "path": "./src/localization/ja-player-menu.js",
    "sha256": "270577303b7c3f3da0cad5d96574e6d0bbdb51550c6a1b6e1f225eb21201223d",
    "precache": true
  },
  {
    "path": "./src/localization/ja-research-flow.js",
    "sha256": "3b805fa5a01f372158a430b34a8352275934e886e116be63d77be64c73eabb5d",
    "precache": true
  },
  {
    "path": "./src/localization/ja-research.js",
    "sha256": "bf06be1eae4cf4e1a31d33ef2c1afc2b558fae3b8b899c36d8608b2140e119e7",
    "precache": true
  },
  {
    "path": "./src/localization/ja-runtime-ui.js",
    "sha256": "1aa5edba441ab9cdd72f60971dc5ad4f781d2340e6115c402cb8f7b865d15b52",
    "precache": true
  },
  {
    "path": "./src/localization/ja-sandbox-display.js",
    "sha256": "040a08ef0cb88244a02d7c0a78d65d418c9a82d8e395ddca9a8ab9b7a30a8834",
    "precache": true
  },
  {
    "path": "./src/localization/ja-save-flow.js",
    "sha256": "917f0609f434bb5ff86988263d31bd9f64e308d7e604b04b7d456398ee28fd24",
    "precache": true
  },
  {
    "path": "./src/localization/ja-save.js",
    "sha256": "61a74dca73259d584b176d32e304bcfd3c0a41f5fca65236e9f247561cc90809",
    "precache": true
  },
  {
    "path": "./src/localization/ja-shell.js",
    "sha256": "691cf58189e48032a22340e29d42eee5b252f5e6247c1eac98a523e5c6be538a",
    "precache": true
  },
  {
    "path": "./src/localization/ja-support-screens.js",
    "sha256": "c05907aef87baf2a88dce9cf7aad706a5156187011a3ee267199b005b2cad4a4",
    "precache": true
  },
  {
    "path": "./src/localization/ja-travel-display.js",
    "sha256": "16490ae7f41998625eb30b07a715a067477279da9523c500e3fc0aeea11f5b85",
    "precache": true
  },
  {
    "path": "./src/localization/ja-travel-runtime.js",
    "sha256": "8250c0413c78d3cc5c4cb843f45749464a80dcc658eb2ba0148bf8ad1452ad16",
    "precache": true
  },
  {
    "path": "./src/localization/ja-workshop-color.js",
    "sha256": "e26df7578c17bbed12c4275e572fb36a52f7f033bd6b59a2db9c18b619387ebf",
    "precache": true
  },
  {
    "path": "./src/localization/ja-workshop-edit.js",
    "sha256": "f98e275f133443fde84dba40c7c8fb82c03c31f8ed0a96f3fbf766bbfd4ed181",
    "precache": true
  },
  {
    "path": "./src/localization/ja-workshop-file.js",
    "sha256": "41e2de920517eb5fbd0017ecaee53c80c1528bbc260d90f2346104597bc79a07",
    "precache": true
  },
  {
    "path": "./src/localization/ja-workshop-flow.js",
    "sha256": "d0e34ea06c24cd8bb52b0da095d2136865d74e253dd82eefa8ddd665661d28a9",
    "precache": true
  },
  {
    "path": "./src/localization/ja-workshop-materials.js",
    "sha256": "40abc28913b8518d96632318652af900cd6961e5be6ab5f9a7ac78d2aa52f4d7",
    "precache": true
  },
  {
    "path": "./src/localization/ja-workshop-operation.js",
    "sha256": "87a3e66935f29023d2f30afeb18225fd8c1ba7c0893bf94e6b5c8588356ed53b",
    "precache": true
  },
  {
    "path": "./src/localization/ja-workshop-panel.js",
    "sha256": "78673830f0397793be475473a963059c3a72a677b64ad98f2e1f75598383515c",
    "precache": true
  },
  {
    "path": "./src/localization/ja-workshop-runtime.js",
    "sha256": "50e30281d05a5c5209aba33b16a99dc8a48bed87ac99aa746d6a1fa207d4fc0f",
    "precache": true
  },
  {
    "path": "./src/localization/ja-workshop-scene.js",
    "sha256": "76eb0f5ab54bb1613eecfd36009eb3adbe3a45f3942f37f46029058916bff4f8",
    "precache": true
  },
  {
    "path": "./src/localization/ja-workshop-stairs.js",
    "sha256": "a99568eb29038d40cca437e2e9083d056b728844e07590cc30a26889c0ea195b",
    "precache": true
  },
  {
    "path": "./src/localization/ja-workshop-tools.js",
    "sha256": "3d73e3441615159fe34f720083b9089ce530b319e08a885caedccf2d73df686a",
    "precache": true
  },
  {
    "path": "./src/localization/language-copy.js",
    "sha256": "cbe08ad34068ceefa65b77841518838638b51b0ce3576f0b978a194e070524d0",
    "precache": true
  },
  {
    "path": "./src/localization/language-picker.js",
    "sha256": "9409a16befe2efd606987fab8c56586f672243e820020a596514a4c570432d60",
    "precache": true
  },
  {
    "path": "./src/localization/legacy-generation-captions/index.js",
    "sha256": "e98c39584e857d951620ca2ee01396f6f27be8978fd01b03abc63d46f5348dae",
    "precache": true
  },
  {
    "path": "./src/localization/legacy-generation-captions/part-1.js",
    "sha256": "5fd045dc5a07711bbb81fc207d652a3a3eee67020412c51a2c799d44bb2bf005",
    "precache": true
  },
  {
    "path": "./src/localization/legacy-generation-captions/part-2.js",
    "sha256": "d457c63c5a52dc7b9ce1f78ccaaf16a0ef8ec567d3fbd8a4b55ea8f167dedc68",
    "precache": true
  },
  {
    "path": "./src/localization/legacy-generation-captions/part-3.js",
    "sha256": "87722adb115d3adf641ede8743fb74996eef45465d0885140cee5463b34a18ca",
    "precache": true
  },
  {
    "path": "./src/localization/legacy-generation-captions/part-4.js",
    "sha256": "79475951d43bcbb91f761c9cb18d50b9ee172649afdd639ff1c7f108e8546b5d",
    "precache": true
  },
  {
    "path": "./src/localization/legacy-generation-captions/part-5.js",
    "sha256": "507152fb501a5ffbec352a9d54fcd2b9049216cb6d53caf1a98fcc5f12c39d8c",
    "precache": true
  },
  {
    "path": "./src/localization/legacy-generation-captions/part-6.js",
    "sha256": "13a15b15244c5346c6519ffae338a762de1c1a11700cb4b80af19ba0ab62161b",
    "precache": true
  },
  {
    "path": "./src/localization/locale-preference.js",
    "sha256": "9b604840671374f91e7ef3c7de573063cdaf2506f2c4f9fd0876f76956e47ecf",
    "precache": true
  },
  {
    "path": "./src/localization/locales.js",
    "sha256": "babbeccb58e1fa13f1cd28682ba4a2529c84db4864d6d2746a356a2886b90928",
    "precache": true
  },
  {
    "path": "./src/localization/mme-floor-chapter-names.js",
    "sha256": "e9b679c257c15d2e836c515ef8fa67fbde1ecf114b59fcd295dbe7a847b87f1c",
    "precache": true
  },
  {
    "path": "./src/localization/mme-floor-chapter-names/names-01-02.js",
    "sha256": "737909178a38978f976a4015012dd6435eec2d6d53791b27ec0b7f30cdc7f996",
    "precache": true
  },
  {
    "path": "./src/localization/mme-floor-chapter-names/names-03-05.js",
    "sha256": "9894e82eba83054a503d02c79f9a971ebeb4dfcea4abc4990b7311b58f8b40ae",
    "precache": true
  },
  {
    "path": "./src/localization/mme-floor-chapter-names/names-06-08.js",
    "sha256": "dcf95f9d959e38029325a53231d25f7111c583eed8d6244f45c993c579c97cd3",
    "precache": true
  },
  {
    "path": "./src/localization/mme-floor-chapter-names/names-09-11.js",
    "sha256": "ed8448d152462b758e9eead5054ef9ed7c1470f168f13f378d5d4b9d11f313d2",
    "precache": true
  },
  {
    "path": "./src/localization/mme-floor-chapter-names/names-12-14.js",
    "sha256": "694482b01fa28a0300c5af55ce9a5173ce52e0c869426422b66b467c12d49e01",
    "precache": true
  },
  {
    "path": "./src/localization/mme-floor-chapter-names/names-15-17.js",
    "sha256": "311626014f1ed37e59731561500fa3c916e606eeabb7a6911527414eb596d140",
    "precache": true
  },
  {
    "path": "./src/localization/mme-floor-chapter-names/names-18-19-24.js",
    "sha256": "c77802309ed79da3d98b2de550bd2ba6fd73f341453ae1e5e1651ca011d979ed",
    "precache": true
  },
  {
    "path": "./src/localization/mme-floor-chapter-names/names-20.js",
    "sha256": "8ffdb65ea91fed41e3eeca0df2bb4668c102816a0a3b3177cfb017891db7b372",
    "precache": true
  },
  {
    "path": "./src/localization/mme-floor-chapter-names/names-21-23.js",
    "sha256": "fc2608ac2a567e9f071990b975b7019254018d3ce17e6704cb70e2bba4bb72be",
    "precache": true
  },
  {
    "path": "./src/localization/mme-world-names.js",
    "sha256": "0c514e5ef96ce241049020bff019c24e6704fc2e2fcc78d1fc0e3e08fb799c0b",
    "precache": true
  },
  {
    "path": "./src/localization/mme-world-names/names-01-06.js",
    "sha256": "40465546537b5eccf3851ee742d4a70db97cc7e54285dd33b08904edfd6c3d2d",
    "precache": true
  },
  {
    "path": "./src/localization/mme-world-names/names-07-12.js",
    "sha256": "70b9eff5ee833e6a87094d9cf8590d5c8a98b2d3d844f05f94104cff91446223",
    "precache": true
  },
  {
    "path": "./src/localization/mme-world-names/names-13-18.js",
    "sha256": "93f3e009e8f5b640a12bce20aad47cc8e1d06331e93d29617b5961b96c9064ec",
    "precache": true
  },
  {
    "path": "./src/localization/mme-world-names/names-19-24.js",
    "sha256": "4d4a8470d38876ec0790a71e6274373dbd9045468bfd978d30a7823bf822d6c1",
    "precache": true
  },
  {
    "path": "./src/localization/native-review.js",
    "sha256": "7e5228b6c6257dc3c3f8ee6470c8597f78adcf7fc795c59b0e109c396412821a",
    "precache": true
  },
  {
    "path": "./src/localization/official-detail-captions/fantasy-generators.js",
    "sha256": "2a1be13e3c9c58c82f2598823418a840c5716438e30b0033b8aef3725ffcd5db",
    "precache": true
  },
  {
    "path": "./src/localization/official-detail-captions/fantasy-recipes.js",
    "sha256": "a8e6802c4fe27454566529c0a7e95cbde3eeef537075731c1a2386e3f460edf1",
    "precache": true
  },
  {
    "path": "./src/localization/official-detail-captions/index.js",
    "sha256": "540ffeaa4b5930b63b7917e54f6a12e7487bb006d01cc490327ab6936098fc66",
    "precache": true
  },
  {
    "path": "./src/localization/official-detail-captions/mme-geography.js",
    "sha256": "c0898618d84b104106d022d0c93a9cb54fc84aee31359368eb32592b9b73da19",
    "precache": true
  },
  {
    "path": "./src/localization/official-detail-captions/showcase-research.js",
    "sha256": "dca0d92233b0d3820f8a052192b847b8a8dfed74ac13da685fdae2e18797ccc0",
    "precache": true
  },
  {
    "path": "./src/localization/official-detail-captions/worldgen-biomes.js",
    "sha256": "4550251371b1a44e1e4f988046378b21c26540420ee138beb1b514cfc3981c2f",
    "precache": true
  },
  {
    "path": "./src/localization/official-mod-display.js",
    "sha256": "efa22fb3b702e83e3d8d1a56bdeb5d065e63ce51df4fa5149a19d8d4eb053851",
    "precache": true
  },
  {
    "path": "./src/localization/official-workshop-authored-labels.json",
    "sha256": "75c14cb8dab88aec11e3c1a1bee9ab4b4722500fb8a4ba1b506a5b36cd35e281",
    "precache": true
  },
  {
    "path": "./src/localization/official-workshop-id-labels.js",
    "sha256": "f6e5e81dfaf4e164237e342bb6b962f8c633f166867f2f9ede9b7a4d961bcfd7",
    "precache": true
  },
  {
    "path": "./src/localization/published-dictionaries.js",
    "sha256": "8949d6a9ebfe95cb9a6d66964d189bb2628323cfb2abaa3879ac0dee0d6783f7",
    "precache": true
  },
  {
    "path": "./src/localization/published/de.json",
    "sha256": "ce4dc75dea47e12990fd10591cb3fc294bd2bd62c7ddfce9040876ae28d163c3",
    "precache": true
  },
  {
    "path": "./src/localization/published/en.json",
    "sha256": "054d2925f35bf954c89c2098e3ccbe9a1bc0eeb790bc1bc538e1a7c16cf0fd09",
    "precache": true
  },
  {
    "path": "./src/localization/published/es.json",
    "sha256": "8e71c1fdf51916e6e19dea6fbd49eb0fbb0b915052184a7829ae05a134c9289d",
    "precache": true
  },
  {
    "path": "./src/localization/published/fr.json",
    "sha256": "1625ee24088ed63a6e42e40f1564112a68a9e588b12482fba31eb3f2329ff1f0",
    "precache": true
  },
  {
    "path": "./src/localization/published/it.json",
    "sha256": "6f72b9dd814cce170cd1d8596c06ac21f45e1eb931d836ca9238a2f3e26e0f8c",
    "precache": true
  },
  {
    "path": "./src/localization/published/ko.json",
    "sha256": "bc6b4046ec74ae72e872dd72439bba245ed39389a7cb9c7c26e7c19a034f8126",
    "precache": true
  },
  {
    "path": "./src/localization/published/pt-BR.json",
    "sha256": "c37fd52a7b1366e1a58b73f47d3bafa10a54a9d1c5e3489ba248ba0941e70dcb",
    "precache": true
  },
  {
    "path": "./src/localization/published/ru.json",
    "sha256": "6041d96847dfcee3447a5a71147953451b99e6c5f51ec8692b85f1e6079bf49b",
    "precache": true
  },
  {
    "path": "./src/localization/published/zh-Hans.json",
    "sha256": "4849df51be21378e87453cbb093ba4bc4d661dbd257f6e63c53b55a09a7f92f3",
    "precache": true
  },
  {
    "path": "./src/localization/runtime.js",
    "sha256": "9a1b8e0e5c126b2071f10bee6856ca0053b45d17b463e66c0c7f9f5a5bc4a654",
    "precache": true
  },
  {
    "path": "./src/localization/workshop-catalog-labels.js",
    "sha256": "60690463d0d8ab89ea7c5203813c5932484e1464884a33861b1cc921ebe4b52c",
    "precache": true
  },
  {
    "path": "./src/localization/workshop-stock-labels.json",
    "sha256": "8d29492404a5193a0fd22b28b4310049d49bd0d63d3119b6bbf7556e6e926cd5",
    "precache": true
  },
  {
    "path": "./src/main.js",
    "sha256": "8c5e3b583682757986d730f81bd57d634d93b66d9ab27f5bea61355edf3f10f9",
    "precache": true
  },
  {
    "path": "./src/math.js",
    "sha256": "4add2632972d7fc65700abe88ace6ba97fc42654cdacd095287a4061b4a34cea",
    "precache": true
  },
  {
    "path": "./src/menu-dialog.js",
    "sha256": "e3762c07b13c170d0d8ff9e00e74a94f320bde35a876cfc7d9500029b300252d",
    "precache": true
  },
  {
    "path": "./src/menu-ui.js",
    "sha256": "5271a2e25797672bfc9762a184c62205c1c093776b885d2f287fe0f868a0be47",
    "precache": true
  },
  {
    "path": "./src/mme-b6-fixtures.generated.json",
    "sha256": "a70360842b8076e57e5026a9617108fd01eb9fbecc2ae8352937a03a3ceae139",
    "precache": true
  },
  {
    "path": "./src/mme-b6-fixtures.js",
    "sha256": "56b316c8ecc0a1b0d3c0bb4462ad1c2d0016dbc626f383860448b6ecda240369",
    "precache": true
  },
  {
    "path": "./src/mme-browser-install.js",
    "sha256": "641364a2c7cab72235110d9d22f29b5bb415dd32e19e4e11dea4a76d674340e8",
    "precache": true
  },
  {
    "path": "./src/mme-catalog-marker.js",
    "sha256": "fdeddf8ffdd159cfd6ce2836c7c3f566110ad8b3658f62dd424d8bc0e58cf0d0",
    "precache": true
  },
  {
    "path": "./src/mme-catalog.js",
    "sha256": "facc835c3c8402e5e0151956189c0a6c31297bac12852afe3a85eebcc8fbf3ff",
    "precache": true
  },
  {
    "path": "./src/mme-category-compatibility.generated.json",
    "sha256": "61182210195e2358507fd495e3637121cb56cabeceab8939d9c0de3589417d87",
    "precache": true
  },
  {
    "path": "./src/mme-content-producers.js",
    "sha256": "91049f53ce173c9e39468c0dbf0815a935189dd7fecf6c62d32d763812ba90d0",
    "precache": true
  },
  {
    "path": "./src/mme-core-compatibility.generated.json",
    "sha256": "68ac8f848eddc6bef51b15bb40e4920336c60929d3a78efcdace5611233a62de",
    "precache": true
  },
  {
    "path": "./src/mme-current-checkpoint.js",
    "sha256": "8bc34fc3cc5cf4e2cdddcb89121877804f734a334147e60ceb83554a46862f4c",
    "precache": true
  },
  {
    "path": "./src/mme-current-hybrid.js",
    "sha256": "72165d9c76857cec7137a1d9535bda1db0beef1cfaa1e79e81f175ae01e2df91",
    "precache": true
  },
  {
    "path": "./src/mme-current-overlays.generated.json",
    "sha256": "0877e6491c6b2b9a847c3579f9f3bf3aaacc167f0f3a1187321f4db2e2010c07",
    "precache": true
  },
  {
    "path": "./src/mme-current-pool.js",
    "sha256": "633a0747c03b0ae0650bebdc9ac21fbde6b44d7d793ebaf68072c09ae90b4ac4",
    "precache": true
  },
  {
    "path": "./src/mme-dependency-history.generated.json",
    "sha256": "180c1083578cb13ead6a9dd2ea0ae1b4a624e16ae098971525c8c5e3f111ebf6",
    "precache": true
  },
  {
    "path": "./src/mme-distribution-catalog.js",
    "sha256": "a1bd2dc70390a3ad654885c26cdd618bb3ec449716db65c584d74227f67b48dd",
    "precache": true
  },
  {
    "path": "./src/mme-distribution-source.js",
    "sha256": "420ce8b9f21fb22f759534f2cc38dc1ae90f615aeb792a706992e317c883b34d",
    "precache": true
  },
  {
    "path": "./src/mme-distribution.generated.json.gz",
    "sha256": "063f0cc80f44204acbe0ec0234077ff2a935d4fa4ff6346089a1c84b8c387e07",
    "precache": true
  },
  {
    "path": "./src/mme-entry-ui.js",
    "sha256": "521575714fd4436c290a1f2b5077c8190d2f326ca2b118b050b91c0282505dee",
    "precache": true
  },
  {
    "path": "./src/mme-hybrid.js",
    "sha256": "9c7313d4c7b399ae44fa4c2694fcc77fbb4eee817619a856b2f9e516d2960fd1",
    "precache": true
  },
  {
    "path": "./src/mme-identity.js",
    "sha256": "f8b3525fefa6fd877f7a719145d6a4768a30ce5ae6890e8def8d04c68c491829",
    "precache": true
  },
  {
    "path": "./src/mme-nature.generated.json",
    "sha256": "1de1875e409fd5787a84f2c664d6fe0b76da419f4447333303164a78ea2bcb10",
    "precache": true
  },
  {
    "path": "./src/mme-nature.js",
    "sha256": "c8f6cc9395a2a611be4e9f383086a9f093c18652494b1c0da02a5f62a9fd6629",
    "precache": true
  },
  {
    "path": "./src/mme-release-candidates.generated.json",
    "sha256": "07c89679a0c91f6e56305bc2ed59fc5029e6de790de38500625d2afe082a4482",
    "precache": true
  },
  {
    "path": "./src/mme-selector.js",
    "sha256": "2079f34ea61a67f6281f047f73bfacf604e074ca93813ad75908fd12e0de42c0",
    "precache": true
  },
  {
    "path": "./src/mme-world-tree-catalog.js",
    "sha256": "94bac18b0a44ee80c7f49c4b6e1817bb08e201302afaf2c341cdb3db6417eedd",
    "precache": true
  },
  {
    "path": "./src/mme-world-tree.generated.json",
    "sha256": "8253c8c817d3a9f0d2d4c180a39f3ddc0d7c1198671cd5815a108a529efb95ce",
    "precache": true
  },
  {
    "path": "./src/mods.js",
    "sha256": "b437c10b59b85d772bb950a999d0e9105f01aa90166c33b5dc27cdd559ab5e7c",
    "precache": true
  },
  {
    "path": "./src/mods3/archive-source.js",
    "sha256": "72bd27840d6f76c7c641df082f063ef759ca775579def09374c4c577cf20dd4d",
    "precache": true
  },
  {
    "path": "./src/mods3/asset-registry.js",
    "sha256": "cb68379dcb5d40ff0f18ac8756349719c43704dbea0b4d45c89dfc16c1ac954d",
    "precache": true
  },
  {
    "path": "./src/mods3/bundled-resources.js",
    "sha256": "9c5973dcd5902e2a592c836b4fa35c3bd49acbe849f0cf8d43315d02fbd0bdef",
    "precache": true
  },
  {
    "path": "./src/mods3/bundled-source.js",
    "sha256": "c75113af1ada782a66192a673f0c2d57678925ecb29abde1096df632861512e6",
    "precache": true
  },
  {
    "path": "./src/mods3/compatibility-v2.js",
    "sha256": "f381ae8ff5e23d401a788b8c1d0fc226dc75c17cf3dd83fe7ed97ccec6fc1608",
    "precache": true
  },
  {
    "path": "./src/mods3/constants.js",
    "sha256": "eb8ea978bac9a48f8624f66865f91d792c3b89f3f0e6f8735c8d60de6ffbe352",
    "precache": true
  },
  {
    "path": "./src/mods3/decoded-image-cache.js",
    "sha256": "a6f018a3e061ddce1670b818cc18881ec3a0d7c9ab139b1eb90fdf326ade023a",
    "precache": true
  },
  {
    "path": "./src/mods3/dependency-resolver.js",
    "sha256": "b1929d07e697a79b6910f2ac401fca815868ebb1446f1235e083e622f9f3a0a3",
    "precache": true
  },
  {
    "path": "./src/mods3/display-translations.js",
    "sha256": "d26a14e23596183dd65c78c8599f84c997bcaef709b6665afdd51374f269c07c",
    "precache": true
  },
  {
    "path": "./src/mods3/distribution.js",
    "sha256": "026f3573ffe9d49224c17a0f96f422d2ca7378cb0dfc71fdfcdaed6e968fadbc",
    "precache": true
  },
  {
    "path": "./src/mods3/fixed-tile-compiler.js",
    "sha256": "dd6c568f009248e19153d2e8687eef62e382f7cd4bb113226c1b8f8d2d4d5ed3",
    "precache": true
  },
  {
    "path": "./src/mods3/gameplay-scene-binding.js",
    "sha256": "659ce4867f81b57c95e777f60719bd75def287c44cd78e2e4a3a628a9263e37b",
    "precache": true
  },
  {
    "path": "./src/mods3/gameplay-world-provider.js",
    "sha256": "80fe3f1dae095ee35e16f7a901ce8e1b2cebc4531f0e4b62901f6fc868fc8130",
    "precache": true
  },
  {
    "path": "./src/mods3/hash.js",
    "sha256": "c73c95f3061cc251976bb8e41d8b8d0937d101337690105d42910d37de77ec5b",
    "precache": true
  },
  {
    "path": "./src/mods3/mod-configuration.js",
    "sha256": "7dd849b4942c21d178324046082f11802ea3670264c0fb0cdf733f3da9c95368",
    "precache": true
  },
  {
    "path": "./src/mods3/mugen-biome-adapter.js",
    "sha256": "880b4d403e0502d8e69295d8067d72a705bd10f14cc5b1b44952516dd551b3bd",
    "precache": true
  },
  {
    "path": "./src/mods3/pack-identity.js",
    "sha256": "a54bccf81543d3e6e21ac331f4f712730245cb91b1306fc01ec92ea7ed18a1d3",
    "precache": true
  },
  {
    "path": "./src/mods3/package-loader.js",
    "sha256": "e009734e4879c5f5750a27286e766f4238efc4b6e65feffb9b50e3c89170793a",
    "precache": true
  },
  {
    "path": "./src/mods3/package-source-diagnostics.js",
    "sha256": "273c60cbbfa1b8db4c8a84dd10402df06209a6178ca84aab2a0b957812f89d6c",
    "precache": true
  },
  {
    "path": "./src/mods3/package-store.js",
    "sha256": "830324ea1f618ac663f2b0569a53634e2e17b303de1f213961d58ab56d18926e",
    "precache": true
  },
  {
    "path": "./src/mods3/palette-slots.js",
    "sha256": "e48ceae60f001e045ef63992c0f3b1df57a239dceceda7cca87b126ee8208856",
    "precache": true
  },
  {
    "path": "./src/mods3/reference-locks.js",
    "sha256": "04b2a5cbfd07956273d3ae120b924651de08f81e4487683884e9a2fb5968837d",
    "precache": true
  },
  {
    "path": "./src/mods3/resolved-set-identity.js",
    "sha256": "8fe2bcc89b147e14f98ffbdead6d58847053866394de0c20c1d9f58bc8f5e722",
    "precache": true
  },
  {
    "path": "./src/mods3/resource-features.js",
    "sha256": "0a9d5396904a05745935a9acdd9cdf22be49bdb76707ee89d3d39585e73e0992",
    "precache": true
  },
  {
    "path": "./src/mods3/resource-registry.js",
    "sha256": "e44affabf1fdfcf4b22003b1e427c87752288b2b17c803a9b74393f873596d0b",
    "precache": true
  },
  {
    "path": "./src/mods3/runtime.js",
    "sha256": "d36f6ae843ba741dc2d3ad95b3671ab9a7955635df8c0124284885726bd495cf",
    "precache": true
  },
  {
    "path": "./src/mods3/semantic-vocabulary.js",
    "sha256": "d2d836359d159359d0280f49cf1181f0d7cbdedd58dc0560897bb0a79d0cdcbb",
    "precache": true
  },
  {
    "path": "./src/mods3/stored-records.js",
    "sha256": "edde40dc0c0e75f9e3b5506f223a6261292e0032bec86d6aecfac08c505fe1a8",
    "precache": true
  },
  {
    "path": "./src/mods3/validation.js",
    "sha256": "4138a0c9e24a5bcf1739ca583e7664eb6928c82ec6ddd6c9074d5c6bfebfe1ae",
    "precache": true
  },
  {
    "path": "./src/mods3/zip-reader.js",
    "sha256": "8625087309d8181d60c373e62bb2ea6f23e2c943c4e9cf551d4b0a9e35aa0e53",
    "precache": true
  },
  {
    "path": "./src/mugen-adventure.js",
    "sha256": "d602461901a11df54bce849b12ed91473ed677cb1dce5aed77b6ff48419dc9aa",
    "precache": true
  },
  {
    "path": "./src/mugen-gameplay.js",
    "sha256": "3ddfaae3aa39e5c7f76a58e2f8fb7dcdbc6631a88f2c6b22122901e1ef83dce0",
    "precache": true
  },
  {
    "path": "./src/navigation.js",
    "sha256": "3cdceb0735aa02a285ed800766dc87b5499da2c555a11dff2fd66bea40a4b990",
    "precache": true
  },
  {
    "path": "./src/pause-hub.js",
    "sha256": "0a983fc448f25e6d270c42f4e81359a650d0635b4f6a3a9679d467928633d44d",
    "precache": true
  },
  {
    "path": "./src/pause-layout.js",
    "sha256": "569966f7649d5cf1529c129c3c98aa84da9d469233bb2a5ecbd3eab44012de86",
    "precache": true
  },
  {
    "path": "./src/pause-motion.js",
    "sha256": "320471bd408e664d89c74338f813f2ea387c205aac446f1f75b97c493f6dcc52",
    "precache": true
  },
  {
    "path": "./src/performance-metrics.js",
    "sha256": "7d0104b00a71f9164a947f72be67cb1f626be442af99bf5c45fba91c0b75682b",
    "precache": true
  },
  {
    "path": "./src/playable-host.js",
    "sha256": "be9918aa0603b043cb40978d8bfc70fff41ac336c69886bfae05b6831bd9d482",
    "precache": true
  },
  {
    "path": "./src/player-menu.js",
    "sha256": "f198f777082799a35b4a9552d7b9cda8254130aa007464d845072182f86f51dd",
    "precache": true
  },
  {
    "path": "./src/result-presentation.js",
    "sha256": "1038262238c549efb4c0daeddffa5ed547e1e3ce7a02b835bd5b1de1281e9c25",
    "precache": true
  },
  {
    "path": "./src/run-floor-policy.js",
    "sha256": "41b5fc0bcae444bd3f4c1516c11022b6f463eaf7b8516fa551ab46e6fc178e3c",
    "precache": true
  },
  {
    "path": "./src/run-lineage.js",
    "sha256": "6d1029676d64483eef978deead530a1ecf9589fa77c79c234671c083fa308d1c",
    "precache": true
  },
  {
    "path": "./src/run-summary.js",
    "sha256": "813a7549f33ce5ac9ca9d0ee4a5bcc044f2c3c5d79e12836759dc0ebdf84b890",
    "precache": true
  },
  {
    "path": "./src/runtime-frame-safety.js",
    "sha256": "37553f9b38210701700990ee7b020dd12e194d354b8c0543822080c454ddf4bb",
    "precache": true
  },
  {
    "path": "./src/runtime-provenance.js",
    "sha256": "0043431197f074a943162220997df68f1704a89bc8deb69094d64456b97f9c33",
    "precache": true
  },
  {
    "path": "./src/runtime-update-guard.js",
    "sha256": "96183e2d580a36fba9352b17058f5fcedb5dda7ec9a2a302eee8ad1aab805016",
    "precache": true
  },
  {
    "path": "./src/save-import-verifier.js",
    "sha256": "e80842c70381e30a203ca480de058741036649a49ea03154acc89b464cdab25b",
    "precache": true
  },
  {
    "path": "./src/save-quarantine.js",
    "sha256": "33f26ebb7b39ef1293e70e0b2de06e1286b4bc40ae3a951776d002ad9d4575f3",
    "precache": true
  },
  {
    "path": "./src/save-transfer.js",
    "sha256": "c3b1067e8be589f94814405209211d3b8b1d9f27bb11987aa66c92a20f3550c7",
    "precache": true
  },
  {
    "path": "./src/settings-presentation.js",
    "sha256": "894750b7ffc1f760da1f1b1da61618f98a3877d596b5ad84255d548222c38153",
    "precache": true
  },
  {
    "path": "./src/settings.js",
    "sha256": "d721eeb52aeccb98b680d82ddf58930e9ff2b1e14f922ca60c36d57d87e36c4d",
    "precache": true
  },
  {
    "path": "./src/special-dungeons.js",
    "sha256": "d62a08e1cc57eaeacaf319d338864460590255bd1e3e737472d16c1ca6fb4ea5",
    "precache": true
  },
  {
    "path": "./src/support-screen-layout.js",
    "sha256": "96d83fe42d76163d92a89f6f17c68fd8c6894d2a1692985c0aa1fd50b3f27ae7",
    "precache": true
  },
  {
    "path": "./src/support-screen-view.js",
    "sha256": "0b6263e2c4422bfa0c80baadf719d7e94c191cbe2ba5289008f84696a8578aad",
    "precache": true
  },
  {
    "path": "./src/text-layout.js",
    "sha256": "0b716c1e475852eedd2746d4d62cd62aba26c4776620f3dd79aceacbd514cc80",
    "precache": true
  },
  {
    "path": "./src/tutorial/block-dim.js",
    "sha256": "a8b5b7c630d12ca94796ff34607fde6828d416b55cb2ac3fa5bbfdbd552595f0",
    "precache": true
  },
  {
    "path": "./src/tutorial/contexts.js",
    "sha256": "e34ae78c9327bdc806ac2b4cf754096107155ef0c12d71851c83bd4cabcddfc1",
    "precache": true
  },
  {
    "path": "./src/tutorial/maps.js",
    "sha256": "e3409220d6fc9694fe08f3dca5c7334ea3c0ad38469a2b4eae57835648dc625b",
    "precache": true
  },
  {
    "path": "./src/tutorial/messages.js",
    "sha256": "f3a34f8b18248a5ee87d7730d0f4f80e51e9b79b0757877ee7ba4dba7a143b06",
    "precache": true
  },
  {
    "path": "./src/tutorial/mode-messages.js",
    "sha256": "c895bac849bf37f7bc6b38244b97baeeb1058c260ef4b6cb18aea5bc4a8753c8",
    "precache": true
  },
  {
    "path": "./src/tutorial/progress.js",
    "sha256": "5b4506e31f3738b02945d3d84a9dbd433a3c1b49caec371e114129309e360304",
    "precache": true
  },
  {
    "path": "./src/tutorial/session.js",
    "sha256": "5a9753ec9437b398ade1e66ba7a65d6b50d07dda22e69a75aa70e4a6f7a1e93c",
    "precache": true
  },
  {
    "path": "./src/tutorial/workshop.js",
    "sha256": "c5e3e5c09096bf4597d73022c603163b1c079df85bd3ada42e6c1152b2594614",
    "precache": true
  },
  {
    "path": "./src/ui-display-names.js",
    "sha256": "ea5ebb81689ad8964ba0963bc83d1ff6a5c48024e2109a8990059aa2429db2b0",
    "precache": true
  },
  {
    "path": "./src/ui-nav.js",
    "sha256": "aae5fd7ae7f083910dbbc1cd6b4b8db55564105bfef1bb2d36282a11905cc60f",
    "precache": true
  },
  {
    "path": "./src/ui-repeat.js",
    "sha256": "723c09c54967a754563965a4c7d4e3db13361098b5d47857d9fbc84af574d5e8",
    "precache": true
  },
  {
    "path": "./src/visual3/ambient-cycle.js",
    "sha256": "5f27990395ef8c6daaa244acd25bb2082b51645baaf2c37fe345ab16ce11156c",
    "precache": true
  },
  {
    "path": "./src/visual3/animation-system.js",
    "sha256": "03c48c75ecc33f0dc7e446446d61eabf578b72c76dc4b1cc4077b4bc672e3c44",
    "precache": true
  },
  {
    "path": "./src/visual3/autotile.js",
    "sha256": "2d2cebcb37639739e6a801ca0cf659e3d72f3a4727c28a518d4b97d9fc3dd464",
    "precache": true
  },
  {
    "path": "./src/visual3/biome-atmosphere.js",
    "sha256": "3f347bc120fbf2ed9b06d30c3b1db91e653b62de89d881e9d53e79cc8390ddcf",
    "precache": true
  },
  {
    "path": "./src/visual3/chunked-decoration-cache.js",
    "sha256": "b25fff97c80c8a19bdeff571dea92a2ed99d0bb05688487f6dab47d1039d91b0",
    "precache": true
  },
  {
    "path": "./src/visual3/decoration-raster-cache.js",
    "sha256": "ec7d890e28f665cdd536783202e85bc7af5c451b7535f4b070d1a4721daf9af7",
    "precache": true
  },
  {
    "path": "./src/visual3/ecotone-landscape.js",
    "sha256": "424e3a271984d464d9877e31c071327f32934c019b6aa31be055392fd5cdedcf",
    "precache": true
  },
  {
    "path": "./src/visual3/environment-fx-policy.js",
    "sha256": "523e697018d1e69c17869c7580c3bd121fd868abf10f7a906948a239da13ccaf",
    "precache": true
  },
  {
    "path": "./src/visual3/environment-particles.js",
    "sha256": "9c56edb0e8f7d6b00cad30117c56e004d132e534c9afed6d38cc4cba7f963a59",
    "precache": true
  },
  {
    "path": "./src/visual3/fixed-decoration-cache.js",
    "sha256": "061972b81d1e060347b7c141df30dcf4fd85a35a131ba5fb03edd04a4f30d606",
    "precache": true
  },
  {
    "path": "./src/visual3/fixed-image-renderer.js",
    "sha256": "33b43e27450365eb3e16e03d9e0884f4bf8583f8648b89fedc3c8d8a011cd1dc",
    "precache": true
  },
  {
    "path": "./src/visual3/fixed-tile-overlay-cache.js",
    "sha256": "bef86b375c4e2cb2aaac36834c434a7a333380d81bc7d211af25bf798c5668c6",
    "precache": true
  },
  {
    "path": "./src/visual3/fixed-tile-placement.js",
    "sha256": "580ad3b2e48be745b8d59725cf9480062584cbe23c93af7867b8ebafc9294e51",
    "precache": true
  },
  {
    "path": "./src/visual3/fm07-atlas-fallback-doctor.js",
    "sha256": "9af3dad8aeea328177c55975db9c44ba607db23bfe5d264e40026fc28cf81ec3",
    "precache": true
  },
  {
    "path": "./src/visual3/legacy-adapter.js",
    "sha256": "738d7e84594a181a2715c20aa75ebc577092964d95218e713ac15532ba723677",
    "precache": true
  },
  {
    "path": "./src/visual3/material-registry.js",
    "sha256": "4dfef357beb51b3dbe9c0fcd69142236ee6a2823f78993aa7b52a4470a24cd95",
    "precache": true
  },
  {
    "path": "./src/visual3/material-set-media.js",
    "sha256": "e08564be1a70fd7eb7eb02a6db2cd33884cec1fbf5f3167d869823fb513846f5",
    "precache": true
  },
  {
    "path": "./src/visual3/material-source-diagnostics.js",
    "sha256": "564d57c8a39213bec1f47b4a5ce43313084c42db43018b45cb3b4aeb2c3e3814",
    "precache": true
  },
  {
    "path": "./src/visual3/mod3-render-settings.js",
    "sha256": "5f95db9803ec3162ce856a4b41e3a05a797286afe8fb5d540189aea5f3afe6fd",
    "precache": true
  },
  {
    "path": "./src/visual3/mod3-resource-lifecycle.js",
    "sha256": "12a7ff6bdbbb589490d815faa03286d9dee7116f150496c82522ffd9ccd3814d",
    "precache": true
  },
  {
    "path": "./src/visual3/mod3-visual-readiness.js",
    "sha256": "abe76db0ab7ed4e1ec71a09bbbf4f37f45227178eb4a73653f77c60b11ea19ee",
    "precache": true
  },
  {
    "path": "./src/visual3/mod3-visual-transaction.js",
    "sha256": "c39a110ae1d7d64eef98c6f8437305f627773716f58bb10fbe57d0817adbaf86",
    "precache": true
  },
  {
    "path": "./src/visual3/normal-placement-cache.js",
    "sha256": "a02e78b0c6cc3b7aa5c3288d53838f136ff707e6b387859aa2e470cac76a26c7",
    "precache": true
  },
  {
    "path": "./src/visual3/owned-image-lookup.js",
    "sha256": "65d694636e4021f4552e2d2729c2a625d79363bcaba1e671e7f05e44eeff770b",
    "precache": true
  },
  {
    "path": "./src/visual3/render-cache.js",
    "sha256": "583c9bc06a9747d66479570b9a125bffa35038a51ecd3b004f529028600ffb5d",
    "precache": true
  },
  {
    "path": "./src/visual3/render-diagnostics.js",
    "sha256": "2f6bf92d9b48c331da449356f654933e1da7451d93b4d19fad6f3278a16b6b42",
    "precache": true
  },
  {
    "path": "./src/visual3/resource-resolver.js",
    "sha256": "f16bd95d7268d56adf74a28e46467105311266dd747b2f92fbd8ebc272085aa0",
    "precache": true
  },
  {
    "path": "./src/visual3/semantic-features.js",
    "sha256": "71ecc55a74f8b2a586314f5ab03306b2b4c1ec3d3cc80f0df1c323a5ca2369e7",
    "precache": true
  },
  {
    "path": "./src/visual3/standard-tiles.js",
    "sha256": "8261065945c58220a9a007f57f9810a91a87d501ab86935715a80161a92c269b",
    "precache": true
  },
  {
    "path": "./src/visual3/terrain-underlay.js",
    "sha256": "4a69b863894f7fe22024518a084e48b3621ce7350d3ed7b7d1f2a613a08897f9",
    "precache": true
  },
  {
    "path": "./src/visual3/visual-audit.js",
    "sha256": "fc5c84c7803347cbc400e8a5fcb37cbee63b22c9789dc57c9626997fa1eadfeb",
    "precache": true
  },
  {
    "path": "./src/visual3/visual-recipes.js",
    "sha256": "0807a963beb149e06b3dc7bb19bdcedd2ace472183bdc2d2ff7fa0754e966d23",
    "precache": true
  },
  {
    "path": "./src/visual3/visual-resource-resolver.js",
    "sha256": "e6b704fb3b8be6aa567889c0e5450e6d6e2755be34aad5d445b8b85c591c3544",
    "precache": true
  },
  {
    "path": "./src/visual3/visual-scene.js",
    "sha256": "c4a18f8558b829447342b04cd016a649ef9895ed9456ab1229fc4d0942e4ed3b",
    "precache": true
  },
  {
    "path": "./src/visual3/world-color-grade.js",
    "sha256": "3f5b2859b9267bd162d96d832a92ea51f8737f8cb4fcdbd59d4127cd9f539165",
    "precache": true
  },
  {
    "path": "./src/visual3/world-read.js",
    "sha256": "afc116a5ffc2442a0b0d4aed01edc422d2030c80d9b4d83c28fa3c2565c08a04",
    "precache": true
  },
  {
    "path": "./src/visuals.js",
    "sha256": "9f1f135e38f542db7d3f37fde5fa070af41ca671f4c51266376067588c39e280",
    "precache": true
  },
  {
    "path": "./src/workshop-menu-layout.js",
    "sha256": "975e217c86946090aa15c5b2504c971030c4e5aa8b9bf46378e0a3fc8d198064",
    "precache": true
  },
  {
    "path": "./src/workshop/catalog.js",
    "sha256": "42898d30edf9534fb21fc1e1b2d88bad763fdaba415d768c83deff166e50f5eb",
    "precache": true
  },
  {
    "path": "./src/workshop/color-dialog.js",
    "sha256": "0559ba095992ed4a0ff8f8545194d81aa73a321f4ef0def5079892aeef67bf91",
    "precache": true
  },
  {
    "path": "./src/workshop/color-values.js",
    "sha256": "719877350c835beda227fadd35dee843abc188efd46acdd19d97bacf2bde74a4",
    "precache": true
  },
  {
    "path": "./src/workshop/dependencies.js",
    "sha256": "818ad62fa69dfb7fd443fd573ef1059075f127cb395b4d16c4b9324886b18bf5",
    "precache": true
  },
  {
    "path": "./src/workshop/editor-session.js",
    "sha256": "372760517b298abb02f3f4916f9cedce231ac603bcb83fe95e5b816dc7437703",
    "precache": true
  },
  {
    "path": "./src/workshop/export-mod.js",
    "sha256": "3c614bc6e9cfb8d27271c43be30ccb5996638c2ec278588b21efb82a383a4834",
    "precache": true
  },
  {
    "path": "./src/workshop/file-inbox.js",
    "sha256": "06dc559fe82df487717d19a61513f8effcaa9ccfeaba0071c4c7504a4771a32c",
    "precache": true
  },
  {
    "path": "./src/workshop/fixed-image.js",
    "sha256": "4dbe0c110be814a536ef06ea30a8344441372cd945d8299a1f134eac7e587882",
    "precache": true
  },
  {
    "path": "./src/workshop/import-map.js",
    "sha256": "0253b1ee73cdb4484e636fcedd43a71e39a09e192ad0a7d52720ab68fd3c466b",
    "precache": true
  },
  {
    "path": "./src/workshop/media-checks.js",
    "sha256": "e0bcf3cb71d3743c4ee41c0a8257b0874330da3cfdea2e93113637e209f8a592",
    "precache": true
  },
  {
    "path": "./src/workshop/media-requirements.js",
    "sha256": "b9ba20254eb021872057c4e06f158acb6393d7256725daa108c907be0774eeed",
    "precache": true
  },
  {
    "path": "./src/workshop/popit-icons.js",
    "sha256": "da897327374de4e272e2cdb1e81e0483eae0922cff075258c9eea4717283c114",
    "precache": true
  },
  {
    "path": "./src/workshop/project-actions.js",
    "sha256": "4e60746cfac07484767c211902d64064e2549f21cef5c3787185a38db981ef37",
    "precache": true
  },
  {
    "path": "./src/workshop/project-store.js",
    "sha256": "043112ca55f3e3d9a1155b5aeedbed5331475cd5fd8c6b2ffbce43a2f37dbe5d",
    "precache": true
  },
  {
    "path": "./src/workshop/scene-presentation.js",
    "sha256": "4cdda67f6eb8517d53d3daab63857db6e224cb85c1546ebc7290f3d745779080",
    "precache": true
  },
  {
    "path": "./src/workshop/scene.js",
    "sha256": "97bc6e50763d4f8629cdefbd27c3198cd964dc1750bfee3ceb74cef93d23db92",
    "precache": true
  },
  {
    "path": "./src/workshop/terrain-subjects.js",
    "sha256": "a7a76fa5c973c9fbb73c4fc6188bf2cd7418b65b77f1a23a6ef83737a5162d12",
    "precache": true
  },
  {
    "path": "./src/worldgen3/biome-composer.js",
    "sha256": "90b839a934f178d28a855f9d5340cc2db6faefc6cd7148a2d3125c9d38aad17b",
    "precache": true
  },
  {
    "path": "./src/worldgen3/biome-mixer.js",
    "sha256": "e8cea5a3da1abcf2b33bdbf1f51a1595e3c4d651519b532f69de17ba9156b29b",
    "precache": true
  },
  {
    "path": "./src/worldgen3/connectivity-validator.js",
    "sha256": "3db72e6e64d4b560c53e009fe9b908604f66111972bde64c69a7c87abbbc7b37",
    "precache": true
  },
  {
    "path": "./src/worldgen3/curated-recipe-routes.js",
    "sha256": "c557a4eeea301910b6afd69099b12532d5632c39df9ed0eb652824d96ce8f7f9",
    "precache": true
  },
  {
    "path": "./src/worldgen3/curated-recipe-sacred.js",
    "sha256": "5767d5ef0c3eec9a7385c42584db921441a3f59617198e2f000ecefb2342bcca",
    "precache": true
  },
  {
    "path": "./src/worldgen3/curated-recipe-terrain.js",
    "sha256": "220d8844606029d6a294ab55651455af8955339b4dcf01b6515c82bc8308138e",
    "precache": true
  },
  {
    "path": "./src/worldgen3/curated-recipe-water.js",
    "sha256": "7938ab77baf927a2bf7f533c9e0c47b391ec70a83c2f91bbc219d303edc9229c",
    "precache": true
  },
  {
    "path": "./src/worldgen3/discovery-store.js",
    "sha256": "37f6c3e6c00311d62a8b97bb473b0ab8e06ea5c535a7a9b3ced0ae12fd94e3e6",
    "precache": true
  },
  {
    "path": "./src/worldgen3/diversity-metrics.js",
    "sha256": "abc588184d5fee350d897cfb55b01b1218de8286a0ce365a25b3c2b23eb94235",
    "precache": true
  },
  {
    "path": "./src/worldgen3/fantasy-exploration-config.js",
    "sha256": "a8b8d9b983f03f7d87db3f1106133de07dbf5804102289861f6fa4cb61760455",
    "precache": true
  },
  {
    "path": "./src/worldgen3/fantasy-exploration.js",
    "sha256": "fafbfa1492b6f96ff107c43cbf08cc413dcd2abdf36cd4839d9b654bc3191e2a",
    "precache": true
  },
  {
    "path": "./src/worldgen3/fantasy-natural.js",
    "sha256": "aa77c3fab361e3907e05cb095817cfbcd7488afd81fc141af27fdfd95672487c",
    "precache": true
  },
  {
    "path": "./src/worldgen3/generation-graph.js",
    "sha256": "f070db67ca748e41aea86a7ce3ab47eef5f09ccb83c60801542a1bcac8d3921c",
    "precache": true
  },
  {
    "path": "./src/worldgen3/generation-worker-client.js",
    "sha256": "f9ccb0a6f6be322dabca7ec5d2ee5edcc622701619af88135a4548ec8b863166",
    "precache": true
  },
  {
    "path": "./src/worldgen3/generation-worker.js",
    "sha256": "cbeeb313b7f613feefe5ed6423366eba49c66f1ba92e9bf7dab6152c3482d93b",
    "precache": true
  },
  {
    "path": "./src/worldgen3/generator-families.js",
    "sha256": "d8bdbf1dbd9c1582cc2db5ea3f18f24355813692002300d26e0f4584e865ec4d",
    "precache": true
  },
  {
    "path": "./src/worldgen3/generator-registry.js",
    "sha256": "ad4d1aac73d0c3aa7d12a0b8d5b803d0e283a1fbff9f54c3710508d4f84f6225",
    "precache": true
  },
  {
    "path": "./src/worldgen3/macro-region.js",
    "sha256": "7b7de3c6ffa38c77c170b75e15615d6a28bf3261647c0343d4e71c545ecd36f9",
    "precache": true
  },
  {
    "path": "./src/worldgen3/map-fragment.js",
    "sha256": "1c6b86f6eacc208ef20bee8b02f97736e610ad17d4264f9f3d42751fa2341e61",
    "precache": true
  },
  {
    "path": "./src/worldgen3/map-recipe.js",
    "sha256": "4dd4974f6bfa89e6af022136524a97f0373d0b0b38c4a3dc4f923eef0c669c56",
    "precache": true
  },
  {
    "path": "./src/worldgen3/node-registry.js",
    "sha256": "12cdac754e27be0fa9598271eccfdf58a59e24aa42c67988295e6136637840aa",
    "precache": true
  },
  {
    "path": "./src/worldgen3/objective-acceptance.js",
    "sha256": "8418738e4417162e495d9fe21408910c7edb074cc49cbaf636493c2333200c73",
    "precache": true
  },
  {
    "path": "./src/worldgen3/objective-placement.js",
    "sha256": "e53d286460da782b8e5350abdb6e86940f334bd441aa555cd5eb2188811adb59",
    "precache": true
  },
  {
    "path": "./src/worldgen3/recipe-exploration.js",
    "sha256": "7b2e38a288a539b17a7e78a433f0c7bbda72f67e0693f4893ddf970b1c978f1c",
    "precache": true
  },
  {
    "path": "./src/worldgen3/sampling-hash.js",
    "sha256": "270714e33fd5120139dea9e9d84ff23d399fe5b8f5ff309d07086b931bb46a98",
    "precache": true
  },
  {
    "path": "./src/worldgen3/semantic-features.js",
    "sha256": "ed67867175578a2901fea0eb09cb1231174350242be231bc5f027391f1ae2407",
    "precache": true
  },
  {
    "path": "./src/worldgen3/terrain-modifiers.js",
    "sha256": "6c20948bc0f60ee3901d887e4b2a7d659f7fda61c8a16c28d03e7e70590183a4",
    "precache": true
  },
  {
    "path": "./src/worldgen3/world-access-limits.js",
    "sha256": "23ba67ecd8da216bff9abf0229036aa46317d311feec5f9c4a8e87b3c3c9664e",
    "precache": true
  },
  {
    "path": "./src/worldgen3/world-map.js",
    "sha256": "81df37870c517fe80294013ea344ae04d23ea9dbc62375423e77bd1796e6edf8",
    "precache": true
  },
  {
    "path": "./src/worldgen3/world-snapshot.js",
    "sha256": "6427f4de459f811535084dba924368972812d6755fcc3d9ea1828f5fef35d65d",
    "precache": true
  },
  {
    "path": "./src/worldgen4/architecture-samplers.js",
    "sha256": "0ac605803717fba1d1fd65b77b4f3223d48b00962a4276c9325356194cde831f",
    "precache": true
  },
  {
    "path": "./src/worldgen4/architecture-semantics.js",
    "sha256": "8697d127642fb842131b15401e2e9e225456e24be15ad913aaf394f4f5fa8149",
    "precache": true
  },
  {
    "path": "./src/worldgen4/biome-encoding.js",
    "sha256": "02a64a883062d6204e1c934ba703b61d756cc74923c783c70085f985831ef633",
    "precache": true
  },
  {
    "path": "./src/worldgen4/macro-composed-world-map.js",
    "sha256": "af8223fe022a36a480e32e27818a1031436718124407aa68a35d2d852c9b7ced",
    "precache": true
  },
  {
    "path": "./src/worldgen4/macro-topology.js",
    "sha256": "81585a40f7b5c644bfb4c459ef7a6f4cd9be24849dcd35408f85525c7f2ce649",
    "precache": true
  },
  {
    "path": "./src/worldgen4/macro-world-plan.js",
    "sha256": "3ca7868b419d040ad70f6898f12bbe0753d2f497decd08e4ee0c1106b17720df",
    "precache": true
  },
  {
    "path": "./src/worldgen4/weighting.js",
    "sha256": "65a8afcb012246351f6c0e69911ea690f6f5abf255c433618fe2e56ec4a57275",
    "precache": true
  },
  {
    "path": "./src/worldgen45/algorithm-adapters.js",
    "sha256": "dc0c3f89059bbe16f7550f1a8a453cad5b3b74bd99f4cc2b9a401caf92438c4c",
    "precache": true
  },
  {
    "path": "./src/worldgen45/algorithm-kernel-registry.js",
    "sha256": "27d50d4bc3138b376843aad56d616b8c3254de2e87b584783d66282d7a5a78d0",
    "precache": true
  },
  {
    "path": "./src/worldgen45/algorithm-kernel-runtime.js",
    "sha256": "15c7a84298c591a85ac79c7d4a0dce47e4dc237956c4470f02b2b7b78317b297",
    "precache": true
  },
  {
    "path": "./src/worldgen45/algorithm-pipeline.js",
    "sha256": "ba2ce7732de6f129a35b827f2188d51cad3c09266a9b5beb17924b1f313b58e5",
    "precache": true
  },
  {
    "path": "./src/worldgen45/algorithm-successor-params.js",
    "sha256": "6513caf3c385b251215af0fdfb2ce3ea540589837387cbdd9a096582206c56f0",
    "precache": true
  },
  {
    "path": "./src/worldgen45/biome-architecture-gate-i.js",
    "sha256": "c87b70f09491350f4e86a3c3623f31acd6283fce98e998c83098e223b65133fe",
    "precache": true
  },
  {
    "path": "./src/worldgen45/biome-architecture.js",
    "sha256": "3f84b93b8d2e495e3124c91638548088da3b64f7de99daa3839339e830bd89af",
    "precache": true
  },
  {
    "path": "./src/worldgen45/canonical-window.js",
    "sha256": "197bce449fe17a50fa84e037ef2f1d509379e742a949825ee560e9138370b4ab",
    "precache": true
  },
  {
    "path": "./src/worldgen45/catalog-preflight-cache.js",
    "sha256": "024fbc42d43e9f2458a41df13fcb1365d4c7170f7cb1aeda1049a272b88713a8",
    "precache": true
  },
  {
    "path": "./src/worldgen45/cellular-algorithms.js",
    "sha256": "41723f584a496ec9251bd9da1e86f479e1d96f61c1cf2d73d7fbddde79f28c6f",
    "precache": true
  },
  {
    "path": "./src/worldgen45/chunked-geography-map.js",
    "sha256": "1335e3100810f6407bf2d664506d7d3103eef6b185df62b4a4a50ff783a15b0d",
    "precache": true
  },
  {
    "path": "./src/worldgen45/coast-material-policy.js",
    "sha256": "0556df4a168b0b01198d1287c78551e820801e3f142efb3c4f834eaebe6cfa1d",
    "precache": true
  },
  {
    "path": "./src/worldgen45/constructive-algorithms.js",
    "sha256": "855b8139852817ba4235528de6d4416a12c8c9adac6937f1d5bb8d01ddf0f805",
    "precache": true
  },
  {
    "path": "./src/worldgen45/delaunay-v2.js",
    "sha256": "89467e63b2c05f75b4992f01bf863517ebe0af02cbec1eb73d62698d3376a127",
    "precache": true
  },
  {
    "path": "./src/worldgen45/diagonal-cma.js",
    "sha256": "285fa6833b18081fc2823ed2bdefd0b7ae7831bcf826683d4a999906972c84f7",
    "precache": true
  },
  {
    "path": "./src/worldgen45/ecotone-gate-j.js",
    "sha256": "01654d39e4d33895f149401da022cdb8a9737abe8b00125d78e2ee46da9a823b",
    "precache": true
  },
  {
    "path": "./src/worldgen45/environmental-field-operators.js",
    "sha256": "a3e1c03786c991771be505bcf007663a1ee52429c7f1b158e7b5a99c8c8aad4b",
    "precache": true
  },
  {
    "path": "./src/worldgen45/environmental-fields.js",
    "sha256": "1c08e19a1ab780c811a1091a1c8b49896474314faad84b4f5b073ee3f69ab413",
    "precache": true
  },
  {
    "path": "./src/worldgen45/execution-context.js",
    "sha256": "2e24bd2cbb1445766010cc22c171f1bcdf5f5c1b86ba5bdceaff990d81797848",
    "precache": true
  },
  {
    "path": "./src/worldgen45/field-terrain-algorithms.js",
    "sha256": "9723cee22c651b0d7ad804a7951cb18f54f9cb09f422df8cdf632073a434a21c",
    "precache": true
  },
  {
    "path": "./src/worldgen45/fixed-geography-map.js",
    "sha256": "c6434cbfc37a7a09c46eb0981cc60da837f830a1b686bcb8e90c6e556cad5dd4",
    "precache": true
  },
  {
    "path": "./src/worldgen45/foundational-algorithms.js",
    "sha256": "f0f1367ab5daba147a37e9982b43ac57b1c2ae49297d5e882bcbb69f39b76a71",
    "precache": true
  },
  {
    "path": "./src/worldgen45/gameplay-bridge.js",
    "sha256": "7be1535e0078610b2d84c84988639a30c15b54a33be8d8d1fd18583999ae0584",
    "precache": true
  },
  {
    "path": "./src/worldgen45/gameplay-telemetry.js",
    "sha256": "0f2d41510a90dab5b3d2d4cdb2d07690d3fa348e092f0aa061989810b4499be4",
    "precache": true
  },
  {
    "path": "./src/worldgen45/gate-n-island-crossings.js",
    "sha256": "202d5a5ecc44ced0b6d4b998176827666b4a06192edddafc2122934146f5df05",
    "precache": true
  },
  {
    "path": "./src/worldgen45/gate-n-settlement.js",
    "sha256": "c421681bf6f053b3c44e4a1a00b4cb5cfbd7e5777958a206a630055c0a9aa35f",
    "precache": true
  },
  {
    "path": "./src/worldgen45/geography-plan.js",
    "sha256": "e13ac859f3d2314951496f0fffd5e2af3ee48a8b39e3349d4f751c3c3cb3749a",
    "precache": true
  },
  {
    "path": "./src/worldgen45/geography-visual-projection.js",
    "sha256": "1c9e573d0dca10fc9f62826fb3cd2ba4f4240471236e0067c85fffb7db08e6da",
    "precache": true
  },
  {
    "path": "./src/worldgen45/geometry-network-algorithms.js",
    "sha256": "3b6e55742010e0b683f98c1d15eb99a4b592abefc37f7169123bada799e33202",
    "precache": true
  },
  {
    "path": "./src/worldgen45/grammar-constraint-algorithms.js",
    "sha256": "5da541ac3ecc34974180686557090819b46b8aa3ed23074cd96697b685aad292",
    "precache": true
  },
  {
    "path": "./src/worldgen45/index.js",
    "sha256": "fd47d98c21ae5d8ff3b5ac01e7ac31ba39f56f19f02ae43c6d48b2bb959701f1",
    "precache": true
  },
  {
    "path": "./src/worldgen45/k2-semantic-input.js",
    "sha256": "a9e8fd4f7fe271076d0f9081394ff5b0006fec16463dbbed859450b527873783",
    "precache": true
  },
  {
    "path": "./src/worldgen45/learned-experimental-algorithms.js",
    "sha256": "f1f43c9e8fb011a20a3dd5290b5cef4828bb43eb03d482e9a1cf162da1e1eed9",
    "precache": true
  },
  {
    "path": "./src/worldgen45/macro-feature-network.js",
    "sha256": "7d02702b8bbbe82d83b85e15d8554873100f7e6f00e5e4d325f95a08ec9d7e51",
    "precache": true
  },
  {
    "path": "./src/worldgen45/macro-landmass.js",
    "sha256": "e3ac1ddee04b5face803203be1691edf4d275c7ca73cecbcf19a23ee852a664a",
    "precache": true
  },
  {
    "path": "./src/worldgen45/maze-algorithms.js",
    "sha256": "dbfa200b64ed7e5702dab4920ecb43d647a17d33511d349fea66302e59ae1172",
    "precache": true
  },
  {
    "path": "./src/worldgen45/mme-abstract-content.js",
    "sha256": "d57b5b4c9bdb0ba49550a3ca8f67d0bcd6d59855fcb401ea587e2dccf9a13fb5",
    "precache": true
  },
  {
    "path": "./src/worldgen45/mme-airport-terminal.js",
    "sha256": "e5e4e574db188207e7dae64e4d70fa6d9447e51e79c18d4934d5bc127e8bc95d",
    "precache": true
  },
  {
    "path": "./src/worldgen45/mme-art-medium-content.js",
    "sha256": "b3609a96b4956b9d92f8befdb631540b1ed4c0eab9c9f05cadf1a37fc4cee4c3",
    "precache": true
  },
  {
    "path": "./src/worldgen45/mme-asteroid-library.generated.js",
    "sha256": "c48d7e2459ba50c5b78b3eb2977db67ef26b1f5dae1c7fd9e789ba017eb2f298",
    "precache": true
  },
  {
    "path": "./src/worldgen45/mme-asteroid-mine-render.js",
    "sha256": "2b0e23e951d70cbc130adc102665ba5cfebbe26fadef5296bd10faf6cf3ee2f1",
    "precache": true
  },
  {
    "path": "./src/worldgen45/mme-asteroid-mine.js",
    "sha256": "855d08cdc7fbfd737425aaee3340dfa0b777927088ce0c071376c29ce025b82a",
    "precache": true
  },
  {
    "path": "./src/worldgen45/mme-bay-underpass.js",
    "sha256": "3209973b8179db0f3ed60d25c2aca5a0955d357d22c7a77329e14c31e614cf0c",
    "precache": true
  },
  {
    "path": "./src/worldgen45/mme-blueprint-corridors.js",
    "sha256": "5a922178e7dd0f81b1fccf76ca4751e0317b932d88b3ca18aeac258fe7eb869d",
    "precache": true
  },
  {
    "path": "./src/worldgen45/mme-branch-watershed.js",
    "sha256": "6d75b420f00b8fd4269d002f5a19e578e123ab0d1945f8f746ed219d1e74bd0f",
    "precache": true
  },
  {
    "path": "./src/worldgen45/mme-broken-highway.js",
    "sha256": "78d2b0e55bc91d74a23c8a1805bfd532e12b9f5615914a55c381526c7af8f977",
    "precache": true
  },
  {
    "path": "./src/worldgen45/mme-canal-producer.js",
    "sha256": "6ad06360b615f731cb3136d6fb6305034d79fe266dd5e5cf8ed7884f98f4cefa",
    "precache": true
  },
  {
    "path": "./src/worldgen45/mme-category-compatibility.js",
    "sha256": "04f7d74e349882a6decae94cb2ec096ea22335fd2a30e3f6bba68251d75c9c72",
    "precache": true
  },
  {
    "path": "./src/worldgen45/mme-cell-membranes.js",
    "sha256": "799eb0c02b4e1f9724e63a474319dc6a51f747783c9dcd3512d8ac727d247cf9",
    "precache": true
  },
  {
    "path": "./src/worldgen45/mme-cistern-colonnade.js",
    "sha256": "3d70e087798cc5bff566bf1bb1f84c17dd67de929afcf554c363f37ed3533f81",
    "precache": true
  },
  {
    "path": "./src/worldgen45/mme-clock-maintenance.js",
    "sha256": "b08fa46879f61978ccc46ca9da895cbda9e5f1999b1e5d365b024ed98113684c",
    "precache": true
  },
  {
    "path": "./src/worldgen45/mme-clockwork-grove.js",
    "sha256": "a2e5609cf4c1e0c7dbf84f5c880fa78c730e367bd0fa6c47a68bd453419f9e79",
    "precache": true
  },
  {
    "path": "./src/worldgen45/mme-coastal-factory.js",
    "sha256": "2b88c2ffd86834320812e29e85d7bcc43cda22234ad3b9c47acb97f938200e1b",
    "precache": true
  },
  {
    "path": "./src/worldgen45/mme-cold-logistics.js",
    "sha256": "50478e87b3566f9742735a0a69969b01c3980bc29bcb5dc593fcdbdff229f0bb",
    "precache": true
  },
  {
    "path": "./src/worldgen45/mme-composite-consumer-placement.js",
    "sha256": "c3ce01073a5a402242d3c7cbcd83a0c24548be560436bf01e32ee5e0032c8a06",
    "precache": true
  },
  {
    "path": "./src/worldgen45/mme-composite.js",
    "sha256": "d788b116647158525f63fe7d01dd622572f63402563d7ac31e2585ee4e3c250e",
    "precache": true
  },
  {
    "path": "./src/worldgen45/mme-concentric-fracture.js",
    "sha256": "f927c1e12c0c01e65cf9e72832778e881d63d1b4229ba4d42317c2fcb6474015",
    "precache": true
  },
  {
    "path": "./src/worldgen45/mme-contract.js",
    "sha256": "8eefdb8011ef1134f2a7c8a094299d8ff3d67cac3d0289e8ab1ea919569e5e73",
    "precache": true
  },
  {
    "path": "./src/worldgen45/mme-cooperative-placement.js",
    "sha256": "a1b237c1e58034a869b0fb3e76ddc7028c0f3dd97262621bd39ad7e61b5a4fda",
    "precache": true
  },
  {
    "path": "./src/worldgen45/mme-coral-atoll.js",
    "sha256": "3c6f292ad67aba311b9a1955999dd15c13c92b9c6803a21e2042d19cdbca3515",
    "precache": true
  },
  {
    "path": "./src/worldgen45/mme-core-compatibility.js",
    "sha256": "92057aea7a909a5bcb8cbbbe5abf35b874b496e3b3ae69a94845958f5873f059",
    "precache": true
  },
  {
    "path": "./src/worldgen45/mme-courtyard-school.js",
    "sha256": "be8a8e52a2d66b4a1c168656edb21f51291f7043428b0d138d114a7a9d85e0dd",
    "precache": true
  },
  {
    "path": "./src/worldgen45/mme-cove-village.js",
    "sha256": "6048f7e64f046a8ded5a640ff34780d3aa8b3bd7d612e54b51a6ad61b0f2e5d1",
    "precache": true
  },
  {
    "path": "./src/worldgen45/mme-crown-cloud.js",
    "sha256": "b724d8eb9336aede3c79c8a50791ccd170239a40e4350c94e510744f414b639d",
    "precache": true
  },
  {
    "path": "./src/worldgen45/mme-csc.js",
    "sha256": "4a946cfe4085548117b909e1ed02304a837dffb2864f34c185109dc599437560",
    "precache": true
  },
  {
    "path": "./src/worldgen45/mme-current-playable.js",
    "sha256": "eef485ee5602c4939dcb6e05b98a5ac052c0929193e6a97f1643165b4cb44ca6",
    "precache": true
  },
  {
    "path": "./src/worldgen45/mme-cut-paper-islands.js",
    "sha256": "6447b9049d352588c0f173ada40154fb6e60220b3d2f96e992b59b33e0efae06",
    "precache": true
  },
  {
    "path": "./src/worldgen45/mme-dam-intake.js",
    "sha256": "7ecd218a42cb5b7b0023381ec41f8e28b45bd1d058f4060b88c9535b596109ea",
    "precache": true
  },
  {
    "path": "./src/worldgen45/mme-dead-seed.js",
    "sha256": "12b49f30899d43224f3f9cfc1d3c0ded1554a8ff222edd401967f3c92f477836",
    "precache": true
  },
  {
    "path": "./src/worldgen45/mme-decay-content.js",
    "sha256": "79e19962f967cce7880cf36a0c03257e06391a987a50447c8d86f83a826db826",
    "precache": true
  },
  {
    "path": "./src/worldgen45/mme-dependency-authority.js",
    "sha256": "c2d0333ddaf6fd01e530fda56e4648d5521dc95c1d001a8fae9f4945627c6ca9",
    "precache": true
  },
  {
    "path": "./src/worldgen45/mme-dependency-compatibility.js",
    "sha256": "f06da6fd53d98e8922e1246b9359a85de28807be2fce13e7e6e7a4f052d3d15b",
    "precache": true
  },
  {
    "path": "./src/worldgen45/mme-digital-boundary-library.generated.js",
    "sha256": "da64a229c522b56844aa6dd1ba7633a3b3c57fbd3db55d5b7b238c6e977364ec",
    "precache": true
  },
  {
    "path": "./src/worldgen45/mme-digital-boundary-render.js",
    "sha256": "22f90dacd14c7d6b47110adf0b3b21fcf6c798f9f254e91c4adef245525e7472",
    "precache": true
  },
  {
    "path": "./src/worldgen45/mme-digital-boundary.js",
    "sha256": "8cfa67fea96107d3e6a44d7bd70473680fbabcc10db24f6263b30f0857906850",
    "precache": true
  },
  {
    "path": "./src/worldgen45/mme-digital-circuit-render.js",
    "sha256": "6750768280a96c643a760365c66763e0c7d66612ffaf45777d15e353def9196e",
    "precache": true
  },
  {
    "path": "./src/worldgen45/mme-digital-circuit.js",
    "sha256": "6a7725d7b35d8080a4ed723b1e80c9f03c0a6289b19c59ce41f813ba7d856fa0",
    "precache": true
  },
  {
    "path": "./src/worldgen45/mme-digital-computation-render.js",
    "sha256": "c3a40688e960c343d0a2074048e26a9e351ffddaa04cdc6645ca23be06a88a45",
    "precache": true
  },
  {
    "path": "./src/worldgen45/mme-digital-computation.js",
    "sha256": "212c13b56d2709b00c56299850985b3133f8118e4cd5c86b62a523d6b0f2b680",
    "precache": true
  },
  {
    "path": "./src/worldgen45/mme-digital-content.js",
    "sha256": "bdbb725927a3f5bd4d63bbb585f4d651c3149c02bc88db94d01786622fe0a320",
    "precache": true
  },
  {
    "path": "./src/worldgen45/mme-digital-cooling-render.js",
    "sha256": "a4e59beb8948b311f6ed101062098a734cf31b9237d6f7c49da90f4fe2d33bc8",
    "precache": true
  },
  {
    "path": "./src/worldgen45/mme-digital-cooling.js",
    "sha256": "8d46b71a1be43e615b910fa94343b8ddc939da63ac340121f5a9eff752b42838",
    "precache": true
  },
  {
    "path": "./src/worldgen45/mme-digital-garden-render.js",
    "sha256": "820332060ea91253833dbf2dfcf80aa9d66a12ddac31d44d026c33e890a210b8",
    "precache": true
  },
  {
    "path": "./src/worldgen45/mme-digital-garden.js",
    "sha256": "f176f94395523428323897798b5befc1b8b9fc979a8c3998481a969fa587a494",
    "precache": true
  },
  {
    "path": "./src/worldgen45/mme-digital-render.js",
    "sha256": "8868b283bac9fb2666da368f6ff52d76abd9d03afe32875d976b17aa2be9cf56",
    "precache": true
  },
  {
    "path": "./src/worldgen45/mme-directional-plane.js",
    "sha256": "e174c52078c3a15ddca1dbad6c736fea8265a023f7589c40c56f4521777cc82d",
    "precache": true
  },
  {
    "path": "./src/worldgen45/mme-dream-content.js",
    "sha256": "2a112e0bb5b7d5d7716b4276fd57ffbe18fb4ab89d4fc6bb80347b3cb791d9de",
    "precache": true
  },
  {
    "path": "./src/worldgen45/mme-dream-dry-pool.js",
    "sha256": "40f6db0a8d85d4c372e7a5e0c181817a728281d6025bf95e02c5c0508fda796e",
    "precache": true
  },
  {
    "path": "./src/worldgen45/mme-dream-galleries.js",
    "sha256": "ed7dfde52d46c99e6726349bba75e230ff14dce9a92010947b4ed28e5d55c18e",
    "precache": true
  },
  {
    "path": "./src/worldgen45/mme-dream-hotel.js",
    "sha256": "fa72518b0e617eed5afb3106fe1378ed3d5b8efc20e534ced3ff1daa5950020b",
    "precache": true
  },
  {
    "path": "./src/worldgen45/mme-dream-neighborhood.js",
    "sha256": "3d7eee911e1d33229b1d5bc66b5333373e83d35a40a9eadcbd24e4f6df39f546",
    "precache": true
  },
  {
    "path": "./src/worldgen45/mme-dream-pool-library.generated.js",
    "sha256": "96e1ad3eb2baf8dfe84b2d9911d87b329e5239b1a8657f2ba83c776710e622b9",
    "precache": true
  },
  {
    "path": "./src/worldgen45/mme-dream-pool-source.js",
    "sha256": "39359c6c78965734e8ab682162a7498fa409237dc1f1391fc0d499d83d0afac7",
    "precache": true
  },
  {
    "path": "./src/worldgen45/mme-dream-school.js",
    "sha256": "e7515fb8a34162c574ed9ee077cc09c27229296742cdb42853d0b24bec3b1971",
    "precache": true
  },
  {
    "path": "./src/worldgen45/mme-dream-window-garden.js",
    "sha256": "c0635eeaa8bf945867e7404d730a6c161f89bb13070390af1b0314a8daf370b7",
    "precache": true
  },
  {
    "path": "./src/worldgen45/mme-drowned-city.js",
    "sha256": "d9de459b1c4654d702023165db758a974af452d675af39ac7895c2a25339157f",
    "precache": true
  },
  {
    "path": "./src/worldgen45/mme-extreme-caldera-codec.js",
    "sha256": "d2c964b8a65fd59ea2e054b84d0177c117af965096680401d7759c20186987ce",
    "precache": true
  },
  {
    "path": "./src/worldgen45/mme-extreme-caldera-library.generated.js",
    "sha256": "4836a86a5b07527a5d495a07f603a73e35b3f10e2ab5be282c3841e267dda58c",
    "precache": true
  },
  {
    "path": "./src/worldgen45/mme-extreme-caldera-source.js",
    "sha256": "6a867f3d1a41a41c2d14a1803ba6acd3269cedd68a8c4aff4f86b6b52b05668a",
    "precache": true
  },
  {
    "path": "./src/worldgen45/mme-extreme-caldera.js",
    "sha256": "c3abdc75825c13ee01d280b55732f88864fe7aa3aadb74dcb67ecb796802e5aa",
    "precache": true
  },
  {
    "path": "./src/worldgen45/mme-extreme-content.js",
    "sha256": "234223ebc8215562c782b4bef667f17752267553361f5d523e3e1dfebcdbda8b",
    "precache": true
  },
  {
    "path": "./src/worldgen45/mme-extreme-glacier-codec.js",
    "sha256": "27b736cbd5ed616684e6d4ba56f430e74b42cc5e5adcd02bea0794a678c0415c",
    "precache": true
  },
  {
    "path": "./src/worldgen45/mme-extreme-glacier-library.generated.js",
    "sha256": "3be46edffd262e2d7ea45fd6998ee9c613b6fb0966ad4f21db2ebff934b9e640",
    "precache": true
  },
  {
    "path": "./src/worldgen45/mme-extreme-glacier-source.js",
    "sha256": "c256596640781eac28f6d27efc6d65c588c8058a4cf8af22b1e90a871086f199",
    "precache": true
  },
  {
    "path": "./src/worldgen45/mme-extreme-glacier.js",
    "sha256": "116f01d583ba3f2e8f9abb7313ccfd32bf00cc9f84cbcc5b549f9e29dda59a1e",
    "precache": true
  },
  {
    "path": "./src/worldgen45/mme-extreme-spring-codec.js",
    "sha256": "237b18f85080b8891ade5ee5ccaee856bf2adba921d1d54d9c975c704447f85a",
    "precache": true
  },
  {
    "path": "./src/worldgen45/mme-extreme-spring-library.generated.js",
    "sha256": "3dbe456d8885c9d5fa1647df590964456ce8290f0b276c5f547701ef734baa1f",
    "precache": true
  },
  {
    "path": "./src/worldgen45/mme-extreme-spring-source.js",
    "sha256": "01fb55381aa03b383a9f918a49ccdf2db34d1b8bd88a8ee1cbe8beefa7c3a54d",
    "precache": true
  },
  {
    "path": "./src/worldgen45/mme-extreme-spring.js",
    "sha256": "be4583c7e082697a729c508530c2933d373112fa7e367c68393b4918ff092f03",
    "precache": true
  },
  {
    "path": "./src/worldgen45/mme-facility-content.js",
    "sha256": "80416d4f52f1e80358be17bc4c54a5e8eef45e492df7e63d254298bf9f7a817a",
    "precache": true
  },
  {
    "path": "./src/worldgen45/mme-fairy-tale.js",
    "sha256": "68181cb827a7bd258b376871e64d1577c781f44ea3bafbf9ac16657ce565538c",
    "precache": true
  },
  {
    "path": "./src/worldgen45/mme-fibre-bundles.js",
    "sha256": "a83b9354eb8a09c3210b0c2ad204ab0d20a57915334e0b4550e28bfc72bd3e17",
    "precache": true
  },
  {
    "path": "./src/worldgen45/mme-fibre-library.generated.js",
    "sha256": "f6331b25c6146f69d340fcad076f9318b8a0a3f2adf97cb2d48e995a5c871bc4",
    "precache": true
  },
  {
    "path": "./src/worldgen45/mme-flooded-arcades.js",
    "sha256": "806fc03c976470ea7f4197458c3544387fe542c850c0c7bda55b04e5e36fb222",
    "precache": true
  },
  {
    "path": "./src/worldgen45/mme-floor-lifecycle.js",
    "sha256": "98328cbf966fe6243935307293a357dcfecab0968876cfe21a2d9aabfe760316",
    "precache": true
  },
  {
    "path": "./src/worldgen45/mme-foundation-identity.js",
    "sha256": "43581824cd5bb8670afc852b641ba068eed42598a8a3a404f7495c2d81b5052c",
    "precache": true
  },
  {
    "path": "./src/worldgen45/mme-frozen-harbor.js",
    "sha256": "e729ef8c80fa2134e2e8ab47fdc6963ab89de9a3b95279692dc132ec0934cdca",
    "precache": true
  },
  {
    "path": "./src/worldgen45/mme-fungal-basin-library.generated.js",
    "sha256": "6d723fe28b1d948127bb3f1123045417efd0c4991a94f5331edbbdd063042236",
    "precache": true
  },
  {
    "path": "./src/worldgen45/mme-fungal-basin-render.js",
    "sha256": "0f9235056c5e9cd5af5f8298dce7af9a0c565302d1db69baa9bcd33c803f49ce",
    "precache": true
  },
  {
    "path": "./src/worldgen45/mme-fungal-basin.js",
    "sha256": "3235211909f373a9476b147cc61f4286defb59729fe37680cccef56cb7988b16",
    "precache": true
  },
  {
    "path": "./src/worldgen45/mme-fungal-producer.js",
    "sha256": "27505cbd62f996444f9aeccd4553fa987410660a7921979b0db7a98afa656776",
    "precache": true
  },
  {
    "path": "./src/worldgen45/mme-generation-ship.js",
    "sha256": "f3c7e126669e2fa0b7204d0df6a6d53b1d2c33119bee98f61d94fb2fb39aca40",
    "precache": true
  },
  {
    "path": "./src/worldgen45/mme-geography-structure.js",
    "sha256": "9421d6da351bd09de6a572e892e1fa12ce2ed01d21cab5b052de1963532e8d28",
    "precache": true
  },
  {
    "path": "./src/worldgen45/mme-glass-gardens.js",
    "sha256": "9d93d7fe052178c920788d0634b3592d369b7c85164a0686813b797e5ce353f9",
    "precache": true
  },
  {
    "path": "./src/worldgen45/mme-goal-structure.js",
    "sha256": "865dc7fbc63f4b0b6f7e0fab73c0b208f68edb9b56f73533edbe2f190e6d578b",
    "precache": true
  },
  {
    "path": "./src/worldgen45/mme-goal-template.js",
    "sha256": "4b68f724d240c6d9a3d1c0196403278e8b4c7998bbe1274570be90cdb90c688b",
    "precache": true
  },
  {
    "path": "./src/worldgen45/mme-goal-verifier.js",
    "sha256": "2d381b47ad0b79e77dc83084357ca05a54f5a43d1e18aa16d33f5581ddef1f4a",
    "precache": true
  },
  {
    "path": "./src/worldgen45/mme-grain-boundaries.js",
    "sha256": "55ab7e9349a804dec9809ff8bd73ce85719109efdea56b16295e069606c757bf",
    "precache": true
  },
  {
    "path": "./src/worldgen45/mme-grain-library.generated.js",
    "sha256": "53f3525cdffd261423ef7e9f4eb5c450509355e80501ce702b4ba7aa0b3ef7d4",
    "precache": true
  },
  {
    "path": "./src/worldgen45/mme-graph-city.js",
    "sha256": "c328dc8193e0bc213c6217ccccf8afdfc1c7e7527e8ac313290a6c7bab325976",
    "precache": true
  },
  {
    "path": "./src/worldgen45/mme-grass-airfield.js",
    "sha256": "198c7f8983dd0303e4dc0be17a5b1b59c5b5276d8764a990aee276bb63762c55",
    "precache": true
  },
  {
    "path": "./src/worldgen45/mme-greenhouse-library.generated.js",
    "sha256": "60b85f5626c2c02a0721c0453504eb7ed12d9e7a7e493bf12bdf2c2e21edc904",
    "precache": true
  },
  {
    "path": "./src/worldgen45/mme-greenhouse-source.js",
    "sha256": "09c69ebe9dc8bbcac16cf01ea2fd1b5e4ae94770bcf55ae150ef558191ca59fa",
    "precache": true
  },
  {
    "path": "./src/worldgen45/mme-greenway-network.js",
    "sha256": "2fd6bee37f94cb7d609b502ce7c5cd0fd614d532204e98e1f7a017ff0f2f0a6b",
    "precache": true
  },
  {
    "path": "./src/worldgen45/mme-heavy-kernel-observer.js",
    "sha256": "68b230a0a0724b6a9e4a7351c06930170ee7398c9f2c42c70205333cb9ea93c0",
    "precache": true
  },
  {
    "path": "./src/worldgen45/mme-hex-library.generated.js",
    "sha256": "1c9f89cd91a5dcb607fc8bdc69a7adaf9c94b99c5f63b8760502d6944b9750fb",
    "precache": true
  },
  {
    "path": "./src/worldgen45/mme-highway-library.generated.js",
    "sha256": "e96997c00358134e127f54b474d2d3673f8e23bbb4cadb78da0d4862745823dc",
    "precache": true
  },
  {
    "path": "./src/worldgen45/mme-highway-source.js",
    "sha256": "5c4222b7f9f7868bc8435ba7c96f62639d34eaa7d494b11d99860b1472a07e1b",
    "precache": true
  },
  {
    "path": "./src/worldgen45/mme-history-content.js",
    "sha256": "55668ad8e861e7fa29212a1b71b2f2b8483c280821ab1408aa5b7a3c07abe7cc",
    "precache": true
  },
  {
    "path": "./src/worldgen45/mme-history-execution-policy.js",
    "sha256": "e8ffbb58eeee78944fcceb751bd577b14d4890170381c67a6ed2619aab501d85",
    "precache": true
  },
  {
    "path": "./src/worldgen45/mme-history-farmland.js",
    "sha256": "fa24de180171a061b175730043262e198d569f19e2114d4f07640c095e745cbd",
    "precache": true
  },
  {
    "path": "./src/worldgen45/mme-history-industry-urban.js",
    "sha256": "07b66bdb7c4c7ee542c2994f2354e848f2addd78e91a634e9d5ea81bd22a7fbb",
    "precache": true
  },
  {
    "path": "./src/worldgen45/mme-history-industry.js",
    "sha256": "c81820bd728bd7ec168f824e568dfd512dd47e3f5ac66dff10d320219f2e3e6d",
    "precache": true
  },
  {
    "path": "./src/worldgen45/mme-history-pilgrim.js",
    "sha256": "3c3fd409bfaba9ebdeb9aa92c4c5400abc51bb5d7e5118d782dfdbff1e473736",
    "precache": true
  },
  {
    "path": "./src/worldgen45/mme-history-rail-library.generated.js",
    "sha256": "ad61483599ddabedbfc1137a2504b8e733a716a78f571d917855b9397384f423",
    "precache": true
  },
  {
    "path": "./src/worldgen45/mme-history-rail-source.js",
    "sha256": "546e5ba885e19989f1ec79089159101bf34c310a4e9acd561b47f21428d7c608",
    "precache": true
  },
  {
    "path": "./src/worldgen45/mme-history-rail.js",
    "sha256": "df7bd85db4710eb401d537b84a1daea3eb2221c41a8267e8902718f50b813dfa",
    "precache": true
  },
  {
    "path": "./src/worldgen45/mme-history-trade.js",
    "sha256": "5984a7eb5f0f4153e0880e10b9c8fd2718140c622ee306ae637497fc2259724e",
    "precache": true
  },
  {
    "path": "./src/worldgen45/mme-hospital-wards.js",
    "sha256": "0baea4a7b527dee9d655acd9494f1a1972acae3513f5db377f4e205eca925b4c",
    "precache": true
  },
  {
    "path": "./src/worldgen45/mme-hotel-ring.js",
    "sha256": "b281c313279c638ed993874eb415795c70b9fbbdddb0c561948a5766f88bdd67",
    "precache": true
  },
  {
    "path": "./src/worldgen45/mme-housing-estate.js",
    "sha256": "9c781728eb06a78b6b9c8b97c59de104bd67305ace65402909410edbe201bb58",
    "precache": true
  },
  {
    "path": "./src/worldgen45/mme-hypha-codec.js",
    "sha256": "7279187feac18e4f2fd58a945d358979f70d09013514d36cef335b79d4f39c1f",
    "precache": true
  },
  {
    "path": "./src/worldgen45/mme-hypha-library.generated.js",
    "sha256": "f3b36318c44ce081fc3bdb942e441eca55d25a292c029f62fa6a81a84bd607aa",
    "precache": true
  },
  {
    "path": "./src/worldgen45/mme-hypha-source.js",
    "sha256": "9ea858807263cc9345a5292770d8b896de8c9f9893741aaf62ac39660d18763f",
    "precache": true
  },
  {
    "path": "./src/worldgen45/mme-hyphal-web.js",
    "sha256": "4ffbcf25fc43d73695874755828ef2b5eda7523dde749611cf60de44b747f989",
    "precache": true
  },
  {
    "path": "./src/worldgen45/mme-ice-moon-library.generated.js",
    "sha256": "55c4b22d41de67d49a26d466da14fe41928b2cf15ef555c19da58e9141b98284",
    "precache": true
  },
  {
    "path": "./src/worldgen45/mme-ice-moon-render.js",
    "sha256": "909a012252e5abbf0ff8fe8447ef6f4bfdf079f4e671db39ed311947b2ec534e",
    "precache": true
  },
  {
    "path": "./src/worldgen45/mme-ice-moon.js",
    "sha256": "42d297dc28ee8ef6cf5f1ddf1faf2a970f784eacdfc8d7a0ca5b799102b9fe26",
    "precache": true
  },
  {
    "path": "./src/worldgen45/mme-infrastructure-content.js",
    "sha256": "7d906aaf7d83b704bdc96518dfac1cb52c17f6c1a1bf6a1923804588fc2ef50c",
    "precache": true
  },
  {
    "path": "./src/worldgen45/mme-japanese-content.js",
    "sha256": "e5dc93a8fc37f23015a174c69454a8e5738093fae1907ed558fbb513eb9d163e",
    "precache": true
  },
  {
    "path": "./src/worldgen45/mme-k1-execution.js",
    "sha256": "4aaa5743b09fa6c2d79aab91ab1c9f7305e809ef0c60a75f22d40a8446a6ccfc",
    "precache": true
  },
  {
    "path": "./src/worldgen45/mme-k1-source-closure.js",
    "sha256": "ed8e707a6bd945e913a93ba0d5130365ff7809c3df3882b6d9bb3eee28f4659a",
    "precache": true
  },
  {
    "path": "./src/worldgen45/mme-k1-terminal.js",
    "sha256": "3c5825a5d245b5b8bc366fadc303e8a13a188a1c4d3e47539ca25c181cac090d",
    "precache": true
  },
  {
    "path": "./src/worldgen45/mme-kelp-forest.js",
    "sha256": "314913d0864dafd115581f81a126dc3a912d1bb551daad5bee0d0865fdf93bb8",
    "precache": true
  },
  {
    "path": "./src/worldgen45/mme-landmark-route.js",
    "sha256": "0bcd55fca45dc95341bfa64cd32760014852b1f9faa115b89f5876fa4d3c5567",
    "precache": true
  },
  {
    "path": "./src/worldgen45/mme-landmark-v2.js",
    "sha256": "d953579b52e4390ffa3c91f59fbb944d1e28a555a15e5d39eb657c8029546796",
    "precache": true
  },
  {
    "path": "./src/worldgen45/mme-layer-garden.js",
    "sha256": "a99c8df97dd3d3e45acb2761d32dcae6bd62d09af4d88098add6b36338289c32",
    "precache": true
  },
  {
    "path": "./src/worldgen45/mme-local-composition.js",
    "sha256": "1ae09d1e12532f213ae47025db53856f4b7fa223a555d3d9c9b96d59881dfbc3",
    "precache": true
  },
  {
    "path": "./src/worldgen45/mme-lunar-base.js",
    "sha256": "2ce31024c8e5fbad22a833626012c6747465a5fc59a622485924a4d1439f4476",
    "precache": true
  },
  {
    "path": "./src/worldgen45/mme-maintenance-library.generated.js",
    "sha256": "c0a52a41cf516214be196afb26dba2d9d5be8e359bb0225a980c53797f713bb5",
    "precache": true
  },
  {
    "path": "./src/worldgen45/mme-market-backyards.js",
    "sha256": "1daba28054a36cc61247eaedfcf03f90782efdb4dcc929f4116f82cb0f766fcc",
    "precache": true
  },
  {
    "path": "./src/worldgen45/mme-marshalling-library.generated.js",
    "sha256": "b0cbd1adb4be0402aed0a5268247a316f0356f0f47fefbd5f38fb9cd13a49d28",
    "precache": true
  },
  {
    "path": "./src/worldgen45/mme-marshalling-source.js",
    "sha256": "13517787f290828d76e0185bba0a681465ee4f56826b562377a2abececfc439b",
    "precache": true
  },
  {
    "path": "./src/worldgen45/mme-marshalling-yard.js",
    "sha256": "e7039a4d1112c3fef3d6405f127edb32b4e2dec30166f0b74b320c9d6db5bd54",
    "precache": true
  },
  {
    "path": "./src/worldgen45/mme-martian-library.generated.js",
    "sha256": "7d131d0c3b9f220abf790621a424780653162f83c2eada3e0022ef94807ba881",
    "precache": true
  },
  {
    "path": "./src/worldgen45/mme-martian-plain.js",
    "sha256": "ab1ae205c33107ff02baf0f4c49c870e1c795a4bee9c89ca51f352b703e936df",
    "precache": true
  },
  {
    "path": "./src/worldgen45/mme-megastructure-content.js",
    "sha256": "c680d245ca17dcdd9e523d859fdea92e6843f6a736c9c6e282024afd8767d155",
    "precache": true
  },
  {
    "path": "./src/worldgen45/mme-microscopic-content.js",
    "sha256": "ac8e3fceeab06fbe4d85e5b5a2ffcaf28a9314022e83cc55772cdc2bd92b82f6",
    "precache": true
  },
  {
    "path": "./src/worldgen45/mme-myth-content.js",
    "sha256": "47e3e2bae9e3911383ffdca9b94539811281d33d42bcd5c9c4ecd687abf07e31",
    "precache": true
  },
  {
    "path": "./src/worldgen45/mme-myth-divide.js",
    "sha256": "fb003dada9ea6b54c15ac221fd5813f9e0d15bdba4e93b68b82fd9ad53efc73b",
    "precache": true
  },
  {
    "path": "./src/worldgen45/mme-myth-fjord.js",
    "sha256": "514ad90ddf6c923fd06079066d58d5ee3eae08f1d981f73a8912c38acec4a872",
    "precache": true
  },
  {
    "path": "./src/worldgen45/mme-myth-grove.js",
    "sha256": "838d1f206dc209a86fc1ac59a871a58222618cb3bec2f668318d75a7e61c2acf",
    "precache": true
  },
  {
    "path": "./src/worldgen45/mme-myth-pass.js",
    "sha256": "5c47bbb3c7390807422e49863cd3e1d5519d2a23253ec2e7bdb01a3ced5cd3bc",
    "precache": true
  },
  {
    "path": "./src/worldgen45/mme-myth-ring.js",
    "sha256": "1098a709fbb872b5d9570aa00634411914de1589d59f99e25b593b8c2280609b",
    "precache": true
  },
  {
    "path": "./src/worldgen45/mme-myth-underworld.js",
    "sha256": "b4c34757cba0fe6c7f1531c62271e17802f54126e847a7fdc9f397e66b626c08",
    "precache": true
  },
  {
    "path": "./src/worldgen45/mme-nature-content.js",
    "sha256": "449aa1b097df08cee9a0cc54acea991920fea4f60f2885deca46fbd0b5d82b6c",
    "precache": true
  },
  {
    "path": "./src/worldgen45/mme-nature-fields.js",
    "sha256": "47f661a173d4648730e09b2ad9b5dd036584f886b42a67a6622e138dbb842d28",
    "precache": true
  },
  {
    "path": "./src/worldgen45/mme-nature-floodplain-v2.js",
    "sha256": "6f7c525b1fe7b82267b2f2c5f3a7b54b86b5e5df89f881bdce09abfc947847d2",
    "precache": true
  },
  {
    "path": "./src/worldgen45/mme-nature-floodplain.js",
    "sha256": "79af30552304fc9082323886d350a7fca11a2df1cde395aa70d5cd4c2ec9fac7",
    "precache": true
  },
  {
    "path": "./src/worldgen45/mme-nature-headwaters-v2.js",
    "sha256": "40b3f05d55c6e37ef459da54102c8930ad7235f38cf8262c1adae049ca130d33",
    "precache": true
  },
  {
    "path": "./src/worldgen45/mme-nature-headwaters.js",
    "sha256": "0173f4bceb0972426d396fcc3370975b9e1d240a0182efa8a3e8bc65e0acf381",
    "precache": true
  },
  {
    "path": "./src/worldgen45/mme-nature-karst-v2.js",
    "sha256": "ac56b08c656ead52c14379534585f2e2dd61c04fb4fafeb6a362f7b7bc9bab9e",
    "precache": true
  },
  {
    "path": "./src/worldgen45/mme-nature-karst.js",
    "sha256": "0ba240c16fc65adfe160b6fe09ff5de00f8ea47980c67d05c8105b175444f8ba",
    "precache": true
  },
  {
    "path": "./src/worldgen45/mme-nature-meadow-v2.js",
    "sha256": "ba3b2be10f2ee4bfcb48f4e9bc7a5edd118862083f3f2af5c71af4462db38b06",
    "precache": true
  },
  {
    "path": "./src/worldgen45/mme-nature-recovery-v2.js",
    "sha256": "483eb0de478485bba26bfe7d39303203cb1ce01c053ab3f033c0e9f01e324228",
    "precache": true
  },
  {
    "path": "./src/worldgen45/mme-nature-recovery.js",
    "sha256": "946d9bb53d312013c1ab4ce7da8e287b4cbd8360d65fb2d5c747610ed1197927",
    "precache": true
  },
  {
    "path": "./src/worldgen45/mme-nature-render.js",
    "sha256": "d93ceab82fc1cd085ce6655725657bd7e11a6007c70db8811f944fef52174c92",
    "precache": true
  },
  {
    "path": "./src/worldgen45/mme-nature-valley-v2.js",
    "sha256": "23c4f4925f0edad57e81f68cd692984ad1d8c680ca9a3e91c7e3d2fea40413f9",
    "precache": true
  },
  {
    "path": "./src/worldgen45/mme-nature-valley.js",
    "sha256": "ca0ba2263701b079da07f77ee4c3e133304fc574e9c225c7b858d7fce915f930",
    "precache": true
  },
  {
    "path": "./src/worldgen45/mme-objective-contract.js",
    "sha256": "f4fbdc9a6ca28ddf28ae7d7e94887d9a160ea239c6e759310c8e541569f7d812",
    "precache": true
  },
  {
    "path": "./src/worldgen45/mme-objective-handoff.js",
    "sha256": "1abf0f5e3eb2d0e5a51e5ca1e35da183faccfd94c854c9e517dc6259aa6cf675",
    "precache": true
  },
  {
    "path": "./src/worldgen45/mme-objective-trace.js",
    "sha256": "4efa5e5ad166671318d29a5c7ce87d5fbdbb089e4634163ffa78c44a4fd90114",
    "precache": true
  },
  {
    "path": "./src/worldgen45/mme-ocean-content.js",
    "sha256": "8d196b4bed067937ae8754256f2145b94f242ad3fb4fdb5138f3f838f66dc809",
    "precache": true
  },
  {
    "path": "./src/worldgen45/mme-onsen-valley.js",
    "sha256": "1f98192f9c6da7ec254b5fbc18b1ec5071fb24304b0408a3e6653976459a6c64",
    "precache": true
  },
  {
    "path": "./src/worldgen45/mme-orbital-courts.js",
    "sha256": "3333d32d428d379fc33ce8c18a33bd5e4b120d24585701d4f892ffce7cd90405",
    "precache": true
  },
  {
    "path": "./src/worldgen45/mme-orbital-library.generated.js",
    "sha256": "bc33a5440e9419eb79e08b1bd4acd9490e5e56890fab7c25c816be258e930de0",
    "precache": true
  },
  {
    "path": "./src/worldgen45/mme-orbital-source.js",
    "sha256": "6b2d0185d9ea0ee9b3f858a237d983c9081490c39370918b59f5d935213f7395",
    "precache": true
  },
  {
    "path": "./src/worldgen45/mme-orchard-castle.js",
    "sha256": "7c5d1d8b4d131b45a2043147afc5eb23d1c3264f27a0dac585bd306297fab204",
    "precache": true
  },
  {
    "path": "./src/worldgen45/mme-paper-islands.js",
    "sha256": "6da94fe4bba23c2387628f95b583b8c335b82f7b8ce5e94100b1e195bff9347d",
    "precache": true
  },
  {
    "path": "./src/worldgen45/mme-paper-town-library.generated.js",
    "sha256": "c776a342553b77a4455525f42c0f11d29aa1ddd683a466b7b2cd2c672a9131ff",
    "precache": true
  },
  {
    "path": "./src/worldgen45/mme-paper-town.js",
    "sha256": "5baf41efc9e4b9a98fb6a3ba43c9dc07ed2d30da13a5ee88cd8c0ee20dee5900",
    "precache": true
  },
  {
    "path": "./src/worldgen45/mme-pencil-canyon.js",
    "sha256": "5bb93224b3800aa7c21449ae7313bcda156f7af8798044eec4486f05ef6a856d",
    "precache": true
  },
  {
    "path": "./src/worldgen45/mme-pipe-aggregation.js",
    "sha256": "d51215fd0fba57027cb4c1c3506dea7ea8ca85acf014983f62e04e4241d74605",
    "precache": true
  },
  {
    "path": "./src/worldgen45/mme-pipe-library.generated.js",
    "sha256": "463273981e3628c86ad1116862ee4414932291590bb4abf65554deb9712e9d77",
    "precache": true
  },
  {
    "path": "./src/worldgen45/mme-pipe-source.js",
    "sha256": "66432ec40c8c011cd57d45348f91d345aa102520b94edcce4508b04a1c602ad1",
    "precache": true
  },
  {
    "path": "./src/worldgen45/mme-planet-content.js",
    "sha256": "86aafa270511b41e55d5e851622260c5a4b4d6666651edda5dbf7f70d292a482",
    "precache": true
  },
  {
    "path": "./src/worldgen45/mme-psc-structure.js",
    "sha256": "5f6c6a13d72b880cc62d8f6c59b41dd062ce019daa021db8ab6635b8e5054ada",
    "precache": true
  },
  {
    "path": "./src/worldgen45/mme-quarry-library.generated.js",
    "sha256": "28270f6ee216172d6168705842ae8ca1ab110c4fa4cb2969225c9f6230472069",
    "precache": true
  },
  {
    "path": "./src/worldgen45/mme-quarry-source.js",
    "sha256": "ed531c24b7a8ecf4aca06c4eaa7eaeeccdbe9e48d5bf9c8ef65f80f5cf2ca923",
    "precache": true
  },
  {
    "path": "./src/worldgen45/mme-quarry-terraces.js",
    "sha256": "2d0a809d935775e19efcd26c6efd470cb2a88376f931f93e18df4cc087f59a17",
    "precache": true
  },
  {
    "path": "./src/worldgen45/mme-raw-consumer-contract.js",
    "sha256": "ffefa5dba5153c0c7c53cb6ac72d0386bac19c43c118ec2188f56b24ead3c1ad",
    "precache": true
  },
  {
    "path": "./src/worldgen45/mme-reclamation-canal-source.js",
    "sha256": "1bb918d4300b0b3e4f660439f530946728628ad99c6be739829ed943579562e0",
    "precache": true
  },
  {
    "path": "./src/worldgen45/mme-reclamation-canals.js",
    "sha256": "3e17e8f58ae8f31a91dd3de8ebf196f558568a3cc3e49c9bcf6682fd271f83c6",
    "precache": true
  },
  {
    "path": "./src/worldgen45/mme-reclamation-content.js",
    "sha256": "5c1a22a6ec9985029115eee0afb61726febe1bace8ca041ab0ff808edb2e321d",
    "precache": true
  },
  {
    "path": "./src/worldgen45/mme-reclamation-corridor-source.js",
    "sha256": "869ca681b7da82890298c3a80096ba8a7a35859e13d8d160f4b6a8d91c58355e",
    "precache": true
  },
  {
    "path": "./src/worldgen45/mme-reclamation-corridor.js",
    "sha256": "ccaf422a4f8a27dc051b763fc6efd8c045ac1c24309cc0651f6a91f9a2c4b10a",
    "precache": true
  },
  {
    "path": "./src/worldgen45/mme-reclamation-garden-library.generated.js",
    "sha256": "44cd53c10585f04daa23ffd549b6d9b3acea5cdc99b185823cd5a76e2446362d",
    "precache": true
  },
  {
    "path": "./src/worldgen45/mme-reclamation-garden-source.js",
    "sha256": "a64c6f4aa0724a07c409e7b9387e1e2d4a6a8facb8c45b134c1e0aa330c9e000",
    "precache": true
  },
  {
    "path": "./src/worldgen45/mme-reclamation-garden.js",
    "sha256": "fc733382674830e386f7d5a19d13804b34c4d6f1191d3b2bda01d6e6e309974b",
    "precache": true
  },
  {
    "path": "./src/worldgen45/mme-reclamation-glass-machine-library.generated.js",
    "sha256": "db9762ccd928348efb2e4a3b0b2d69fd459511611c4999836db52237bdda5d82",
    "precache": true
  },
  {
    "path": "./src/worldgen45/mme-reclamation-glass-machine-source.js",
    "sha256": "a23536c8d408b397f0095c909657dad2408f9ce4ec9897d44ad38924e19cddb8",
    "precache": true
  },
  {
    "path": "./src/worldgen45/mme-reclamation-glass-machine.js",
    "sha256": "8125e89ccbc32372a247de46da10fc6472e91d21ecff7bb3910bc80eed1e70b6",
    "precache": true
  },
  {
    "path": "./src/worldgen45/mme-reclamation-harbor-source.js",
    "sha256": "7916e016b36e69b361153db163adf4b030861cbd9299a3a35494a75ea3da88f0",
    "precache": true
  },
  {
    "path": "./src/worldgen45/mme-reclamation-harbor.js",
    "sha256": "ac83d3aa85c80bc7d70220ead9a00681e0ace2c346bb00a8419301b15acad66c",
    "precache": true
  },
  {
    "path": "./src/worldgen45/mme-reclamation-polder.js",
    "sha256": "7e8e766625c595a3c75897d5996a48754c213a059fc5e515ead0be133522a024",
    "precache": true
  },
  {
    "path": "./src/worldgen45/mme-reclamation-semantic.js",
    "sha256": "78a0ebda5b8a09f7bcf6a620547ba19907d970b5d4dc38099dc4c76de065b6aa",
    "precache": true
  },
  {
    "path": "./src/worldgen45/mme-recursive-garden.js",
    "sha256": "29460083435d8eef1e491b2e713228ed6e4c0fa54f3c9f93db8a948e8328af52",
    "precache": true
  },
  {
    "path": "./src/worldgen45/mme-recursive-library.generated.js",
    "sha256": "996df8e5949629fa2ada14ef85139fea6943b9514d6df006382949cce20c2452",
    "precache": true
  },
  {
    "path": "./src/worldgen45/mme-regional-atoll.js",
    "sha256": "34dce8e9e52a5a54786ba1cd04ad17f7b53d9e13586a225128144c756e7ef592",
    "precache": true
  },
  {
    "path": "./src/worldgen45/mme-regional-content.js",
    "sha256": "a509dd4938741ab12c51052a9303129a626632c16d868c8070a9a6602cbe4c32",
    "precache": true
  },
  {
    "path": "./src/worldgen45/mme-regional-earthen.js",
    "sha256": "04266780113de858eb61162e0951771ef1d85bce7df989861efd1221c1ff87b9",
    "precache": true
  },
  {
    "path": "./src/worldgen45/mme-regional-gardens.js",
    "sha256": "3b5856c173f3910f375bdc0279f6a67253c846a67e3cb526f75e59f7b5417058",
    "precache": true
  },
  {
    "path": "./src/worldgen45/mme-regional-harbor.js",
    "sha256": "38ad67ec2bb197e22151688e1ac12a84123910fa0b8caaeb604fe944f1c5e385",
    "precache": true
  },
  {
    "path": "./src/worldgen45/mme-regional-terraces.js",
    "sha256": "d439499d8b78904543a6f1ea6e555abbf66391fccceccdfe3a595d8d734ad66e",
    "precache": true
  },
  {
    "path": "./src/worldgen45/mme-research-campus.js",
    "sha256": "ac78bcb91f306ea4a068bd9f5d62ceea4728e4ae3277e429e71828eb4a9c212d",
    "precache": true
  },
  {
    "path": "./src/worldgen45/mme-residential-lanes.js",
    "sha256": "46dc5885140e000a5b875414684499fafea88a825c4f65c44d888e083cb3fc49",
    "precache": true
  },
  {
    "path": "./src/worldgen45/mme-rice-terraces.js",
    "sha256": "a9bcaf6cd5e358910c09b27ea0aff05ea60ef237c44e09f022407b8f989cc8f0",
    "precache": true
  },
  {
    "path": "./src/worldgen45/mme-ring-habitat.js",
    "sha256": "cf84acb3a278c6f959ba17152074ed571966c25126262e61918b68f0c5d6eed8",
    "precache": true
  },
  {
    "path": "./src/worldgen45/mme-ring-library.generated.js",
    "sha256": "f0a5cd8ed4e839016ab603a900fcb776ca73b6a8b5dd63ba9f475b32e30056fb",
    "precache": true
  },
  {
    "path": "./src/worldgen45/mme-ring-source.js",
    "sha256": "1c14335a71d7f0f8450f75a168e4a4b0982e81222f7dd13517ea46cb85ceaab5",
    "precache": true
  },
  {
    "path": "./src/worldgen45/mme-riverside-offices.js",
    "sha256": "6d01d50dab84219e7979fd32bcf0628036103fca50877c6d9a104e2a574d1ded",
    "precache": true
  },
  {
    "path": "./src/worldgen45/mme-root-aquifer.js",
    "sha256": "b49c01b7ac999a61cb0e4ff0a9f48d5f0ca082b04d9b77fae26557a23b8acad4",
    "precache": true
  },
  {
    "path": "./src/worldgen45/mme-root-boulevard.js",
    "sha256": "f8e304bee0f6b03ea35930403b8c99e20cb58fdd86ea0a99913b999beab95aa1",
    "precache": true
  },
  {
    "path": "./src/worldgen45/mme-route-composition.js",
    "sha256": "6d23778899f4c049973360a8289b5579fb57cf4936fb1a07f5c563876af0d12c",
    "precache": true
  },
  {
    "path": "./src/worldgen45/mme-route-graph.js",
    "sha256": "ea81433c9e32918deb1ecd298ec9cdc70cfb143a0a3cbd20fa5531f3806909a0",
    "precache": true
  },
  {
    "path": "./src/worldgen45/mme-sand-city.js",
    "sha256": "48bc920d1132494000a1f8a9b1a0f19aa9ca9340a0e3cccc5b47a9b5f5ea9be3",
    "precache": true
  },
  {
    "path": "./src/worldgen45/mme-sap-hollow.js",
    "sha256": "81790b8fd07cfd1e15a4261cc758377e65c7dc20c407abc69ca041672a4e9515",
    "precache": true
  },
  {
    "path": "./src/worldgen45/mme-sea-embankment.js",
    "sha256": "b4a2f1073012fe3df71f628f6bc56a8e1a1a3d3f96cf044dc95f7c35916f97ff",
    "precache": true
  },
  {
    "path": "./src/worldgen45/mme-seawall-library.generated.js",
    "sha256": "07bbd4752d9f846af2a5817847c5e8e15576ed5d9021eb7f1a22a27e38b9138b",
    "precache": true
  },
  {
    "path": "./src/worldgen45/mme-seawall-source.js",
    "sha256": "106c10db218aa2222bd8a4b97b2c2af30eef5c5efd3c16ad2e0839d924f38f9d",
    "precache": true
  },
  {
    "path": "./src/worldgen45/mme-seed-library.generated.js",
    "sha256": "c7c0afd3a3c2cd823a2927af2cd19a9769f612b056e5af70b6fa77217db39562",
    "precache": true
  },
  {
    "path": "./src/worldgen45/mme-seed-storage.js",
    "sha256": "568b783bc27e3781b16581f112b1636350ff0e1c68de48274b605a8cbdc19f17",
    "precache": true
  },
  {
    "path": "./src/worldgen45/mme-sky-canopy.js",
    "sha256": "aeb83c0bcdb554002c48699f2d125ff4d8b03604d416da137562730cb627c495",
    "precache": true
  },
  {
    "path": "./src/worldgen45/mme-sky-content.js",
    "sha256": "c2fb160b6eeb0fb3d28ba44ad1ea19d52742a0bd782079a4994b284846ec2f5d",
    "precache": true
  },
  {
    "path": "./src/worldgen45/mme-sky-lake-render.js",
    "sha256": "eb2b88fd1c67961812127c995bebcefb72b70455da4107bee76f917f0092b26c",
    "precache": true
  },
  {
    "path": "./src/worldgen45/mme-sky-lake.js",
    "sha256": "f083769f445fde950b113e6c6d1a0c256a5980521e95f4b8ee3e43481e039236",
    "precache": true
  },
  {
    "path": "./src/worldgen45/mme-sky-storm.js",
    "sha256": "90dedad4e8143a4f22ed2adcd8cb9bc9f330c0266ebc4ed0665827134f897618",
    "precache": true
  },
  {
    "path": "./src/worldgen45/mme-sky-temple.js",
    "sha256": "580860a7a4e92a03550bc0cafd35b085fc5261c5bfe04902f68152429d1e6b2e",
    "precache": true
  },
  {
    "path": "./src/worldgen45/mme-sky-waterways-render.js",
    "sha256": "624375a87b5b8cda06217f5c9de561943b5a04eadc4c46e69091ab31d1988ece",
    "precache": true
  },
  {
    "path": "./src/worldgen45/mme-sky-waterways.js",
    "sha256": "66b36194e032ab80cc328dfac2dd13be7c7051eaed1ff439aea3ff38448a017e",
    "precache": true
  },
  {
    "path": "./src/worldgen45/mme-spatial-intent.js",
    "sha256": "f444b92b6187766048b45092f7c7afbd2f35945a1fc390b38daf3a5843558619",
    "precache": true
  },
  {
    "path": "./src/worldgen45/mme-spiral-braid.js",
    "sha256": "34f5e7596c9cf5bf30a4583ab3aca12b26ee538682e04ba9423be703e9e599f6",
    "precache": true
  },
  {
    "path": "./src/worldgen45/mme-stained-glass-garden.js",
    "sha256": "5db3ab4f5d4beb276e70df0bff4fda2a3b2706a4653c4b4c611e8caa154bfd12",
    "precache": true
  },
  {
    "path": "./src/worldgen45/mme-stair-contact.js",
    "sha256": "628a646d8efe9b132fb0e44de43a7766178529e5b5487d541e5f541314576b5d",
    "precache": true
  },
  {
    "path": "./src/worldgen45/mme-station-quarter.js",
    "sha256": "93b22061ee805615d339148f91a714f3cc3a70a73ddcf9e789eeb840b8070fe2",
    "precache": true
  },
  {
    "path": "./src/worldgen45/mme-stopped-machine.js",
    "sha256": "052b04a6a97047feb60740b4a8e8adb91268735fac2ca65b85c3bb72405d2339",
    "precache": true
  },
  {
    "path": "./src/worldgen45/mme-substation.js",
    "sha256": "3856498367d44117b43fcaa2582cee9c13fa56f4ee6b77f5efd3148ab5015550",
    "precache": true
  },
  {
    "path": "./src/worldgen45/mme-switchyard-library.generated.js",
    "sha256": "98fb3835fa5f5772212de556bd713c2bad58d6ad5d7cad282d146ad823cec727",
    "precache": true
  },
  {
    "path": "./src/worldgen45/mme-switchyard-source.js",
    "sha256": "7f21e64a9156e0945d465fc3cb83a92c98c87ca2e94e1f4b64d8ca55bc03ae35",
    "precache": true
  },
  {
    "path": "./src/worldgen45/mme-tea-road.js",
    "sha256": "cd897c553c35b0af203d5440de5b602bc2e5248b278f3d9bdfadb31d9a169394",
    "precache": true
  },
  {
    "path": "./src/worldgen45/mme-terraform-frontier.js",
    "sha256": "3b230f6bae668acee357410f3407be5de66317735431bd4778a983ccb64fb92f",
    "precache": true
  },
  {
    "path": "./src/worldgen45/mme-terraform-library.generated.js",
    "sha256": "1945953a3fd2fa088e7e884a9280358199d7de3b1293bb0a641c039f9639ebd8",
    "precache": true
  },
  {
    "path": "./src/worldgen45/mme-thematic-stage.js",
    "sha256": "9d2edf0d8d727b324179d455d10f5a43da75857285b5136f3c74a9e6ad31b845",
    "precache": true
  },
  {
    "path": "./src/worldgen45/mme-thermal-garden.js",
    "sha256": "9ca427c2a5395694c12a80ad25b93fd13c1e4785278e620580242cd2bbdee251",
    "precache": true
  },
  {
    "path": "./src/worldgen45/mme-toy-canals.js",
    "sha256": "6c95093e4eb863a07f7276286f4029df3362b337e00483410c600934ec8245c6",
    "precache": true
  },
  {
    "path": "./src/worldgen45/mme-trench-observatory.js",
    "sha256": "830f261db41fbeb22e7bcd9607161db5004a3e5bf19b4349ba0677465f3ebe78",
    "precache": true
  },
  {
    "path": "./src/worldgen45/mme-typed-output-hash.js",
    "sha256": "e0ea011a0ef62bf8eb34907dff27e891ca9ea71060d6b3ae3e0a5988927b745d",
    "precache": true
  },
  {
    "path": "./src/worldgen45/mme-underground-aquifer.js",
    "sha256": "a1d087d747a8e2cc08137b007a4f4aeb0a419743e5e3336f205aedc0484b2135",
    "precache": true
  },
  {
    "path": "./src/worldgen45/mme-underground-buried.js",
    "sha256": "8e4824baf5db22531abd2eb5ffdbd37be99475371237ef9c2e64cb7f38034ffd",
    "precache": true
  },
  {
    "path": "./src/worldgen45/mme-underground-content.js",
    "sha256": "25dcc079388d137ed5e549bb6bb772dae4f2cb1b06ddd8ada1a00eedb42db9bf",
    "precache": true
  },
  {
    "path": "./src/worldgen45/mme-underground-cooling.js",
    "sha256": "17ada7cde467e304ce69fe121057fa63b95a23c237c17c6c254d0c0ddcfd94e1",
    "precache": true
  },
  {
    "path": "./src/worldgen45/mme-underground-ore-codec.js",
    "sha256": "07d3c56d92177cd29149fcdc452840e4b406e379ffab1232a013c5649371c769",
    "precache": true
  },
  {
    "path": "./src/worldgen45/mme-underground-ore-library.generated.js",
    "sha256": "e83cc7919f051c6b8412f5b45b9d12d3d97c955a6cb9ab49bb3faf36b4c13c35",
    "precache": true
  },
  {
    "path": "./src/worldgen45/mme-underground-ore-source.js",
    "sha256": "461871cb3b89bb472fd3286c8f87d229be15a378b23bbe95941d493047845c44",
    "precache": true
  },
  {
    "path": "./src/worldgen45/mme-underground-ore.js",
    "sha256": "71ec3e5b0faafee2794271a0959a97ad8a731c177e96087575ac201aeb3bbd12",
    "precache": true
  },
  {
    "path": "./src/worldgen45/mme-underground-sea.js",
    "sha256": "95de0ca0355ee4e9781803f9089cd6c62d5ff37ad5b8e15c60ae32a571527d24",
    "precache": true
  },
  {
    "path": "./src/worldgen45/mme-urban-content.js",
    "sha256": "302f9c0873c3e1dab12d1af82b46e70af37587f974061ce669a784e3d36f9f7b",
    "precache": true
  },
  {
    "path": "./src/worldgen45/mme-w03-directional-recovery.js",
    "sha256": "ea2cce03c3d3b1c39cbd9f4c2b0140d48bdbd6182b2f3f9fac152e4372798483",
    "precache": true
  },
  {
    "path": "./src/worldgen45/mme-weather-ash-library.generated.js",
    "sha256": "a6c8a87b55a6003adb4b4cded2732925a6d65f9c2ddb1af7e0731957b338ba1f",
    "precache": true
  },
  {
    "path": "./src/worldgen45/mme-weather-ash-render.js",
    "sha256": "1da5c8dfeec9875394bceebc59a18611e91a2488d759c29a35c77ad8b0be9e79",
    "precache": true
  },
  {
    "path": "./src/worldgen45/mme-weather-ash-source.js",
    "sha256": "a0ac50d0bd1d33427460d358a31e976593f0847663564723774def2f4272954f",
    "precache": true
  },
  {
    "path": "./src/worldgen45/mme-weather-ash.js",
    "sha256": "4cb4414a5049c4cecc7a1b8f03a0f8f351e0deca465c435e1296fe705cf5b3b8",
    "precache": true
  },
  {
    "path": "./src/worldgen45/mme-weather-content.js",
    "sha256": "ac30de8fcce1ddba4c3615e5b37aebb74ca8ac9795847ef99e83889352f153da",
    "precache": true
  },
  {
    "path": "./src/worldgen45/mme-weather-marsh-render.js",
    "sha256": "1ddb0f2fab4f9ac45619eeb4adc07ca619e0dfbba0a516407575cbd2c94a465f",
    "precache": true
  },
  {
    "path": "./src/worldgen45/mme-weather-marsh.js",
    "sha256": "0a43f999f52dcbcce2ac4f7c8c15bf956870a9bfdd80dd0d383231a86077d39f",
    "precache": true
  },
  {
    "path": "./src/worldgen45/mme-weather-petal-render.js",
    "sha256": "9979f63832fbd178691227bef3e86aceb3a8ed665b65f3f86b29d3dee1a1b220",
    "precache": true
  },
  {
    "path": "./src/worldgen45/mme-weather-petal.js",
    "sha256": "80f283ee68d7c99bc75411d4e01eecd3ea0cbce29ba40aafb66362d0ed002405",
    "precache": true
  },
  {
    "path": "./src/worldgen45/mme-weather-ridge-render.js",
    "sha256": "a6e2649e050b2708f896c73c9c12780a852bda05919850474dc9b2136f7f1300",
    "precache": true
  },
  {
    "path": "./src/worldgen45/mme-weather-ridge.js",
    "sha256": "4fb5cbf1c02632cffa3ba5a218731d7a5a65274eb3362326d438eba738c8de14",
    "precache": true
  },
  {
    "path": "./src/worldgen45/mme-weather-snow-library.generated.js",
    "sha256": "1c806697d199582fff9b829187b1094ff4bd9ff9c30a5db3aaa098053c5148c2",
    "precache": true
  },
  {
    "path": "./src/worldgen45/mme-weather-snow-render.js",
    "sha256": "981483fb106a62619ab3b60fb76306cdd69c03a17145cebf3c4d24ec4cb898af",
    "precache": true
  },
  {
    "path": "./src/worldgen45/mme-weather-snow-source.js",
    "sha256": "c2475238ebc1971efa2393eb60b6f9349408ef9d92601677f8f0601209cd4070",
    "precache": true
  },
  {
    "path": "./src/worldgen45/mme-weather-snow.js",
    "sha256": "208215386aa2acd9291f2d307baae84a0c597cf5539cdaab181dbc02efbe212e",
    "precache": true
  },
  {
    "path": "./src/worldgen45/mme-weather-white-night-render.js",
    "sha256": "217ecee9f10307825a978915d0d7ba95d5d850ce7afdab095daa8fcbe915db68",
    "precache": true
  },
  {
    "path": "./src/worldgen45/mme-weather-white-night.js",
    "sha256": "7ab775c7c68c6ed33da2c89dedda593e4d65aced06b7a9208e3f0e0570715eab",
    "precache": true
  },
  {
    "path": "./src/worldgen45/mme-world-tree.js",
    "sha256": "6b047f7ceb1e21c93da142756e311d6db974f08f34044da97cdb2444c088d5dc",
    "precache": true
  },
  {
    "path": "./src/worldgen45/mme-wreck-graveyard.js",
    "sha256": "5db74b9e787ef6e45340c66731c5f29a231d8553debb7f6df4c7cb9e59831df0",
    "precache": true
  },
  {
    "path": "./src/worldgen45/mme-writer-receipt.js",
    "sha256": "409b96c4d5ce2d022129031bed2a8270a087c49d94741e4696e785305330e21b",
    "precache": true
  },
  {
    "path": "./src/worldgen45/pipeline-execution-contract.js",
    "sha256": "63e702a36c405116a343c89dd33b315de4588d4d2504b474ea38240c9c65cc8b",
    "precache": true
  },
  {
    "path": "./src/worldgen45/pipeline-gameplay-projection.js",
    "sha256": "d65c4d22b7bca7c71d318d56c9b418704287701a204a2365656fae48caf54d11",
    "precache": true
  },
  {
    "path": "./src/worldgen45/pipeline-runtime-envelope.js",
    "sha256": "e7269cf1f0c9fdf4131ac9a68a951cd5543794a6d4ce3cb74c34bd1c37e86f49",
    "precache": true
  },
  {
    "path": "./src/worldgen45/pipeline-stamp-consumer.js",
    "sha256": "979b43ee1da6410f0e0d9b2cbce2ef88854c5629dd0490600263dea4ee4bb734",
    "precache": true
  },
  {
    "path": "./src/worldgen45/pipeline-work-contract.js",
    "sha256": "daa6dc1c015fe226dd1f57c152d1c1f777798545f1a18faca6f6dbd831268743",
    "precache": true
  },
  {
    "path": "./src/worldgen45/poisson-numeric-v2.js",
    "sha256": "ca3bb82e338a5e1e404964d176d1ca05d9931ac665b1a9d9a0533f4297418b9f",
    "precache": true
  },
  {
    "path": "./src/worldgen45/primary-natural-features.js",
    "sha256": "1e33656445e6a5b7909d53a0c7fbe616e957e62a299aa7ad0f20e555c0d73aec",
    "precache": true
  },
  {
    "path": "./src/worldgen45/procedural-noise.js",
    "sha256": "6c227df2d3252495edf58aaf25d94e68a895cbc2fdd6390fbfc8887099ad2db5",
    "precache": true
  },
  {
    "path": "./src/worldgen45/quality-diversity-algorithms.js",
    "sha256": "8f855c91105317d2a4597daeb7b75953d6630e2a6aa3e0bfe4d1015b0bd60011",
    "precache": true
  },
  {
    "path": "./src/worldgen45/required-region.js",
    "sha256": "6fb2ce17edef11ccdf272a61a7f5e408821ef1cf26ab8556f8bfd0722c76a136",
    "precache": true
  },
  {
    "path": "./src/worldgen45/research-algorithm-pack.js",
    "sha256": "841dbfef901bacb99a244c188fb11a3b97fce1239447faa61dd605559e3d0626",
    "precache": true
  },
  {
    "path": "./src/worldgen45/research-lab-browser.js",
    "sha256": "53a2dad6f8cae282d88a4dae809c8cf843a582a4e773952c63f06dd5c80371a7",
    "precache": true
  },
  {
    "path": "./src/worldgen45/research-lab-ui.js",
    "sha256": "6c6d9804493e10e31d3163c04756bfb2e17e600eba5ec3b296874a403c380a84",
    "precache": true
  },
  {
    "path": "./src/worldgen45/research-lab.js",
    "sha256": "ecdf903123241e045fbd678bfe5630a4e7286c3eb96cb569f9888cddf230f741",
    "precache": true
  },
  {
    "path": "./src/worldgen45/search-evolution-algorithms.js",
    "sha256": "d814df0ef7cf7fb14edc6fdafcb4f202b91a3801e3e72d230ea4ef9a1ee45fbb",
    "precache": true
  },
  {
    "path": "./src/worldgen45/settlement-intent.js",
    "sha256": "1913359ad332935903221d78ff0dd02efcd93775c73298506ef5a7e75c1ea039",
    "precache": true
  },
  {
    "path": "./src/worldgen45/types.js",
    "sha256": "618a47486fe28eecf9e9f04c4c433a993a60bd4ecb3b04528d8a8a37b5d54cac",
    "precache": true
  },
  {
    "path": "./src/worldgen45/wfc-accounting.js",
    "sha256": "1f86a998e274dbd24887bb01c21e3afa348ab12064f16a859949c1799e6be191",
    "precache": true
  },
  {
    "path": "./src/worldgen45/wfc-algorithms.js",
    "sha256": "8ab9f76258e1c4680a9b4245afa8abf6f38a5c704f78e290021031bd4f8790bc",
    "precache": true
  },
  {
    "path": "./src/worldgen45/world-geography-backend.js",
    "sha256": "e2f06884cb9e2f8fa3fcadff8b9bf53a08ded86f52c77814afd31ff52bd8074d",
    "precache": true
  },
  {
    "path": "./src/worldgen45/world-geography-legacy-semantic.generated.js",
    "sha256": "19556304a1ae32c3a9c61fae3c4ee26aaeb9c56131e0c6a17664725b1c0efcc1",
    "precache": true
  },
  {
    "path": "./src/worldgen45/world-geography-plan.js",
    "sha256": "b3e500aea532d2215b29536651d6e22ca0ddc85b282d5881ffd3587ab8ffc833",
    "precache": true
  },
  {
    "path": "./styles.css",
    "sha256": "21d191b65cb2beff6b89dc8c70854d09da8507ee3c08fd87ac42fd209cfc6fa8",
    "precache": true
  },
  {
    "path": "./src/runtime-release.generated.js",
    "sha256": "72f23631ecd92ac49dbc9001f4fa47fa106b3fbb7d030250c2193fd416a48064",
    "precache": true
  }
];
const BUNDLED_PACKAGE_FILES = [
  {
    "path": "./dist/core-visual-showcase/Core-Visual-Showcase-1.0.0.yuactionmod",
    "sha256": "edfbbe799cb8d2e928061dc3f310cf906baf05401baaeff8dc3a149856fceb27"
  },
  {
    "path": "./dist/fantasy-realms/compatibility/fantasy-arcane-1.1.0.yuactionmod",
    "sha256": "7e8b10fcb7d5e2c0fcbfb3e09defb62719c363d191446d321d2d25a738947bbf"
  },
  {
    "path": "./dist/fantasy-realms/compatibility/fantasy-celestial-1.1.0.yuactionmod",
    "sha256": "e309b2aac981230c53d4cb4a2b791f91a11280c3ff8bb102b008b5cb94a81a0e"
  },
  {
    "path": "./dist/fantasy-realms/compatibility/fantasy-crown-1.1.0.yuactionmod",
    "sha256": "08cf4d91e97a1a5c988b5be9e0f3e129a2088bfb003ffba96bac56f3ce269a14"
  },
  {
    "path": "./dist/fantasy-realms/compatibility/fantasy-deepforge-1.1.0.yuactionmod",
    "sha256": "741590214beae338490a38e1fa6d8198e34015d7fd41e2f6071a2d6382cd43d1"
  },
  {
    "path": "./dist/fantasy-realms/compatibility/fantasy-frost-1.1.0.yuactionmod",
    "sha256": "53cd6f375795f00c11eff465631454edb207357537902a9886a424b66739eba3"
  },
  {
    "path": "./dist/fantasy-realms/compatibility/fantasy-infernal-1.1.0.yuactionmod",
    "sha256": "26c62144e09114100aabbfb80dbc355e920882e5e9aa4ef53580284450a6bfe0"
  },
  {
    "path": "./dist/fantasy-realms/compatibility/fantasy-jade-1.1.0.yuactionmod",
    "sha256": "8df3d78da563379393c31f45d89fd21a5b636069389b9f4d6ce48375be640722"
  },
  {
    "path": "./dist/fantasy-realms/compatibility/fantasy-realms-golden-recipes-1.1.0.yuactionmod",
    "sha256": "7c00af1ec389aacca47b09a24ac974bcfeb4915cd6b3ce1e686a8ff6faa8fe8e"
  },
  {
    "path": "./dist/fantasy-realms/compatibility/fantasy-realms-worldgen-compositions-1.0.0.yuactionmod",
    "sha256": "80ab7a7a62932d5df383a7ba725046d4cbff82a419029a74fbf1d94c72c068cb"
  },
  {
    "path": "./dist/fantasy-realms/compatibility/fantasy-ruins-1.1.0.yuactionmod",
    "sha256": "abc7baa3c63b776ab71be79427f16238a85227a85d12ea88fe9817c0cffc236e"
  },
  {
    "path": "./dist/fantasy-realms/compatibility/fantasy-shadow-1.1.0.yuactionmod",
    "sha256": "3f961e0e89fe0c1cab829b99c0f11f64782f5daaa47995d903b5077f6203ea19"
  },
  {
    "path": "./dist/fantasy-realms/compatibility/fantasy-sunlands-1.1.0.yuactionmod",
    "sha256": "7d50ecd60c2d2930ac36eb5e39838a48b092ff8e12167917e3a5cac73c7bd334"
  },
  {
    "path": "./dist/fantasy-realms/compatibility/fantasy-sylvan-1.1.0.yuactionmod",
    "sha256": "2a2869e3bd6774e4403501660b0734cac757d29b01cd0945a966efec493ffc6a"
  },
  {
    "path": "./dist/fantasy-realms/compatibility/fantasy-tidemire-1.1.0.yuactionmod",
    "sha256": "22a33863e6b0cd602da6e759e522e2f6f260792302b8714472d37131ce66c656"
  },
  {
    "path": "./dist/fantasy-realms/fantasy-arcane.yuactionmod",
    "sha256": "f7c0927ea6c532a6d9fe1c6deaa5bad364f126684e35c72c2849cdb059706402"
  },
  {
    "path": "./dist/fantasy-realms/fantasy-celestial.yuactionmod",
    "sha256": "ac9980e9a64597439b4db7f7c77e4a2d2c3fd9a79cc972cd1f9472ba1743a613"
  },
  {
    "path": "./dist/fantasy-realms/fantasy-crown.yuactionmod",
    "sha256": "5d683dfbdec901a8a5c1ec9f5f889b57fc2749577b7803e07696f74c04d505a7"
  },
  {
    "path": "./dist/fantasy-realms/fantasy-deepforge.yuactionmod",
    "sha256": "930e528c16b2f167d942dc8cdbf55585379b4543c3d831aee68e53d471bc53c0"
  },
  {
    "path": "./dist/fantasy-realms/fantasy-frost.yuactionmod",
    "sha256": "b8a42a85afe90b2e0a5c6a2072d2c6b42b02f018952a136fc2538875fb234943"
  },
  {
    "path": "./dist/fantasy-realms/fantasy-infernal.yuactionmod",
    "sha256": "d66d85c2bfabb35a6442ff532ec2488d2889bc8d7a839cb0139ad8bf7be30510"
  },
  {
    "path": "./dist/fantasy-realms/fantasy-jade.yuactionmod",
    "sha256": "5b9a7b3b8989b7fc3e4e2244faaaf251cdaa3ba576880f266484d50c2102e768"
  },
  {
    "path": "./dist/fantasy-realms/fantasy-realms-core.yuactionmod",
    "sha256": "11eeaf89ee80bcd92e62e0899fc0c70300bddb8a9489bd855304a81bb3a706d7"
  },
  {
    "path": "./dist/fantasy-realms/fantasy-realms-golden-recipes.yuactionmod",
    "sha256": "c6b591be6df915d95c2fbb973022b8d33e29923760e58a85d4dbb1e72ddf2892"
  },
  {
    "path": "./dist/fantasy-realms/fantasy-realms-worldgen-compositions.yuactionmod",
    "sha256": "21b1f3b80ecafc9d644ab3145f15b103af09d3bb6693e90731f00653c4fcb067"
  },
  {
    "path": "./dist/fantasy-realms/fantasy-ruins.yuactionmod",
    "sha256": "bfa7d54fb34743ea7a7198e9ae14f7ec9023a83389494b748c43413a6e3a1c65"
  },
  {
    "path": "./dist/fantasy-realms/fantasy-shadow.yuactionmod",
    "sha256": "4e1f559669ea3d6c15ee58ca3b450504b2a4e9b3e8f7984a4dd50322fe6ab2bd"
  },
  {
    "path": "./dist/fantasy-realms/fantasy-sunlands.yuactionmod",
    "sha256": "7a59e7401065e33bc4442f699fcd671f330e4992e18d57353a39aa0179cc93a1"
  },
  {
    "path": "./dist/fantasy-realms/fantasy-sylvan.yuactionmod",
    "sha256": "c84445f81804ef64f4e78ba9cd752d081f8cfe13bc43b363f35cc07ef7d5c1ff"
  },
  {
    "path": "./dist/fantasy-realms/fantasy-tidemire.yuactionmod",
    "sha256": "c9da3e8fbeae9c0097d9d56058be4f0a3cbfe6165a6b4e4048c2afc8d38411a6"
  },
  {
    "path": "./dist/fixed-map-200/Fixed-Map-200-FM10-1.0.0.yuactionmod",
    "sha256": "256487747b3403b212e32f6052d218c8019427ecb046ef4b626a38844cfa7b84"
  },
  {
    "path": "./dist/fixed-map-200/Fixed-Map-200-FM11-1.0.0.yuactionmod",
    "sha256": "e99aa386bd452bfc763e0607d37f9df3ef85c1657be4333df8e7fdc57d50fbb2"
  },
  {
    "path": "./dist/fixed-map-200/Fixed-Map-200-FM12-1.0.0.yuactionmod",
    "sha256": "439a5cef93fd599ea3a2b4236381414d4a8468cf971d9777d29956d6a11c8bad"
  },
  {
    "path": "./dist/fixed-map-200/Fixed-Map-200-FM13-1.0.0.yuactionmod",
    "sha256": "8575e0ed1f7c9915162a0fc8ce76625a80e6ced432d3eabcf552d624b967b889"
  },
  {
    "path": "./dist/fixed-map-200/Fixed-Map-200-FM14-1.0.0.yuactionmod",
    "sha256": "04134afb6e530773deed3cde915e0c39d8fba0e33b41b91d181200913534798d"
  },
  {
    "path": "./dist/fixed-map-200/Fixed-Map-200-FM15-1.0.0.yuactionmod",
    "sha256": "26af19c0e7d05c46e3f751215c274c2df8103425edc59c15b8e5e3bb22544a7f"
  },
  {
    "path": "./dist/fixed-map-200/Fixed-Map-200-FM16-1.0.0.yuactionmod",
    "sha256": "f8399aaa3a0655b15293db32e758eec167c0ce2f00ba7e6364f37191d06a5cf9"
  },
  {
    "path": "./dist/fixed-map-200/Fixed-Map-200-FM17-1.0.0.yuactionmod",
    "sha256": "f5f61025e230c150b5c8840a70205c924ee2f91515ce3ab1299e98047838c318"
  },
  {
    "path": "./dist/fixed-map-200/Fixed-Map-200-FM18-0.1.0.yuactionmod",
    "sha256": "77ad780e1fee553c5748e3eae0e7942fe74c945a917bddbbff7f8cd891c5b305"
  },
  {
    "path": "./dist/fixed-map-200/Fixed-Map-200-FM19-0.1.0.yuactionmod",
    "sha256": "6c056b5d5da117840ef891ce361f1314710950dfcc38312b1d2d2199598d2570"
  },
  {
    "path": "./dist/fixed-map-200/Fixed-Map-200-FM20-0.1.0.yuactionmod",
    "sha256": "5aa2bef0c70185518dc927e3fff602305b5e8c6da945d8f51e5b9ad1558fc8c3"
  },
  {
    "path": "./dist/fixed-map-200/Fixed-Map-200-FM21-1.0.0.yuactionmod",
    "sha256": "0169cfd8426d8dbe43ca31472ea5a1ea182548b98181457dd62e9e2cc5a8d7e9"
  },
  {
    "path": "./dist/fixed-map-200/Fixed-Map-200-FM22-1.0.0.yuactionmod",
    "sha256": "0d6b071b1601ded6065ae6d5dd722e34b48742238d0ffff3cda4a91156f05388"
  },
  {
    "path": "./dist/fixed-map-200/Fixed-Map-200-FM23-1.0.0.yuactionmod",
    "sha256": "5cd03c0ef960713c64eeeb68f7b0593b1ee176d7d21f256fd4758eb18c64e9c9"
  },
  {
    "path": "./dist/fixed-map-200/Fixed-Map-200-FM24-0.9.0.yuactionmod",
    "sha256": "9ecae0c08367770bf59c62b3e101270acbe362c41f51cc8625e575554c619841"
  },
  {
    "path": "./dist/fixed-map-200/Fixed-Map-200-FM25-1.0.0.yuactionmod",
    "sha256": "95971826bba30a4121abb52ed6bff30739dc4fad9c245cb70648a541e37ffe11"
  },
  {
    "path": "./dist/fixed-map-200/Fixed-Map-200-FM26-1.0.0.yuactionmod",
    "sha256": "956d34356677f810791a5f1ba53760889d71acefa786bca8b4bb459f79f2e435"
  },
  {
    "path": "./dist/fixed-map-200/Fixed-Map-200-FM27-1.0.0.yuactionmod",
    "sha256": "25a5054ac7804b1d4d38f78d1026346cf6f76acf5ee1ef1b3f659581efe50eed"
  },
  {
    "path": "./dist/fixed-map-200/Fixed-Map-200-FM28-1.0.0.yuactionmod",
    "sha256": "0e236b66ab9bf75033127b479070102025cbe5ddc73ca52e459e66a0d6045835"
  },
  {
    "path": "./dist/fixed-map-200/Fixed-Map-200-FM29-1.0.0.yuactionmod",
    "sha256": "7e550348991752388d6ae5541334b4a994bc771b5490dc31427c824505495986"
  },
  {
    "path": "./dist/mega-mega-expansion/G14B-W06-Coast-1.0.0.yuactionmod",
    "sha256": "fe3942ce7d741f05d9aa5a232a0773a124b3af8cf87454b1917c7ccd32962183"
  },
  {
    "path": "./dist/mega-mega-expansion/G20B-W04-Raw-PL13-1.0.0.yuactionmod",
    "sha256": "e994dd509b869976e500877d72ec5a486ab6f3d652b10ca6e3afc366dd185c75"
  },
  {
    "path": "./dist/mega-mega-expansion/G20B-W06-G10-Geography-1.1.0.yuactionmod",
    "sha256": "3d0f9421448249ac906b95915307cb2d7e3a4f1524c78648de02a7378124c14b"
  },
  {
    "path": "./dist/mega-mega-expansion/Mega-Mega-Expansion-Core-1.210.0.yuactionmod",
    "sha256": "101b0570392b04a47910305d08d18bb70be59012bbbd7be81f30355867a14b13"
  },
  {
    "path": "./dist/mega-mega-expansion/Mega-Mega-Expansion-T01-11.14.1.yuactionmod",
    "sha256": "6b562c34cf31bdd3eaf0c93f2e8dbaf110871837d7736f9f929e8567884f5e50"
  },
  {
    "path": "./dist/mega-mega-expansion/Mega-Mega-Expansion-T02-0.1.0.yuactionmod",
    "sha256": "c0272f5986d557a2429f3e7393688ed6074abfc4ebdbe6f76c12b273ed0fe7a1"
  },
  {
    "path": "./dist/mega-mega-expansion/Mega-Mega-Expansion-T03-0.1.0.yuactionmod",
    "sha256": "e43a4905b6f35a378af2ec899738bc4e98e7ebc2eaf6d3fab7517a68cc3d5873"
  },
  {
    "path": "./dist/mega-mega-expansion/Mega-Mega-Expansion-T04-0.4.0.yuactionmod",
    "sha256": "96ab8473f3035cce4b90ca41e5c9059cbde4c5dd85ea30e7a1c240089c531a14"
  },
  {
    "path": "./dist/mega-mega-expansion/Mega-Mega-Expansion-T05-0.3.0.yuactionmod",
    "sha256": "7250c3cced5676aa477663a446066636fecc8fa88f7903d449f0bf6677c974c8"
  },
  {
    "path": "./dist/mega-mega-expansion/Mega-Mega-Expansion-T06-0.16.0.yuactionmod",
    "sha256": "f18a39ba488a5811d5cdb029df12012ce22386cb356cd08fe5c12b3bfabed6c6"
  },
  {
    "path": "./dist/mega-mega-expansion/Mega-Mega-Expansion-T07-0.6.0.yuactionmod",
    "sha256": "e9495fb1bf09cce86b1978acc8903e24e0c72a8ce31fd3c3585ce9c57de12b2d"
  },
  {
    "path": "./dist/mega-mega-expansion/Mega-Mega-Expansion-T08-0.7.0.yuactionmod",
    "sha256": "4281d8ac285cc5404e551332679b28c7031e392eccf4e57eb43502b4d801c16e"
  },
  {
    "path": "./dist/mega-mega-expansion/Mega-Mega-Expansion-T09-0.7.0.yuactionmod",
    "sha256": "7116a124e1cb0cbca7aece343c0a6674e1fc49ea8028c790f7b23d026df0d2f9"
  },
  {
    "path": "./dist/mega-mega-expansion/Mega-Mega-Expansion-T10-0.6.0.yuactionmod",
    "sha256": "18af5dbe76fdc7e1078076bf4d0656df023c30841a14bcfd43f1632010cae6ab"
  },
  {
    "path": "./dist/mega-mega-expansion/Mega-Mega-Expansion-T11-0.1.6.yuactionmod",
    "sha256": "d6df31804e9babcb9eb2f3b531902de9110012d2d6299607a20b72194d586b95"
  },
  {
    "path": "./dist/mega-mega-expansion/Mega-Mega-Expansion-T12-0.2.0.yuactionmod",
    "sha256": "191070871ee5b08f46c42ff2dd78fc1ada584040cdb33cf9b972ef67bca3ed38"
  },
  {
    "path": "./dist/mega-mega-expansion/Mega-Mega-Expansion-T13-0.1.11.yuactionmod",
    "sha256": "8a696bc803126e9b25c961aae54be35125eae128f85904a4d4a490d3e149e4aa"
  },
  {
    "path": "./dist/mega-mega-expansion/Mega-Mega-Expansion-T14-0.6.2.yuactionmod",
    "sha256": "2258e6b32fe3887b3859cdcb98a93853fdfc7ea245dfaa9ea0e64a846fd6a79b"
  },
  {
    "path": "./dist/mega-mega-expansion/Mega-Mega-Expansion-T15-0.2.2.yuactionmod",
    "sha256": "1242586b066202e9e669d0ad106bfb2f6d5511dcb2a6c9ddcc323578b2de3bcb"
  },
  {
    "path": "./dist/mega-mega-expansion/Mega-Mega-Expansion-T16-0.6.2.yuactionmod",
    "sha256": "85ca5ec22cdedd4887d52833e04e119629f5ebb4bc531ef9a5e34fad67105105"
  },
  {
    "path": "./dist/mega-mega-expansion/Mega-Mega-Expansion-T17-0.14.0.yuactionmod",
    "sha256": "e1875e7f79bddb671e7989c30c895ce6096ce93065175463c1d8e345658b9f68"
  },
  {
    "path": "./dist/mega-mega-expansion/Mega-Mega-Expansion-T18-0.6.0.yuactionmod",
    "sha256": "28b1aacbd747bc942478a20070162e86ec0f6b9ac19c3368578d3339e2eeb318"
  },
  {
    "path": "./dist/mega-mega-expansion/Mega-Mega-Expansion-T19-0.6.0.yuactionmod",
    "sha256": "03cae0a0cf9ae726a06cdb3ef7806cf433cf976ba7555a34d09786ea44d300be"
  },
  {
    "path": "./dist/mega-mega-expansion/Mega-Mega-Expansion-T20-0.6.4.yuactionmod",
    "sha256": "6dcbdbfc7acba1b88bd2767f90256e69a056418e675c64c40f5c11768195aa3b"
  },
  {
    "path": "./dist/mega-mega-expansion/Mega-Mega-Expansion-T21-0.6.0.yuactionmod",
    "sha256": "343d4e8bb34f048889c7f09e48c31a7421b3a1b2cd35ba1a5fa4fd4a29619259"
  },
  {
    "path": "./dist/mega-mega-expansion/Mega-Mega-Expansion-T22-0.6.0.yuactionmod",
    "sha256": "b34f42ff146ab57515cc138e6050cd53b1de2e311688b0b9ea5324e2c38e4518"
  },
  {
    "path": "./dist/mega-mega-expansion/Mega-Mega-Expansion-T23-0.7.0.yuactionmod",
    "sha256": "197884e7f545b0b7043c0554e837b446c2894d07be6a0f7880397407590d33ba"
  },
  {
    "path": "./dist/mega-mega-expansion/Mega-Mega-Expansion-T24-0.2.6.yuactionmod",
    "sha256": "c22e9d9940fed9323bc8b25abc47bf2bf9c0cd4822dc25d53a5e6e1e3da186d6"
  },
  {
    "path": "./dist/worldgen-biomes/WorldGen-Biomes-0.3.0.yuactionmod",
    "sha256": "0268d86aa4b30b84e52d9cd13cbee83b9de9fc6be3163a3946403e58d58464d2"
  },
  {
    "path": "./dist/worldgen45-showcase/WorldGen45-Gate-N-Showcase-1.0.0.yuactionmod",
    "sha256": "4992472ad7f167ecfc8b6fdee6324c45d34f989aafc2e0782f9c41e8a6f33152"
  },
  {
    "path": "./dist/worldgen45/worldgen-research-algorithms-1.0.0.yuactionmod",
    "sha256": "078665d6bffa84a35b075a9f809ad55041be79f2d13a07f2f0d15d61176f9855"
  },
  {
    "path": "./dist/yu-standard-tiles/Yu-Standard-Tiles-1.1.0.yuactionmod",
    "sha256": "aa6a5c76c6c639c593db04cbbccdc703feea556390f0f62ad9a709be0e59a899"
  }
];
const RUNTIME_FILE_HASHES = new Map(RUNTIME_FILES.map(file => [normalizeResourcePath(file.path), file.sha256]));
const BUNDLED_PACKAGE_HASHES = new Map(BUNDLED_PACKAGE_FILES.map(file => [normalizeResourcePath(file.path), file.sha256]));
const APP_SHELL = [
  ...RUNTIME_FILES.filter(file => file.precache === true).map(file => file.path),
  "./src/runtime-release.generated.js"
];

function normalizeResourcePath(value) {
  const path = String(value || "").replace(/^\.\//u, "");
  if (!path || path.startsWith("/") || path.includes("\\")
    || path.split("/").some(part => part === "" || part === "." || part === "..")) return null;
  return path;
}

function cacheUrlForPath(path) {
  return new URL(path, self.registration.scope).href;
}

function unavailableResponse() {
  return new Response("Runtime resource is unavailable for this generation.", {
    status: 503,
    headers: { "Cache-Control": "no-store", "Content-Type": "text/plain; charset=utf-8" }
  });
}

async function sha256Bytes(bytes) {
  if (!self.crypto?.subtle) return null;
  const digest = await self.crypto.subtle.digest("SHA-256", bytes);
  return [...new Uint8Array(digest)].map(byte => byte.toString(16).padStart(2, "0")).join("");
}

async function responseSha256(response) {
  return typeof response?.arrayBuffer === "function" ? sha256Bytes(await response.clone().arrayBuffer()) : null;
}

async function fetchRuntimeBuildId() {
  const metadataUrl = new URL("__runtime", self.registration.scope);
  metadataUrl.searchParams.set("_", `${Date.now()}-${Math.random().toString(36).slice(2)}`);
  const response = await fetch(metadataUrl.href, {
    cache: "no-store",
    credentials: "same-origin",
    headers: { Accept: "application/json" }
  });
  if (!response.ok) throw new Error("Runtime generation metadata is unavailable");
  const metadata = await response.json();
  return typeof metadata?.buildId === "string" ? metadata.buildId : null;
}

async function fetchVerifiedResource(url, expectedHash, cache) {
  if (!/^[a-f0-9]{64}$/u.test(expectedHash || "")) return unavailableResponse();
  try {
    // The metadata request detects an already-switched deployment. The digest
    // check below also closes the race where the deployment changes after
    // this request but before the resource response arrives.
    if (await fetchRuntimeBuildId() !== RUNTIME_BUILD_ID) return unavailableResponse();
    const response = await fetch(url, { cache: "no-store", credentials: "same-origin" });
    if (!response.ok) return response;
    if (await responseSha256(response) !== expectedHash) return unavailableResponse();
    await cache.put(url, response.clone());
    return response;
  } catch {
    return unavailableResponse();
  }
}

self.addEventListener("install", event => {
  event.waitUntil((async () => {
    const cache = await caches.open(CACHE_VERSION);
    try {
      const pending = [...new Set(APP_SHELL)];
      let next = 0;
      async function precache() {
        while (next < pending.length) {
          const path = pending[next++];
          const relativePath = normalizeResourcePath(path);
          const expectedHash = relativePath ? RUNTIME_FILE_HASHES.get(relativePath) : null;
          if (!expectedHash) throw new Error(`App shell resource has no generation hash: ${path}`);
          const url = cacheUrlForPath(relativePath);
          const response = await fetch(url, { cache: "no-store", credentials: "same-origin" });
          const bytes = response.ok ? await response.arrayBuffer() : null;
          if (!bytes || await sha256Bytes(bytes) !== expectedHash) {
            throw new Error(`App shell resource does not match runtime generation: ${path}`);
          }
          // Cache the authenticated bytes. A large fetch stream split for hashing
          // can fail during Cache.put even after its other branch has finished.
          const headers = new Headers(response.headers);
          headers.delete("Content-Encoding");
          headers.delete("Content-Length");
          const verified = new Response(new Blob([bytes]), { status: response.status, statusText: response.statusText, headers });
          await cache.put(url, verified);
        }
      }
      const results = await Promise.allSettled(Array.from({ length: 6 }, precache));
      const failed = results.find(result => result.status === "rejected");
      if (failed) throw failed.reason;
    } catch (error) {
      // A failed install may discard only its own partial cache. The active
      // worker and all caches it owns remain untouched.
      await caches.delete(CACHE_VERSION);
      throw error;
    }
  })());
});

self.addEventListener("activate", event => {
  event.waitUntil(caches.keys().then(keys => Promise.all(keys
    .filter(key => key !== CACHE_VERSION
      && (key.startsWith("yu-sokai-action-runtime-") || /^yu-sokai-action-v\d+-/.test(key)))
    .map(key => caches.delete(key)))));
});

async function navigationForThisGeneration() {
  const cache = await caches.open(CACHE_VERSION);
  return (await cache.match(cacheUrlForPath("index.html"))) || unavailableResponse();
}

function pathForRequest(url) {
  const scope = new URL(self.registration.scope);
  if (url.origin !== scope.origin || !url.pathname.startsWith(scope.pathname)) return null;
  let decoded;
  try {
    decoded = decodeURIComponent(url.pathname.slice(scope.pathname.length));
  } catch {
    return null;
  }
  return normalizeResourcePath(decoded);
}

const BUNDLED_BOOTSTRAP = "assets/bundled-mods-index.json";
const BUNDLED_ROOT = "bundled-mods/";
let expandedIndex = null;
const expandedCatalogs = new Map();

async function verifiedJson(path, hash, cache) {
  const url = cacheUrlForPath(path);
  const response = (await cache.match(url)) || await fetchVerifiedResource(url, hash, cache);
  if (!response.ok) throw new Error("Bundled catalog is unavailable");
  return response.json();
}

async function expandedBundleHash(path, cache) {
  if (!path.startsWith(BUNDLED_ROOT)) return null;
  const indexHash = RUNTIME_FILE_HASHES.get(BUNDLED_BOOTSTRAP);
  if (path === BUNDLED_ROOT + "index.json") return indexHash;
  const [, id, version, ...fileParts] = path.split("/");
  if (!fileParts.length) return null;
  const root = BUNDLED_ROOT + id + "/" + version;
  const catalogPath = root + "/mod3-package.json";
  const index = await (expandedIndex ??= verifiedJson(BUNDLED_BOOTSTRAP, indexHash, cache)
    .catch(error => { expandedIndex = null; throw error; }));
  const pack = index.packs.find(entry => entry.resourceRoot === root);
  const expected = pack?.resourceCatalogSha256;
  if (!expected) return null;
  if (path === catalogPath) return expected;
  if (!expandedCatalogs.has(root)) {
    expandedCatalogs.set(root, verifiedJson(catalogPath, expected, cache)
      .then(catalog => new Map(catalog.files.map(file => [file.path, file.sha256])))
      .catch(error => { expandedCatalogs.delete(root); throw error; }));
  }
  return (await expandedCatalogs.get(root)).get(fileParts.join("/"));
}

async function cacheFirstForThisGeneration(request, url) {
  const path = pathForRequest(url);
  if (!path) return unavailableResponse();
  const cache = await caches.open(CACHE_VERSION);
  const cacheUrl = cacheUrlForPath(path);
  const cached = await cache.match(cacheUrl);
  if (cached) return cached;

  // Only files whose expected bytes are part of this generation's manifest or
  // its hashed bundled package catalog may be fetched. Unknown paths fail
  // closed; an online response alone cannot prove generation ownership.
  const expectedHash = RUNTIME_FILE_HASHES.get(path) || BUNDLED_PACKAGE_HASHES.get(path)
    || await expandedBundleHash(path, cache).catch(() => null);
  if (!expectedHash) return unavailableResponse();
  return fetchVerifiedResource(cacheUrl, expectedHash, cache);
}

self.addEventListener("fetch", event => {
  if (event.request.method !== "GET") return;
  const url = new URL(event.request.url);
  if (url.origin !== self.location.origin) return;
  const runtimeMetadataPath = new URL("__runtime", self.registration.scope).pathname;
  if (url.pathname === runtimeMetadataPath) {
    // Runtime provenance must always describe the server that answered this
    // request and must never be retained in a generation cache.
    event.respondWith(fetch(event.request, { cache: "no-store" }));
    return;
  }
  const distributionPath = new URL("__distribution", self.registration.scope).pathname;
  if (url.pathname === distributionPath || url.pathname.startsWith(`${distributionPath}/`)) {
    // Explicit one-time install transport. The server authenticates the pinned
    // archive, and the importer checks the exact runtime/release/catalog/SHA.
    // These endpoints never become unverified runtime cache overlays.
    event.respondWith(fetch(event.request, { cache: "no-store" }));
    return;
  }
  const topLevelNavigation = event.request.mode === "navigate"
    && event.request.destination === "document";
  event.respondWith(topLevelNavigation
    ? navigationForThisGeneration()
    : cacheFirstForThisGeneration(event.request, url));
});

self.addEventListener("message", event => {
  if (event.data?.type === "GET_RUNTIME_BUILD_ID") {
    event.ports?.[0]?.postMessage({ type: "RUNTIME_BUILD_ID", buildId: RUNTIME_BUILD_ID });
  }
});

// An explicit launcher navigation is forwarded by older workers at /__runtime.
// Only replace the active worker when other game tabs have been closed.
self.addEventListener("message", event => {
  if (event.data?.type !== "ACTIVATE_LOCAL_CANDIDATE" || !event.source?.url) return;
  event.waitUntil((async () => {
    const launch = new URL("__runtime", self.registration.scope);
    launch.searchParams.set("launch", RUNTIME_BUILD_ID);
    if (event.source.url !== launch.href) return;
    const response = await fetch(launch.href, { cache: "no-store", headers: { Accept: "application/json" } });
    if (!response.ok || (await response.json()).buildId !== RUNTIME_BUILD_ID) return;
    const windows = await self.clients.matchAll({ type: "window", includeUncontrolled: true });
    if (windows.some(client => client.id !== event.source.id && client.url.startsWith(self.registration.scope))) return;
    await self.skipWaiting();
  })().catch(() => {}));
});
