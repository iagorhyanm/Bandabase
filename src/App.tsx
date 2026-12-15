import { BrowserRouter, Navigate, Route, Routes } from "react-router-dom";
import { Shell } from "./layout/Shell";
import { Inicio } from "./screens/Inicio";
import { Placeholder } from "./screens/Placeholder";

export function App() {
  return (
    <BrowserRouter>
      <Routes>
        <Route element={<Shell />}>
          <Route index element={<Inicio />} />
          <Route path="escalas" element={<Placeholder title="Escalas" step={2} />} />
          <Route path="escalas/nova" element={<Placeholder title="Nova escala" step={6} />} />
          <Route path="escalas/:id" element={<Placeholder title="Escala" step={2} />} />
          <Route path="musicas" element={<Placeholder title="Músicas" step={2} />} />
          <Route path="musicas/nova" element={<Placeholder title="Nova música" step={3} />} />
          <Route path="musicas/:id" element={<Placeholder title="Ficha da música" step={2} />} />
          <Route path="musicas/:id/multitrack" element={<Placeholder title="Carregar multitrack" step={4} />} />
          <Route path="estudio/:id?" element={<Placeholder title="Estúdio" step={5} />} />
          <Route path="conversa/:canal?" element={<Placeholder title="Conversa" step={2} />} />
          <Route path="admin" element={<Placeholder title="Administrar a banda" step={6} />} />
          <Route path="eu" element={<Placeholder title="Eu" step={2} />} />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Route>
      </Routes>
    </BrowserRouter>
  );
}
