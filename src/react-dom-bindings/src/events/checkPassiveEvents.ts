import { canUseDOM } from 'shared/ExecutionEnvironment';
export let passiveBrowserEventsSupported: boolean = false;
if (canUseDOM) {
  try {
    const options: {
      passive?: void;
    } = {};
    Object.defineProperty(options, 'passive', {
      get: function () {
        passiveBrowserEventsSupported = true;
      }
    });
    window.addEventListener('test', options, options);
    window.removeEventListener('test', options, options);
  } catch (e) {
    passiveBrowserEventsSupported = false;
  }
}