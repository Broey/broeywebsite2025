import s from "./notes.module.css";

import { songs, influences } from "./listening-selection";

export function TopSongs() {
  return (
    <ul className={s.trackSheet} aria-label="Songs on repeat" role="list">
      {songs.map(({ title, artist }) => (
        <li key={title}>
          <strong>{title}</strong>
          <span>{artist}</span>
        </li>
      ))}
    </ul>
  );
}

export function Influences() {
  return (
    <ul className={s.artistPrint} aria-label="Artists in rotation" role="list">
      {influences.map(({ name }) => <li key={name}>{name}</li>)}
    </ul>
  );
}
