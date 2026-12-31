function isLikelyStaticResource(initiatorType: string) {
  switch (initiatorType) {
    case 'css':
    case 'script':
    case 'font':
    case 'img':
    case 'image':
    case 'input':
    case 'link':
      return true;
    default:
      return false;
  }
}
export default function estimateBandwidth(): number {
  if (typeof performance.getEntriesByType === 'function') {
    let count = 0;
    let bits = 0;
    const resourceEntries = performance.getEntriesByType('resource');
    for (let i = 0; i < resourceEntries.length; i++) {
      const entry = resourceEntries[i];
      const transferSize: number = entry.transferSize;
      const initiatorType: string = entry.initiatorType;
      const duration = entry.duration;
      if (!transferSize || !duration || !isLikelyStaticResource(initiatorType)) {
        continue;
      }
      let overlappingBytes = 0;
      const parentEndTime: number = entry.responseEnd;
      let j;
      for (j = i + 1; j < resourceEntries.length; j++) {
        const overlapEntry = resourceEntries[j];
        const overlapStartTime = overlapEntry.startTime;
        if (overlapStartTime > parentEndTime) {
          break;
        }
        const overlapTransferSize: number = overlapEntry.transferSize;
        const overlapInitiatorType: string = overlapEntry.initiatorType;
        if (!overlapTransferSize || !isLikelyStaticResource(overlapInitiatorType)) {
          continue;
        }
        const overlapEndTime: number = overlapEntry.responseEnd;
        const overlapFactor = overlapEndTime < parentEndTime ? 1 : (parentEndTime - overlapStartTime) / (overlapEndTime - overlapStartTime);
        overlappingBytes += overlapTransferSize * overlapFactor;
      }
      i = j - 1;
      const bps = (transferSize + overlappingBytes) * 8 / (entry.duration / 1000);
      bits += bps;
      count++;
      if (count > 10) {
        break;
      }
    }
    if (count > 0) {
      return bits / count / 1e6;
    }
  }
  if (navigator.connection) {
    const downlink: number | null | undefined = navigator.connection.downlink;
    if (typeof downlink === 'number') {
      return downlink;
    }
  }
  return 5;
}