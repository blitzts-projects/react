import './fizz-instruction-set/ReactDOMFizzInstructionSetExternalRuntime';
import { enableSuspenseThrottleConfig } from 'shared/ReactFeatureFlags';
if (document.body != null) {
  if (document.readyState === 'loading') {
    installFizzInstrObserver(document.body);
  }
  handleExistingNodes(document.body as HTMLElement);
} else {
  const domBodyObserver = new MutationObserver(() => {
    if (document.body != null) {
      if (document.readyState === 'loading') {
        installFizzInstrObserver(document.body);
      }
      handleExistingNodes(document.body as HTMLElement);
      domBodyObserver.disconnect();
    }
  });
  domBodyObserver.observe(document.documentElement, {
    childList: true
  });
}
function handleExistingNodes(target: HTMLElement) {
  const existingNodes = target.querySelectorAll('template');
  for (let i = 0; i < existingNodes.length; i++) {
    handleNode(existingNodes[i]);
  }
}
function installFizzInstrObserver(target: Node) {
  const handleMutations = (mutations: Array<MutationRecord>) => {
    for (let i = 0; i < mutations.length; i++) {
      const addedNodes = mutations[i].addedNodes;
      for (let j = 0; j < addedNodes.length; j++) {
        if (addedNodes[j].parentNode) {
          handleNode(addedNodes[j]);
        }
      }
    }
  };
  const fizzInstrObserver = new MutationObserver(handleMutations);
  fizzInstrObserver.observe(target, {
    childList: true
  });
  window.addEventListener('DOMContentLoaded', () => {
    handleMutations(fizzInstrObserver.takeRecords());
    fizzInstrObserver.disconnect();
  });
}
function handleNode(node_: Node) {
  if (node_.nodeType !== 1 || !(node_ as HTMLElement).dataset) {
    return;
  }
  const node = node_ as HTMLElement;
  const dataset = node.dataset;
  if (dataset['rxi'] != null) {
    window['$RX'](dataset['bid'], dataset['dgst'], dataset['msg'], dataset['stck'], dataset['cstck']);
    node.remove();
  } else if (dataset['rri'] != null) {
    if (enableSuspenseThrottleConfig) {
      window['$RR'](dataset['bid'], dataset['sid'], JSON.parse(dataset['sty']), dataset['thr'] != null ? +dataset['thr'] : undefined);
    } else {
      window['$RR'](dataset['bid'], dataset['sid'], JSON.parse(dataset['sty']));
    }
    node.remove();
  } else if (dataset['rci'] != null) {
    if (enableSuspenseThrottleConfig) {
      window['$RC'](dataset['bid'], dataset['sid'], dataset['thr'] != null ? +dataset['thr'] : undefined);
    } else {
      window['$RC'](dataset['bid'], dataset['sid']);
    }
    node.remove();
  } else if (dataset['rsi'] != null) {
    window['$RS'](dataset['sid'], dataset['pid']);
    node.remove();
  }
}