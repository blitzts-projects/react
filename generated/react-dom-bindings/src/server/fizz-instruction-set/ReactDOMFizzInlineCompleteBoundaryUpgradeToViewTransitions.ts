import { revealCompletedBoundariesWithViewTransitions } from './ReactDOMFizzInstructionSetShared';
window['$RV'] = revealCompletedBoundariesWithViewTransitions.bind(null, window['$RV']);