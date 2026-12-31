import { REACT_CONSUMER_TYPE, REACT_CONTEXT_TYPE } from 'shared/ReactSymbols';
import { ReactContext } from 'shared/ReactTypes';
export function createContext<T>(defaultValue: T): ReactContext<T> {
  const context: ReactContext<T> = {
    $$typeof: REACT_CONTEXT_TYPE,
    _currentValue: defaultValue,
    _currentValue2: defaultValue,
    _threadCount: 0,
    Provider: null as unknown,
    Consumer: null as unknown
  };
  context.Provider = context;
  context.Consumer = {
    $$typeof: REACT_CONSUMER_TYPE,
    _context: context
  };
  return context;
}