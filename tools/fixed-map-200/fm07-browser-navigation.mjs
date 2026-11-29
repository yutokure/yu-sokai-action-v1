// Use the actual result/title transition: returnToTitle() itself ends at result.
export async function leaveMapToTitle(page) {
  return page.evaluate(async () => {
    const debug = window.__yuDebug;
    if (debug.state.screen === "playing" || debug.state.screen === "pause") {
      await debug.finishRun("manual");
    }
    if (debug.state.screen === "result") debug.dismissResult();
    if (debug.state.screen !== "title" || debug.state.map) {
      throw Error(
        `Actual title/map release not reached: ${debug.state.screen}`,
      );
    }
    return {
      screen: debug.state.screen,
      mapReleased: debug.state.map === null,
    };
  });
}
