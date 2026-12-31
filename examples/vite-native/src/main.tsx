import "./global.css";
import styles from "./card.module.css";
import { greeting } from "@/lib/greeting";
import note from "./note.txt?raw";

export function App() {
  const title: string = import.meta.env.VITE_APP_TITLE;
  const fromDefine: string = import.meta.env.VITE_FROM_DEFINE;
  return (
    <div className={styles.card}>
      <h1>{title}</h1>
      <p>{fromDefine} {greeting} {note}</p>
    </div>
  );
}

if (import.meta.hot) {
  import.meta.hot.accept();
}
