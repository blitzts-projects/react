import { checkFormFieldValueStringCoercion } from 'shared/CheckStringCoercion';
export type ToStringValue = boolean | number | bigint | unknown | string | null | void;
export function toString(value: ToStringValue): string {
  return '' + (value as unknown);
}
export function getToStringValue(value: unknown): ToStringValue {
  switch (typeof value) {
    case 'bigint':
    case 'boolean':
    case 'number':
    case 'string':
    case 'undefined':
      return value;
    case 'object':
      return value;
    default:
      return '';
  }
}