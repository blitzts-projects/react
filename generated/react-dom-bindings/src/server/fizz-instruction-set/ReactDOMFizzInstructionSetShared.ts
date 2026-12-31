const ELEMENT_NODE = 1;
const COMMENT_NODE = 8;
const ACTIVITY_START_DATA = '&';
const ACTIVITY_END_DATA = '/&';
const SUSPENSE_START_DATA = '$';
const SUSPENSE_END_DATA = '/$';
const SUSPENSE_PENDING_START_DATA = '$?';
const SUSPENSE_QUEUED_START_DATA = '$~';
const SUSPENSE_FALLBACK_START_DATA = '$!';
const FALLBACK_THROTTLE_MS = 300;
const SUSPENSEY_FONT_AND_IMAGE_TIMEOUT = 500;
const TARGET_VANITY_METRIC = 2300;
export function revealCompletedBoundaries(batch) {
  window['$RT'] = performance.now();
  revealBatch(batch);
}
export function revealThrottledBoundaries(batch) {
  const time = performance.now();
  for (let i = 1; i < batch.length; i += 2) {
    const nested = batch[i].querySelectorAll('template[id]');
    for (let j = 0; j < nested.length; j++) {
      nested[j]['_reactFallbackTime'] = time;
    }
  }
  revealBatch(batch);
}
function revealBatch(batch) {
  for (let i = 0; i < batch.length; i += 2) {
    const suspenseIdNode = batch[i];
    const contentNode = batch[i + 1];
    if (contentNode.parentNode === null) {} else {
      contentNode.parentNode.removeChild(contentNode);
    }
    const parentInstance = suspenseIdNode.parentNode;
    if (!parentInstance) {
      continue;
    }
    const suspenseNode = suspenseIdNode.previousSibling;
    let node = suspenseIdNode;
    let depth = 0;
    do {
      if (node && node.nodeType === COMMENT_NODE) {
        const data = node.data;
        if (data === SUSPENSE_END_DATA || data === ACTIVITY_END_DATA) {
          if (depth === 0) {
            break;
          } else {
            depth--;
          }
        } else if (data === SUSPENSE_START_DATA || data === SUSPENSE_PENDING_START_DATA || data === SUSPENSE_QUEUED_START_DATA || data === SUSPENSE_FALLBACK_START_DATA || data === ACTIVITY_START_DATA) {
          depth++;
        }
      }
      const nextNode = node.nextSibling;
      parentInstance.removeChild(node);
      node = nextNode;
    } while (node);
    const endOfBoundary = node;
    while (contentNode.firstChild) {
      parentInstance.insertBefore(contentNode.firstChild, endOfBoundary);
    }
    suspenseNode.data = SUSPENSE_START_DATA;
    if (suspenseNode['_reactRetry']) {
      requestAnimationFrame(suspenseNode['_reactRetry']);
    }
  }
  batch.length = 0;
}
export function revealCompletedBoundariesWithViewTransitions(revealBoundaries, batch) {
  let shouldStartViewTransition = false;
  let autoNameIdx = 0;
  const restoreQueue = [];
  function applyViewTransitionName(element, classAttributeName) {
    const className = element.getAttribute(classAttributeName);
    if (!className) {
      return;
    }
    const elementStyle = element.style;
    restoreQueue.push(element, elementStyle['viewTransitionName'], elementStyle['viewTransitionClass']);
    if (className !== 'auto') {
      elementStyle['viewTransitionClass'] = className;
    }
    let name = element.getAttribute('vt-name');
    if (!name) {
      const idPrefix = '';
      name = '_' + idPrefix + 'T_' + autoNameIdx++ + '_';
    }
    const escapedName = CSS.escape(name) !== name ? 'r-' + btoa(name).replace(/=/g, '') : name;
    elementStyle['viewTransitionName'] = escapedName;
    shouldStartViewTransition = true;
  }
  try {
    const existingTransition = document['__reactViewTransition'];
    if (existingTransition) {
      existingTransition.finished.finally(window['$RV'].bind(null, batch));
      return;
    }
    const appearingViewTransitions = new Map();
    for (let i = 1; i < batch.length; i += 2) {
      const contentNode = batch[i];
      const appearingElements = contentNode.querySelectorAll('[vt-share]');
      for (let j = 0; j < appearingElements.length; j++) {
        const appearingElement = appearingElements[j];
        appearingViewTransitions.set(appearingElement.getAttribute('vt-name'), appearingElement);
      }
    }
    const suspenseyImages = [];
    for (let i = 0; i < batch.length; i += 2) {
      const suspenseIdNode = batch[i];
      const parentInstance = suspenseIdNode.parentNode;
      if (!parentInstance) {
        continue;
      }
      const parentRect = parentInstance.getBoundingClientRect();
      if (!parentRect.left && !parentRect.top && !parentRect.width && !parentRect.height) {
        continue;
      }
      let node = suspenseIdNode;
      let depth = 0;
      while (node) {
        if (node.nodeType === COMMENT_NODE) {
          const data = node.data;
          if (data === SUSPENSE_END_DATA) {
            if (depth === 0) {
              break;
            } else {
              depth--;
            }
          } else if (data === SUSPENSE_START_DATA || data === SUSPENSE_PENDING_START_DATA || data === SUSPENSE_QUEUED_START_DATA || data === SUSPENSE_FALLBACK_START_DATA) {
            depth++;
          }
        } else if (node.nodeType === ELEMENT_NODE) {
          const exitElement = node;
          const exitName = exitElement.getAttribute('vt-name');
          const pairedElement = appearingViewTransitions.get(exitName);
          applyViewTransitionName(exitElement, pairedElement ? 'vt-share' : 'vt-exit');
          if (pairedElement) {
            applyViewTransitionName(pairedElement, 'vt-share');
            appearingViewTransitions.set(exitName, null);
          }
          const disappearingElements = exitElement.querySelectorAll('[vt-share]');
          for (let j = 0; j < disappearingElements.length; j++) {
            const disappearingElement = disappearingElements[j];
            const name = disappearingElement.getAttribute('vt-name');
            const appearingElement = appearingViewTransitions.get(name);
            if (appearingElement) {
              applyViewTransitionName(disappearingElement, 'vt-share');
              applyViewTransitionName(appearingElement, 'vt-share');
              appearingViewTransitions.set(name, null);
            }
          }
          const relayExitElements = exitElement.querySelectorAll('[vt-parent-exit]');
          for (let j = 0; j < relayExitElements.length; j++) {
            applyViewTransitionName(relayExitElements[j], 'vt-parent-exit');
          }
        }
        node = node.nextSibling;
      }
      const contentNode = batch[i + 1];
      let enterElement = contentNode.firstElementChild;
      while (enterElement) {
        const paired = appearingViewTransitions.get(enterElement.getAttribute('vt-name')) === null;
        if (!paired) {
          applyViewTransitionName(enterElement, 'vt-enter');
        }
        const relayEnterElements = enterElement.querySelectorAll('[vt-parent-enter]');
        for (let j = 0; j < relayEnterElements.length; j++) {
          applyViewTransitionName(relayEnterElements[j], 'vt-parent-enter');
        }
        enterElement = enterElement.nextElementSibling;
      }
      let ancestorElement = parentInstance;
      do {
        let childElement = ancestorElement.firstElementChild;
        while (childElement) {
          const updateClassName = childElement.getAttribute('vt-update');
          if (updateClassName && updateClassName !== 'none' && !restoreQueue.includes(childElement)) {
            applyViewTransitionName(childElement, 'vt-update');
          }
          childElement = childElement.nextElementSibling;
        }
      } while ((ancestorElement = ancestorElement.parentNode) && ancestorElement.nodeType === ELEMENT_NODE && ancestorElement.getAttribute('vt-update') !== 'none');
      const appearingImages = contentNode.querySelectorAll('img[src]:not([loading="lazy"])');
      suspenseyImages.push.apply(suspenseyImages, appearingImages);
    }
    if (shouldStartViewTransition) {
      const transition = document['__reactViewTransition'] = document['startViewTransition']({
        update: () => {
          revealBoundaries(batch);
          const blockingPromises = [document.documentElement.clientHeight, document.fonts.ready];
          for (let i = 0; i < suspenseyImages.length; i++) {
            const suspenseyImage = suspenseyImages[i];
            if (!suspenseyImage.complete) {
              const rect = suspenseyImage.getBoundingClientRect();
              const inViewport = rect.bottom > 0 && rect.right > 0 && rect.top < window.innerHeight && rect.left < window.innerWidth;
              if (inViewport) {
                const loadingImage = new Promise(resolve => {
                  suspenseyImage.addEventListener('load', resolve);
                  suspenseyImage.addEventListener('error', resolve);
                });
                blockingPromises.push(loadingImage);
              }
            }
          }
          return Promise.race([Promise.all(blockingPromises), new Promise(resolve => {
            const currentTime = performance.now();
            const msUntilTimeout = currentTime < TARGET_VANITY_METRIC && currentTime > TARGET_VANITY_METRIC - FALLBACK_THROTTLE_MS ? TARGET_VANITY_METRIC - currentTime : SUSPENSEY_FONT_AND_IMAGE_TIMEOUT;
            setTimeout(resolve, msUntilTimeout);
          })]);
        },
        types: []
      });
      transition.ready.finally(() => {
        for (let i = restoreQueue.length - 3; i >= 0; i -= 3) {
          const element = restoreQueue[i];
          const elementStyle = element.style;
          const previousName = restoreQueue[i + 1];
          elementStyle['viewTransitionName'] = previousName;
          const previousClassName = restoreQueue[i + 1];
          elementStyle['viewTransitionClass'] = previousClassName;
          if (element.getAttribute('style') === '') {
            element.removeAttribute('style');
          }
        }
      });
      transition.finished.finally(() => {
        if (document['__reactViewTransition'] === transition) {
          document['__reactViewTransition'] = null;
        }
      });
      window['$RB'] = [];
      return;
    }
  } catch (x) {}
  revealBoundaries(batch);
}
export function clientRenderBoundary(suspenseBoundaryID, errorDigest, errorMsg, errorStack, errorComponentStack) {
  const suspenseIdNode = document.getElementById(suspenseBoundaryID);
  if (!suspenseIdNode) {
    return;
  }
  const suspenseNode = suspenseIdNode.previousSibling;
  suspenseNode.data = SUSPENSE_FALLBACK_START_DATA;
  const dataset = suspenseIdNode.dataset;
  if (errorDigest != null) dataset['dgst'] = errorDigest;
  if (errorMsg) dataset['msg'] = errorMsg;
  if (errorStack) dataset['stck'] = errorStack;
  if (errorComponentStack) dataset['cstck'] = errorComponentStack;
  if (suspenseNode['_reactRetry']) {
    suspenseNode['_reactRetry']();
  }
}
export function completeBoundary(suspenseBoundaryID, contentID) {
  const contentNodeOuter = document.getElementById(contentID);
  if (!contentNodeOuter) {
    return;
  }
  const suspenseIdNodeOuter = document.getElementById(suspenseBoundaryID);
  if (!suspenseIdNodeOuter) {
    contentNodeOuter.parentNode.removeChild(contentNodeOuter);
    return;
  }
  const suspenseNodeOuter = suspenseIdNodeOuter.previousSibling;
  suspenseNodeOuter.data = SUSPENSE_QUEUED_START_DATA;
  window['$RB'].push(suspenseIdNodeOuter, contentNodeOuter);
  if (window['$RB'].length === 2) {
    if (typeof window['$RT'] !== 'number') {
      requestAnimationFrame(window['$RV'].bind(null, window['$RB']));
    } else {
      const currentTime = performance.now();
      const msUntilTimeout = currentTime < TARGET_VANITY_METRIC && currentTime > TARGET_VANITY_METRIC - FALLBACK_THROTTLE_MS ? TARGET_VANITY_METRIC - currentTime : window['$RT'] + FALLBACK_THROTTLE_MS - currentTime;
      setTimeout(window['$RV'].bind(null, window['$RB']), msUntilTimeout);
    }
  }
}
export function createThrottledCompleteBoundary() {
  let pending = [];
  let timer;
  let scheduled = Infinity;
  function deadline(entry) {
    const start = entry[0]['_reactFallbackTime'] ?? window['$RT'];
    return Math.min(start + entry[2], entry[3]);
  }
  function schedule(time) {
    if (time < scheduled) {
      clearTimeout(timer);
      scheduled = time;
      timer = setTimeout(flush, time - performance.now());
    }
  }
  function flush() {
    const ready = [];
    const waiting = [];
    const cutoff = Math.max(scheduled, performance.now()) + 10;
    for (let i = 0; i < pending.length; i++) {
      const entry = pending[i];
      if (scheduled === -1 || deadline(entry) <= cutoff) {
        ready.push(entry[0], entry[1]);
      } else {
        waiting.push(entry);
      }
    }
    pending = waiting;
    scheduled = Infinity;
    if (ready.length) {
      window['$RV'](ready);
    }
    let next = Infinity;
    for (let i = 0; i < waiting.length; i++) {
      next = Math.min(next, deadline(waiting[i]));
    }
    schedule(next);
  }
  return function (id, contentID, throttle) {
    if (typeof contentID !== 'string') {
      throttle = contentID[1];
      contentID = contentID[0];
    }
    const content = document.getElementById(contentID);
    if (!content) {
      return;
    }
    const node = document.getElementById(id);
    if (!node) {
      content.parentNode.removeChild(content);
      return;
    }
    node.previousSibling.data = SUSPENSE_QUEUED_START_DATA;
    if (throttle === undefined) {
      throttle = typeof window['$RG'] === 'number' ? window['$RG'] : FALLBACK_THROTTLE_MS;
    }
    const cap = performance.now() < TARGET_VANITY_METRIC ? TARGET_VANITY_METRIC : Infinity;
    const entry = [node, content, throttle, cap];
    pending.push(entry);
    if (typeof window['$RT'] !== 'number') {
      if (scheduled !== -1) {
        scheduled = -1;
        requestAnimationFrame(flush);
      }
    } else {
      schedule(deadline(entry));
    }
  };
}
export function createThrottledBoundaryWithStyles(completeWithStyles) {
  return function (id, contentID, styles, throttle) {
    completeWithStyles(id, [contentID, throttle], styles);
  };
}
export function completeBoundaryWithStyles(suspenseBoundaryID, contentID, stylesheetDescriptors) {
  const precedences = new Map();
  const thisDocument = document;
  let lastResource, node;
  const nodes = thisDocument.querySelectorAll('link[data-precedence],style[data-precedence]');
  const styleTagsToHoist = [];
  for (let i = 0; node = nodes[i++];) {
    if (node.getAttribute('media') === 'not all') {
      styleTagsToHoist.push(node);
    } else {
      if (node.tagName === 'LINK') {
        window['$RM'].set(node.getAttribute('href'), node);
      }
      precedences.set(node.dataset['precedence'], lastResource = node);
    }
  }
  let i = 0;
  const dependencies = [];
  let href, precedence, attr, loadingState, resourceEl, media;
  function cleanupWith(cb) {
    this['_p'] = null;
    cb();
  }
  let sheetMode = true;
  while (true) {
    if (sheetMode) {
      const stylesheetDescriptor = stylesheetDescriptors[i++];
      if (!stylesheetDescriptor) {
        sheetMode = false;
        i = 0;
        continue;
      }
      let avoidInsert = false;
      let j = 0;
      href = stylesheetDescriptor[j++];
      if (resourceEl = window['$RM'].get(href)) {
        loadingState = resourceEl['_p'];
        avoidInsert = true;
      } else {
        resourceEl = thisDocument.createElement('link');
        resourceEl.href = href;
        resourceEl.rel = 'stylesheet';
        resourceEl.dataset['precedence'] = precedence = stylesheetDescriptor[j++];
        while (attr = stylesheetDescriptor[j++]) {
          resourceEl.setAttribute(attr, stylesheetDescriptor[j++]);
        }
        loadingState = resourceEl['_p'] = new Promise((resolve, reject) => {
          resourceEl.onload = cleanupWith.bind(resourceEl, resolve);
          resourceEl.onerror = cleanupWith.bind(resourceEl, reject);
        });
        window['$RM'].set(href, resourceEl);
      }
      media = resourceEl.getAttribute('media');
      if (loadingState && (!media || window['matchMedia'](media).matches)) {
        dependencies.push(loadingState);
      }
      if (avoidInsert) {
        continue;
      }
    } else {
      resourceEl = styleTagsToHoist[i++];
      if (!resourceEl) {
        break;
      }
      precedence = resourceEl.getAttribute('data-precedence');
      resourceEl.removeAttribute('media');
    }
    const prior = precedences.get(precedence) || lastResource;
    if (prior === lastResource) {
      lastResource = resourceEl;
    }
    precedences.set(precedence, resourceEl);
    if (prior) {
      prior.parentNode.insertBefore(resourceEl, prior.nextSibling);
    } else {
      const head = thisDocument.head;
      head.insertBefore(resourceEl, head.firstChild);
    }
  }
  const suspenseIdNodeOuter = document.getElementById(suspenseBoundaryID);
  if (suspenseIdNodeOuter) {
    const suspenseNodeOuter = suspenseIdNodeOuter.previousSibling;
    suspenseNodeOuter.data = SUSPENSE_QUEUED_START_DATA;
  }
  Promise.all(dependencies).then(window['$RC'].bind(null, suspenseBoundaryID, contentID), window['$RX'].bind(null, suspenseBoundaryID, 'CSS failed to load'));
}
export function completeSegment(containerID, placeholderID) {
  const segmentContainer = document.getElementById(containerID);
  const placeholderNode = document.getElementById(placeholderID);
  segmentContainer.parentNode.removeChild(segmentContainer);
  while (segmentContainer.firstChild) {
    placeholderNode.parentNode.insertBefore(segmentContainer.firstChild, placeholderNode);
  }
  placeholderNode.parentNode.removeChild(placeholderNode);
}
const EXPECTED_FORM_ACTION_URL = "javascript:throw new Error('React form unexpectedly submitted.')";
export function listenToFormSubmissionsForReplaying() {
  addEventListener('submit', event => {
    if (event.defaultPrevented) {
      return;
    }
    const form = event.target;
    const submitter = event['submitter'];
    let action = form.action;
    let formDataSubmitter = submitter;
    if (submitter) {
      const submitterAction = submitter.getAttribute('formAction');
      if (submitterAction != null) {
        action = submitterAction;
        formDataSubmitter = null;
      }
    }
    if (action !== EXPECTED_FORM_ACTION_URL) {
      return;
    }
    event.preventDefault();
    const formData = new FormData(form, formDataSubmitter);
    const root = form.ownerDocument || form;
    (root['$$reactFormReplay'] = root['$$reactFormReplay'] || []).push(form, submitter, formData);
  });
}