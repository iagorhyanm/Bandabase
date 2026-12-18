import { BrowserRouter, Navigate, Route, Routes } from "react-router-dom";
import { Shell } from "./layout/Shell";
import { Inicio } from "./screens/Inicio";
import { Escala } from "./screens/Escala";
import { Musicas } from "./screens/Musicas";
import { Ensaios } from "./screens/Ensaios";
import { Pessoas } from "./screens/Pessoas";
import { LinkPage } from "./links/LinkPage";

export function App() {
  return (
    <BrowserRouter>
      <Routes>
        <Route path="e/:token" element={<LinkPage />} />
        <Route path="k/:token" element={<LinkPage />} />
        <Route path="r/:token" element={<LinkPage />} />
        <Route element={<Shell />}>
          <Route index element={<Inicio />} />
          <Route path="escala/:ym?" element={<Escala />} />
          <Route path="musicas/:id?" element={<Musicas />} />
          <Route path="ensaios/:id?" element={<Ensaios />} />
          <Route path="pessoas" element={<Pessoas />} />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Route>
      </Routes>
    </BrowserRouter>
  );
}
