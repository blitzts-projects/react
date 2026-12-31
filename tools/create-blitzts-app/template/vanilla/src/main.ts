import "./global.css";
import styles from "./card.module.css";
import { greeting } from "@/lib/greeting";
import note from "./note.txt?raw";

export function appModel() {
  return {
    title: import.meta.env.VITE_APP_TITLE,
    fromDefine: import.meta.env.VITE_FROM_DEFINE,
    greeting,
    note: note.trim(),
    cardClass: styles.card,
  };
}

if (import.meta.hot) {
  import.meta.hot.accept();
}
