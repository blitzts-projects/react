import "./global.css";
import styles from "./card.module.css";
import { greeting } from "@/lib/greeting";
import note from "./note.txt?raw";

const title: string = import.meta.env.VITE_APP_TITLE;
const fromDefine: string = import.meta.env.VITE_FROM_DEFINE;

export function App() {
  return (
    <div className={styles.card}>
      <h1>{title}</h1>
      <p>{fromDefine} {greeting} {note.trim()}</p>
      <button className={styles.btn} type="button">Click me</button>
    </div>
  );
}

if (import.meta.hot) {
  import.meta.hot.accept();
}
