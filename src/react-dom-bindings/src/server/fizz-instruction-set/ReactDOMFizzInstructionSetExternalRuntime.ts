import { enableSuspenseThrottleConfig } from 'shared/ReactFeatureFlags';
import { clientRenderBoundary, completeBoundary, createThrottledBoundaryWithStyles, revealCompletedBoundaries, createThrottledCompleteBoundary, completeBoundaryWithStyles, completeSegment, listenToFormSubmissionsForReplaying, revealThrottledBoundaries, revealCompletedBoundariesWithViewTransitions } from './ReactDOMFizzInstructionSetShared';
window['$RM'] = new Map();
window['$RB'] = [];
window['$RX'] = clientRenderBoundary;
window['$RV'] = revealCompletedBoundariesWithViewTransitions.bind(null, enableSuspenseThrottleConfig ? revealThrottledBoundaries : revealCompletedBoundaries);
window['$RC'] = enableSuspenseThrottleConfig ? createThrottledCompleteBoundary() : completeBoundary;
window['$RR'] = enableSuspenseThrottleConfig ? createThrottledBoundaryWithStyles(completeBoundaryWithStyles) : completeBoundaryWithStyles;
window['$RS'] = completeSegment;
listenToFormSubmissionsForReplaying();
const entries = performance.getEntriesByType ? performance.getEntriesByType('paint') : [];
if (entries.length > 0) {
  window['$RT'] = entries[0].startTime;
} else {
  requestAnimationFrame(() => {
    window['$RT'] = performance.now();
  });
}