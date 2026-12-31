import { appModel } from "./main";

const container = document.getElementById("root");
if (container) {
  const model = appModel();
  container.innerHTML = `<div class="${model.cardClass}"><h1>${model.title}</h1><p>${model.fromDefine} ${model.greeting} ${model.note}</p></div>`;
}
