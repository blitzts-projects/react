import { LazyComponent } from 'react/src/ReactLazy';
const callComponent = {
  react_stack_bottom_frame: function <Props, Arg, R>(Component: (p: Props, arg: Arg) => R, props: Props, secondArg: Arg): R {
    return Component(props, secondArg);
  }
};
export const callComponentInDEV: <Props, Arg, R>(Component: (p: Props, arg: Arg) => R, props: Props, secondArg: Arg) => R = null as unknown;
interface ClassInstance<R> {
  render: () => R;
}
const callRender = {
  react_stack_bottom_frame: function <R>(instance: ClassInstance<R>): R {
    return instance.render();
  }
};
export const callRenderInDEV: <R>(instance: ClassInstance<R>) => (arg0: R) => R = null as unknown;
const callLazyInit = {
  react_stack_bottom_frame: function (lazy: LazyComponent<unknown, unknown>): unknown {
    const payload = lazy._payload;
    const init = lazy._init;
    return init(payload);
  }
};
export const callLazyInitInDEV: (lazy: LazyComponent<unknown, unknown>) => unknown = null as unknown;