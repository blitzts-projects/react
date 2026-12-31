import { checkHtmlStringCoercion } from 'shared/CheckStringCoercion';
const matchHtmlRegExp = /["'&<>]/;
function escapeHtml(string: string) {
  const str = '' + string;
  const match = matchHtmlRegExp.exec(str);
  if (!match) {
    return str;
  }
  let escape;
  let html = '';
  let index;
  let lastIndex = 0;
  for (index = match.index; index < str.length; index++) {
    switch (str.charCodeAt(index)) {
      case 34:
        escape = '&quot;';
        break;
      case 38:
        escape = '&amp;';
        break;
      case 39:
        escape = '&#x27;';
        break;
      case 60:
        escape = '&lt;';
        break;
      case 62:
        escape = '&gt;';
        break;
      default:
        continue;
    }
    if (lastIndex !== index) {
      html += str.slice(lastIndex, index);
    }
    lastIndex = index + 1;
    html += escape;
  }
  return lastIndex !== index ? html + str.slice(lastIndex, index) : html;
}
function escapeTextForBrowser(text: string | number | boolean): string {
  if (typeof text === 'boolean' || typeof text === 'number' || typeof text === 'bigint') {
    return '' + (text as unknown);
  }
  return escapeHtml(text);
}
export default escapeTextForBrowser;