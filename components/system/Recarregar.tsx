"use client";

import { Fragment, useLayoutEffect, useState, type ReactNode } from "react";

/**
 * Telas do jogo sempre abrem com o save atual.
 *
 * Com `cacheComponents`, o Next não desmonta a página ao navegar: ele a esconde (React <Activity>) e a mostra de
 * novo, com o estado antigo. Nas telas da carreira isso é perigoso: voltar da partida mostraria o save de antes do
 * jogo, e qualquer ação ali gravaria esse save velho por cima do resultado. Aqui, quando a tela é escondida, o
 * conteúdo ganha uma chave nova: ao voltar, ele monta do zero e carrega o save do aparelho.
 */
export function Recarregar({ children }: { children: ReactNode }) {
  const [vez, setVez] = useState(0);
  useLayoutEffect(() => () => setVez((v) => v + 1), []);
  return <Fragment key={vez}>{children}</Fragment>;
}
