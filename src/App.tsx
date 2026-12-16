import { BrowserRouter, Navigate, Route, Routes } from "react-router-dom";
import { Shell } from "./layout/Shell";
import { Inicio } from "./screens/Inicio";
import { Escalas } from "./screens/Escalas";
import { Escala } from "./screens/Escala";
import { Musicas } from "./screens/Musicas";
import { Conversa } from "./screens/Conversa";
import { Eu } from "./screens/Eu";
import { NovaMusica } from "./screens/NovaMusica";
import { Multitrack } from "./screens/Multitrack";
import { Estudio } from "./screens/Estudio";
import { Separar } from "./screens/Separar";
import { NovaEscala } from "./screens/NovaEscala";
import { Admin } from "./screens/Admin";

export function App() {
  return (
    <BrowserRouter>
      <Routes>
        <Route element={<Shell />}>
          <Route index element={<Inicio />} />
          <Route path="escalas" element={<Escalas />} />
          <Route path="escalas/nova" element={<NovaEscala />} />
          <Route path="escalas/:id" element={<Escala />} />
          <Route path="musicas" element={<Musicas />} />
          <Route path="musicas/nova" element={<NovaMusica />} />
          <Route path="musicas/:id" element={<Musicas />} />
          <Route path="musicas/:id/multitrack" element={<Multitrack />} />
          <Route path="multitrack" element={<Multitrack />} />
          <Route path="estudio/:id/separar" element={<Separar />} />
          <Route path="separar" element={<Separar />} />
          <Route path="estudio/:id?" element={<Estudio />} />
          <Route path="conversa/:canal?" element={<Conversa />} />
          <Route path="admin" element={<Admin />} />
          <Route path="eu" element={<Eu />} />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Route>
      </Routes>
    </BrowserRouter>
  );
}
