let hasConfirmedEval = false;
export function checkEvalAvailabilityOnceDev(): void {
  {
    throw new Error('checkEvalAvailabilityOnceDev should never be called in production mode. This is a bug in React.');
  }
}