import { BrowserRouter, Navigate, Route, Routes } from "react-router-dom";
import { Shell } from "./layout/Shell";
import { Inicio } from "./screens/Inicio";
import { Escalas } from "./screens/Escalas";
import { Escala } from "./screens/Escala";
import { Musicas } from "./screens/Musicas";
import { Conversa } from "./screens/Conversa";
import { Eu } from "./screens/Eu";
import { Placeholder } from "./screens/Placeholder";

export function App() {
  return (
    <BrowserRouter>
      <Routes>
        <Route element={<Shell />}>
          <Route index element={<Inicio />} />
          <Route path="escalas" element={<Escalas />} />
          <Route path="escalas/nova" element={<Placeholder title="Nova escala" step={6} />} />
          <Route path="escalas/:id" element={<Escala />} />
          <Route path="musicas" element={<Musicas />} />
          <Route path="musicas/nova" element={<Placeholder title="Nova música" step={3} />} />
          <Route path="musicas/:id" element={<Musicas />} />
          <Route path="musicas/:id/multitrack" element={<Placeholder title="Carregar multitrack" step={4} />} />
          <Route path="multitrack" element={<Placeholder title="Carregar multitrack" step={4} />} />
          <Route path="estudio/:id?" element={<Placeholder title="Estúdio" step={5} />} />
          <Route path="conversa/:canal?" element={<Conversa />} />
          <Route path="admin" element={<Placeholder title="Administrar a banda" step={6} />} />
          <Route path="eu" element={<Eu />} />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Route>
      </Routes>
    </BrowserRouter>
  );
}
