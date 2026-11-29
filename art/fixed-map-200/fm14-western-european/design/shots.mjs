// FM-14 evidence camera frames: the player stands where the camera should be.
// Each map lists a `representative` shot (Primary Landmark, scale, route, theme)
// and an `overview` shot; further shots show the other places of the map.
export const SHOTS = {
  "fm14-01": [
    { name: "representative", x: 28.5, y: 13.5, zoom: 1, note: "Three-Lane Square: the fountain pool ringed by benches, lamps and autumn trees." },
    { name: "arrival", x: 24, y: 38, zoom: 1.2, note: "Entry: the old gate arch and the first narrow stretch of the S-shaped lane." },
    { name: "lane", x: 22.5, y: 31.5, zoom: 1.4, note: "Cooper's corner where the lane swells." },
    { name: "courtyard", x: 8, y: 17, zoom: 1.2, note: "The hidden courtyard garden at the end of the west lane." },
    { name: "overview", x: 26, y: 22, zoom: 0.5, note: "Zoomed-out gameplay overview." }
  ],
  "fm14-02": [
    { name: "representative", x: 30, y: 27, zoom: 0.85, note: "The Market Cross on its stepped platform inside the ring of stalls." },
    { name: "market-street", x: 30, y: 38, zoom: 1, note: "The south spoke lined with stalls." },
    { name: "hall", x: 30, y: 12, zoom: 1, note: "Town Hall steps and arcade." },
    { name: "court", x: 52, y: 37, zoom: 1.2, note: "The quiet south-east court." },
    { name: "overview", x: 30, y: 24, zoom: 0.45, note: "Zoomed-out gameplay overview." }
  ],
  "fm14-03": [
    { name: "representative", x: 34, y: 17, zoom: 0.9, note: "The Great Stone Bridge with its parapets, lamps, columns and bronze monument, the canal and gabled houses on both banks." },
    { name: "cafe", x: 41, y: 30, zoom: 1.1, note: "The café plaza on the south bank." },
    { name: "berths", x: 49, y: 26, zoom: 1.1, note: "Boats in the shallow berths." },
    { name: "park", x: 52, y: 12, zoom: 1.1, note: "The willow park on the north bank." },
    { name: "overview", x: 36, y: 21, zoom: 0.46, note: "Zoomed-out gameplay overview." }
  ],
  "fm14-04": [
    { name: "representative", x: 22.5, y: 13, zoom: 0.62, note: "The Gothic façade: twin towers, stained-glass rose window and triple portal above the steps and the axis." },
    { name: "medallion", x: 22.5, y: 31, zoom: 0.85, note: "The labyrinth medallion in the pavement and the linden avenue." },
    { name: "graveyard", x: 38, y: 32, zoom: 1, note: "The graveyard behind its hedge." },
    { name: "cloister", x: 8, y: 31, zoom: 1, note: "The herb cloister." },
    { name: "overview", x: 22.5, y: 30, zoom: 0.46, note: "Zoomed-out gameplay overview." }
  ],
  "fm14-05": [
    { name: "representative", x: 30.5, y: 24, zoom: 0.62, note: "The portico and double stair at the end of the axis, the double fountain and the box-hedged parterres in front." },
    { name: "hall", x: 30.5, y: 10, zoom: 0.8, note: "The great hall: red carpet, banquet tables, hearths and knights." },
    { name: "maze", x: 8, y: 46, zoom: 1.2, note: "The south-west hedge maze." },
    { name: "overview", x: 30.5, y: 26, zoom: 0.42, note: "Zoomed-out gameplay overview." }
  ],
  "fm14-06": [
    { name: "representative", x: 16.5, y: 12, zoom: 1, note: "The great hearth, the red carpet runner, the settles and the long tables of the taproom." },
    { name: "bar", x: 21, y: 16, zoom: 1.1, note: "The bar with the wall of casks, and the booths behind." },
    { name: "kitchen", x: 31, y: 8, zoom: 1.1, note: "The kitchen annex." },
    { name: "cellar", x: 7, y: 25, zoom: 1.1, note: "The barrel cellar." },
    { name: "overview", x: 19, y: 15, zoom: 0.62, note: "Zoomed-out gameplay overview." }
  ],
  "fm14-07": [
    { name: "representative", x: 24.5, y: 31, zoom: 0.8, note: "The clock tower's glowing dial and door, the dial-shaped paving rings and the hour lamps." },
    { name: "bandstand", x: 34, y: 21, zoom: 1, note: "The bandstand on the north-east ring." },
    { name: "kiosk", x: 12, y: 38, zoom: 1, note: "The newspaper kiosk." },
    { name: "overview", x: 24.5, y: 27, zoom: 0.46, note: "Zoomed-out gameplay overview." }
  ],
  "fm14-08": [
    { name: "representative", x: 23.5, y: 30, zoom: 0.72, note: "The gatehouse: twin drum towers, the portcullised passage, braziers and the royal paving of the ward." },
    { name: "drawbridge", x: 23.5, y: 49, zoom: 0.8, note: "The moat, the drawbridge and the barbican beyond." },
    { name: "road", x: 23.5, y: 58, zoom: 0.9, note: "The king's road with the milestone and the wayside shrine." },
    { name: "inner-street", x: 23.5, y: 11, zoom: 0.9, note: "The inner street and its fountain square." },
    { name: "overview", x: 23.5, y: 33, zoom: 0.36, note: "Zoomed-out gameplay overview." }
  ],
  "fm14-09": [
    { name: "representative", x: 68, y: 35, zoom: 0.55, note: "The dock crane on the east pier, the moored ship with its gangplank, the quay and the warehouses behind." },
    { name: "alleys", x: 30, y: 15, zoom: 0.8, note: "Corridor of warehouse alleys." },
    { name: "market", x: 9, y: 27, zoom: 1, note: "The fish market on the west quay." },
    { name: "lighthouse", x: 76, y: 31, zoom: 0.9, note: "The breakwater and the lighthouse." },
    { name: "overview", x: 42, y: 27, zoom: 0.34, note: "Zoomed-out gameplay overview." }
  ],
  "fm14-10": [
    { name: "representative", x: 31.5, y: 38, zoom: 0.62, note: "The frozen cascade through the terraces, crossed by a timber bridge, snow-roofed houses on both sides." },
    { name: "market", x: 14, y: 49, zoom: 1, note: "The market terrace." },
    { name: "lodge", x: 31.5, y: 11, zoom: 0.8, note: "The summit hospice with its hearths." },
    { name: "pond", x: 31.5, y: 66, zoom: 0.9, note: "The frozen pond at the foot of the cascade." },
    { name: "overview", x: 31.5, y: 37, zoom: 0.3, note: "Zoomed-out gameplay overview." }
  ]
};
