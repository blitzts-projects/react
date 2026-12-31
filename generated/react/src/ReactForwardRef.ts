import { REACT_FORWARD_REF_TYPE, REACT_MEMO_TYPE } from 'shared/ReactSymbols';
export function forwardRef<Props, ElementType extends React$ElementType>(render: (props: Props, ref: React$RefSetter<React$ElementRef<ElementType>>) => React$Node) {
  const elementType = {
    $$typeof: REACT_FORWARD_REF_TYPE,
    render
  };
  return elementType;
}