import { hash32 } from "@/lib/tp/rng";
import { limparAvatar } from "@/lib/tp/tecnico";
import { CONFIANCA_INICIAL, FORMATO, type Cargo, type MudancaSalva, type Save } from "./formato";

/**
 * Save em binário (spec, seção 7.2): inteiros pequenos em varint, texto só para nomes,
 * depois gzip. Arquivo = "TP" + formato (1 byte) + blocos [etiqueta][tamanho][conteúdo].
 * Blocos desconhecidos são pulados: formatos futuros abrem saves antigos e vice-versa.
 */

const ETQ = { cabecalho: 1, tecnico: 2, cargos: 3, temporada: 4, divisoes: 5, historico: 6, diretoria: 7, decisoes: 8, escalacao: 9, partida: 10, vagas: 11, fisico: 12, carreira: 13, caixa: 14, base: 15, taticas: 16, obras: 17, estat: 18, estatAnos: 19 } as const;
const CAMPOS_TATICA = ["posture", "marking", "passing", "line", "width", "tempo"] as const;

class Escritor {
  private buf = new Uint8Array(256);
  private n = 0;
  private garantir(k: number) {
    if (this.n + k <= this.buf.length) return;
    const novo = new Uint8Array(Math.max(this.buf.length * 2, this.n + k));
    novo.set(this.buf);
    this.buf = novo;
  }
  u8(v: number) {
    this.garantir(1);
    this.buf[this.n++] = v & 0xff;
  }
  /** inteiro sem sinal (LEB128) */
  uv(v: number) {
    let x = Math.max(0, Math.floor(v));
    while (x >= 0x80) {
      this.u8((x % 0x80) | 0x80);
      x = Math.floor(x / 0x80);
    }
    this.u8(x);
  }
  /** inteiro com sinal (zigzag) */
  sv(v: number) {
    this.uv(v < 0 ? -2 * v - 1 : 2 * v);
  }
  bytes(b: Uint8Array) {
    this.uv(b.length);
    this.garantir(b.length);
    this.buf.set(b, this.n);
    this.n += b.length;
  }
  txt(s: string) {
    this.bytes(new TextEncoder().encode(s));
  }
  bloco(etq: number, preencher: (e: Escritor) => void) {
    const e = new Escritor();
    preencher(e);
    this.u8(etq);
    this.bytes(e.fim());
  }
  fim() {
    return this.buf.slice(0, this.n);
  }
}

class Leitor {
  i = 0;
  private b: Uint8Array;
  constructor(b: Uint8Array) {
    this.b = b;
  }
  get acabou() {
    return this.i >= this.b.length;
  }
  u8() {
    if (this.i >= this.b.length) throw new Error("save cortado");
    return this.b[this.i++];
  }
  uv() {
    let v = 0;
    let mult = 1;
    for (;;) {
      const x = this.u8();
      v += (x & 0x7f) * mult;
      if (x < 0x80) return v;
      mult *= 0x80;
    }
  }
  sv() {
    const z = this.uv();
    return z % 2 ? -(z + 1) / 2 : z / 2;
  }
  bytes() {
    const n = this.uv();
    if (this.i + n > this.b.length) throw new Error("save cortado");
    const out = this.b.subarray(this.i, this.i + n);
    this.i += n;
    return out;
  }
  txt() {
    return new TextDecoder().decode(this.bytes());
  }
}

type Esc = NonNullable<Save["escalacao"]>;

/** Escalação: formação, tática, XI e (formato ≥ 15) passe, linha, jogo, capitão e batedores (0 = automático). */
function escreverEscalacao(b: Escritor, x: Esc) {
  b.uv(x.formacao);
  b.uv(x.postura);
  b.uv(x.marcacao);
  b.uv(x.ritmo);
  b.uv(x.xi.length);
  for (const id of x.xi) b.uv(id);
  b.uv(x.passe ?? 1);
  b.uv(x.linha ?? 1);
  b.uv(x.amplitude ?? 1);
  for (const k of ["capitao", "penalti", "falta", "escanteio"] as const) b.uv(x[k] ?? 0);
}

function lerEscalacao(b: Leitor, formato: number): Esc {
  const formacao = b.uv();
  const postura = b.uv();
  const marcacao = b.uv();
  const ritmo = b.uv();
  const x: Esc = { formacao, postura, marcacao, ritmo, xi: Array.from({ length: b.uv() }, () => b.uv()) };
  if (formato >= 15) {
    const passe = b.uv();
    const linha = b.uv();
    const amplitude = b.uv();
    if (passe !== 1) x.passe = passe;
    if (linha !== 1) x.linha = linha;
    if (amplitude !== 1) x.amplitude = amplitude;
    for (const k of ["capitao", "penalti", "falta", "escanteio"] as const) {
      const id = b.uv();
      if (id) x[k] = id;
    }
  }
  return x;
}

type Linhas = Record<number, { c: number; j: number; g: number; a: number; n: number }>;

/** Linhas de estatística por jogador: ids em ordem, com diferença do anterior. */
function escreverLinhas(b: Escritor, m: Linhas) {
  const ids = Object.keys(m).map(Number).sort((x, y) => x - y);
  b.uv(ids.length);
  let ant = 0;
  for (const id of ids) {
    const l = m[id];
    b.uv(id - ant);
    ant = id;
    b.uv(l.c);
    b.uv(l.j);
    b.uv(l.g);
    b.uv(l.a);
    b.uv(l.n);
  }
}

function lerLinhas(b: Leitor): Linhas {
  const out: Linhas = {};
  let ant = 0;
  for (let k = b.uv(); k > 0; k--) {
    const id = ant + b.uv();
    ant = id;
    out[id] = { c: b.uv(), j: b.uv(), g: b.uv(), a: b.uv(), n: b.uv() };
  }
  return out;
}

export function codificar(s: Save): Uint8Array {
  const e = new Escritor();
  e.u8(0x54); // T
  e.u8(0x50); // P
  e.u8(FORMATO);
  e.bloco(ETQ.cabecalho, (b) => {
    b.txt(s.pacote.id);
    b.uv(s.pacote.versao);
    b.uv(s.semente >>> 0);
    b.uv(s.temporada);
    b.uv(s.dia);
  });
  e.bloco(ETQ.tecnico, (b) => {
    const t = s.tecnico;
    b.txt(t.nome);
    b.txt(t.nacionalidade);
    b.uv(t.idade);
    b.uv(t.estilo);
    b.uv(t.reputacao);
    const a = t.avatar;
    for (const v of [a.pele, a.cabelo, a.corCabelo, a.barba, a.oculos, a.roupa, a.detalhe]) b.uv(v);
    b.uv(t.atributos.length);
    for (const v of t.atributos) b.uv(v);
  });
  e.bloco(ETQ.cargos, (b) => {
    b.uv(s.cargos.length);
    for (const c of s.cargos) {
      b.uv(c.clube);
      b.uv(c.inicio);
      b.uv(c.fim);
      b.uv(c.titulos);
    }
  });
  e.bloco(ETQ.temporada, (b) => {
    const ids = Object.keys(s.resultados ?? {}).sort();
    b.uv(ids.length);
    for (const id of ids) {
      b.txt(id);
      b.bytes(s.resultados[id]);
    }
  });
  // listas de clubes por chave (divisões e vagas): ids ordenados, gravados como diferenças
  const listas = (etq: number, divs: Record<string, number[]>) =>
    e.bloco(etq, (b) => {
      const ids = Object.keys(divs).sort();
      b.uv(ids.length);
      for (const id of ids) {
        b.txt(id);
        const l = [...divs[id]].sort((x, y) => x - y);
        b.uv(l.length);
        let ant = 0;
        for (const v of l) {
          b.uv(v - ant);
          ant = v;
        }
      }
    });
  if (s.vagas) listas(ETQ.vagas, s.vagas);
  if (s.fisico) {
    const f = s.fisico;
    e.bloco(ETQ.fisico, (b) => {
      b.uv(f.dia);
      b.uv(f.moral);
      b.uv(f.treino);
      b.uv(f.partidas ?? 0);
      b.uv(f.tdias ?? 0);
      b.uv(f.tsoma ?? 0);
      const ids = Object.keys(f.jogadores).map(Number).sort((x, y) => x - y);
      b.uv(ids.length);
      const mapa = (m?: Record<string, number>) => {
        const ks = Object.keys(m ?? {}).sort();
        b.uv(ks.length);
        for (const k of ks) {
          b.txt(k);
          b.uv(m![k]);
        }
      };
      for (const id of ids) {
        const j = f.jogadores[id];
        b.uv(id);
        b.uv(j.cond);
        b.uv(j.lesaoAte ?? 0);
        mapa(j.susp);
        mapa(j.amarelos);
        b.uv(j.tit ?? 0);
        b.uv(j.prom ? 1 : 0);
        if (j.prom) for (const v of j.prom) b.uv(v);
        b.uv(j.ent ?? 0);
      }
    });
  }
  if (s.base) {
    const bs = s.base;
    e.bloco(ETQ.base, (b) => {
      b.uv(bs.invest);
      b.uv(bs.anos.length);
      for (const a of bs.anos) {
        b.uv(a.ano);
        b.uv(a.invest);
        b.uv(a.treino);
        b.uv(a.media === undefined ? 0 : a.media + 1);
        b.uv(a.partidas);
        const ids = Object.keys(a.jogos).map(Number).sort((x, y) => x - y);
        b.uv(ids.length);
        let ant = 0;
        for (const id of ids) {
          b.uv(id - ant); // diferenças: ids do mesmo elenco ficam perto
          ant = id;
          b.uv(a.jogos[id]);
        }
      }
    });
  }
  if (s.caixa !== undefined) {
    const v = s.caixa;
    e.bloco(ETQ.caixa, (b) => b.sv(v));
  }
  if (s.estat) {
    const et = s.estat;
    e.bloco(ETQ.estat, (b) => {
      b.uv(et.ano);
      const vivos = Object.entries(et.vivos);
      b.uv(vivos.length);
      for (const [comp, l] of vivos) {
        b.txt(comp);
        b.uv(l.length);
        for (const i of l) b.uv(i);
      }
      const gols = Object.entries(et.gols);
      b.uv(gols.length);
      for (const [comp, m] of gols) {
        b.txt(comp);
        const ids = Object.keys(m).map(Number).sort((x, y) => x - y);
        b.uv(ids.length);
        let ant = 0;
        for (const id of ids) {
          b.uv(id - ant);
          ant = id;
          b.uv(m[id][0]);
          b.uv(m[id][1]);
        }
      }
      escreverLinhas(b, et.meus);
    });
  }
  if (s.estatAnos?.length) {
    const anos = s.estatAnos;
    e.bloco(ETQ.estatAnos, (b) => {
      b.uv(anos.length);
      for (const a of anos) {
        b.uv(a.ano);
        escreverLinhas(b, a.meus);
        b.uv(a.goleada ? 1 : 0);
        if (a.goleada) {
          b.uv(a.goleada.gp);
          b.uv(a.goleada.gc);
          b.uv(a.goleada.adv);
          b.txt(a.goleada.comp);
        }
      }
    });
  }
  if (s.obras?.length) {
    const ob = s.obras;
    e.bloco(ETQ.obras, (b) => {
      b.uv(ob.length);
      for (const o of ob) {
        b.uv(o.clube);
        b.uv(o.setor);
        b.uv(o.nivel);
        b.uv(o.inicio);
        b.uv(o.fim - o.inicio);
        b.uv(o.custo);
      }
    });
  }
  if (s.carreira) {
    const k = s.carreira;
    e.bloco(ETQ.carreira, (b) => {
      b.uv(k.licenca);
      b.uv(k.curso ? k.curso.nivel : 0);
      if (k.curso) b.uv(k.curso.fim);
      b.uv(k.ate);
      b.uv(k.salario);
      b.uv(k.desde);
      b.uv(k.ofertas.length);
      for (const o of k.ofertas) for (const v of [o.clube, o.dia, o.r, o.tent, o.salario, o.anos]) b.uv(v);
    });
  }
  if (s.divisoes) {
    const divs = s.divisoes;
    e.bloco(ETQ.divisoes, (b) => {
      const ids = Object.keys(divs).sort();
      b.uv(ids.length);
      for (const id of ids) {
        b.txt(id);
        const l = [...divs[id]].sort((x, y) => x - y);
        b.uv(l.length);
        let ant = 0;
        for (const v of l) {
          b.uv(v - ant); // diferenças: ids próximos ocupam 1 byte
          ant = v;
        }
      }
    });
  }
  e.bloco(ETQ.historico, (b) => {
    b.uv(s.historico.length);
    for (const h of s.historico) {
      b.uv(h.ano);
      b.uv(h.clube);
      b.txt(h.comp);
      b.uv(h.pos);
      b.uv(h.fase);
      b.uv(h.marcos);
      b.uv(h.rep);
    }
  });
  e.bloco(ETQ.diretoria, (b) => b.uv(s.confianca));
  e.bloco(ETQ.decisoes, (b) => {
    b.uv(s.decisoes.length);
    for (const d of s.decisoes) {
      b.uv(d.id);
      b.uv(d.ano);
      b.uv(d.acao);
      if (d.acao === 2) {
        // contratação: valor pago, salário mensal (em reais), anos de contrato e promessa de titular
        b.uv(d.valor ?? 0);
        b.uv(d.salario ?? 0);
        b.uv(d.anos ?? 0);
        b.uv(d.promessa ?? 0);
        b.uv(d.clube ?? 0); // clube onde foi contratado (só quando o técnico trocou de clube no meio da temporada)
      } else if (d.acao === 7) {
        // renovação: novo salário e anos a mais
        b.uv(d.salario ?? 0);
        b.uv(d.anos ?? 0);
      } else if (d.acao === 8) {
        b.uv(d.dia ?? 0); // olheiro mandado observar neste dia
      } else if (d.acao === 4 || d.acao === 9) {
        // venda (9: forçada pela diretoria): valor recebido e clube comprador
        b.uv(d.valor ?? 0);
        b.uv(d.clube ?? 0);
      } else if (d.acao === 10) {
        // empréstimo recebido: taxa, salário, clube dono e seu clube
        b.uv(d.valor ?? 0);
        b.uv(d.salario ?? 0);
        b.uv(d.clube ?? 0);
        b.uv(d.para ?? 0);
      } else if (d.acao === 11) {
        // empréstimo cedido: clube que recebe e seu clube
        b.uv(d.clube ?? 0);
        b.uv(d.para ?? 0);
      } else if (d.acao === 5) {
        b.uv(d.clube ?? 0); // proposta recusada: de qual clube
      }
      if (d.acao !== 8) b.uv(d.dia ?? 0); // dia da decisão (finanças: quando o dinheiro entrou ou saiu)
    }
  });
  if (s.escalacao) {
    const x = s.escalacao;
    e.bloco(ETQ.escalacao, (b) => escreverEscalacao(b, x));
  }
  if (s.taticas) {
    const t = s.taticas;
    e.bloco(ETQ.taticas, (b) => {
      b.uv(t.ativa);
      b.uv(t.planos.length);
      for (const p of t.planos) {
        b.uv(p ? 1 : 0);
        if (p) escreverEscalacao(b, p);
      }
    });
  }
  if (s.partida) {
    const p = s.partida;
    e.bloco(ETQ.partida, (b) => {
      b.txt(p.comp);
      b.uv(p.jogo);
      b.uv(p.tick);
      b.uv(p.segundoTempo ? 1 : 0);
      b.uv(p.mudancas.length);
      for (const m of p.mudancas) {
        b.uv(m.minute);
        b.uv(m.team);
        if (m.kind === "sub") {
          b.uv(0);
          b.uv(m.out);
          b.uv(m.in);
        } else {
          // tática: máscara dos campos mudados + valores
          let mascara = 0;
          CAMPOS_TATICA.forEach((k, i) => {
            if (m[k] !== undefined) mascara |= 1 << i;
          });
          b.uv(1);
          b.uv(mascara);
          for (const k of CAMPOS_TATICA) if (m[k] !== undefined) b.uv(m[k]!);
        }
      }
    });
  }
  return e.fim();
}

export function decodificar(bin: Uint8Array): Save {
  const l = new Leitor(bin);
  if (l.u8() !== 0x54 || l.u8() !== 0x50) throw new Error("não é um save do Temporadas");
  const formato = l.u8();
  if (formato > FORMATO) throw new Error("save de uma versão mais nova do jogo");
  const s: Partial<Save> = { formato, cargos: [], resultados: {}, historico: [], confianca: CONFIANCA_INICIAL, decisoes: [] };
  while (!l.acabou) {
    const etq = l.u8();
    const b = new Leitor(l.bytes());
    if (etq === ETQ.cabecalho) {
      s.pacote = { id: b.txt(), versao: b.uv() };
      s.semente = b.uv();
      s.temporada = b.uv();
      s.dia = b.uv();
    } else if (etq === ETQ.tecnico) {
      const nome = b.txt();
      const nacionalidade = b.txt();
      const idade = b.uv();
      const estilo = b.uv();
      if (formato === 1) b.uv(); // formato 1 tinha o "passado" do técnico: descartado
      const reputacao = b.uv();
      const [pele, cabelo, corCabelo, barba, oculos, roupa, detalhe] = Array.from({ length: 7 }, () => b.uv());
      const atributos = Array.from({ length: b.uv() }, () => b.uv());
      s.tecnico = { nome, nacionalidade, idade, estilo, reputacao, avatar: limparAvatar({ pele, cabelo, corCabelo, barba, oculos, roupa, detalhe }), atributos };
    } else if (etq === ETQ.cargos) {
      s.cargos = Array.from({ length: b.uv() }, (): Cargo => ({ clube: b.uv(), inicio: b.uv(), fim: b.uv(), titulos: b.uv() }));
    }
    else if (etq === ETQ.temporada) {
      const n = b.uv();
      for (let k = 0; k < n; k++) {
        const id = b.txt();
        s.resultados![id] = Uint8Array.from(b.bytes());
      }
    }
    else if (etq === ETQ.divisoes) {
      s.divisoes = {};
      const n = b.uv();
      for (let k = 0; k < n; k++) {
        const id = b.txt();
        let ant = 0;
        s.divisoes[id] = Array.from({ length: b.uv() }, () => (ant += b.uv()));
      }
    } else if (etq === ETQ.vagas) {
      s.vagas = {};
      const n = b.uv();
      for (let k = 0; k < n; k++) {
        const id = b.txt();
        let ant = 0;
        s.vagas[id] = Array.from({ length: b.uv() }, () => (ant += b.uv()));
      }
    } else if (etq === ETQ.fisico) {
      const dia = b.uv();
      const moral = b.uv();
      const treino = b.uv();
      const partidas = formato >= 11 ? b.uv() : 0;
      const tdias = formato >= 19 ? b.uv() : 0;
      const tsoma = formato >= 19 ? b.uv() : 0;
      const mapa = () => {
        const n = b.uv();
        if (!n) return undefined;
        const m: Record<string, number> = {};
        for (let k = 0; k < n; k++) m[b.txt()] = b.uv();
        return m;
      };
      const jogadores: NonNullable<Save["fisico"]>["jogadores"] = {};
      const n = b.uv();
      for (let k = 0; k < n; k++) {
        const id = b.uv();
        const cond = b.uv();
        const lesaoAte = b.uv();
        const susp = mapa();
        const amarelos = mapa();
        const tit = formato >= 11 ? b.uv() : 0;
        const prom = formato >= 11 && b.uv() ? ([b.uv(), b.uv(), b.uv()] as [number, number, number]) : undefined;
        const ent = formato >= 14 ? b.uv() : 0;
        jogadores[id] = { cond, ...(lesaoAte ? { lesaoAte } : {}), ...(susp ? { susp } : {}), ...(amarelos ? { amarelos } : {}), ...(tit ? { tit } : {}), ...(ent ? { ent } : {}), ...(prom ? { prom } : {}) };
      }
      s.fisico = { dia, moral, treino, jogadores, ...(partidas ? { partidas } : {}), ...(tdias ? { tdias, tsoma } : {}) };
    } else if (etq === ETQ.base) {
      const invest = b.uv();
      const anos = Array.from({ length: b.uv() }, () => {
        const ano = b.uv();
        const inv = b.uv();
        const treino = b.uv();
        const media = formato >= 19 ? b.uv() - 1 : -1;
        const partidas = b.uv();
        const jogos: Record<number, number> = {};
        let ant = 0;
        for (let n = b.uv(); n > 0; n--) {
          ant += b.uv();
          jogos[ant] = b.uv();
        }
        return { ano, invest: inv, treino, ...(media >= 0 ? { media } : {}), partidas, jogos };
      });
      s.base = { invest, anos };
    } else if (etq === ETQ.estat) {
      const ano = b.uv();
      const vivos: Record<string, number[]> = {};
      for (let k = b.uv(); k > 0; k--) {
        const comp = b.txt();
        vivos[comp] = Array.from({ length: b.uv() }, () => b.uv());
      }
      const gols: Record<string, Record<number, [number, number]>> = {};
      for (let k = b.uv(); k > 0; k--) {
        const comp = b.txt();
        const m: Record<number, [number, number]> = {};
        let ant = 0;
        for (let q = b.uv(); q > 0; q--) {
          const id = ant + b.uv();
          ant = id;
          m[id] = [b.uv(), b.uv()];
        }
        gols[comp] = m;
      }
      s.estat = { ano, vivos, gols, meus: lerLinhas(b) };
    } else if (etq === ETQ.estatAnos) {
      s.estatAnos = Array.from({ length: b.uv() }, () => {
        const ano = b.uv();
        const meus = lerLinhas(b);
        if (!b.uv()) return { ano, meus };
        const gp = b.uv();
        const gc = b.uv();
        const adv = b.uv();
        return { ano, meus, goleada: { gp, gc, adv, comp: b.txt() } };
      });
    } else if (etq === ETQ.obras) {
      s.obras = Array.from({ length: b.uv() }, () => {
        const clube = b.uv();
        const setor = b.uv();
        const nivel = b.uv();
        const inicio = b.uv();
        const fim = inicio + b.uv();
        return { clube, setor, nivel, inicio, fim, custo: b.uv() };
      });
    } else if (etq === ETQ.caixa) {
      s.caixa = b.sv();
    } else if (etq === ETQ.carreira) {
      const licenca = b.uv();
      const nivel = b.uv();
      const curso = nivel ? { nivel, fim: b.uv() } : undefined;
      const ate = b.uv();
      const salario = b.uv();
      const desde = b.uv();
      const ofertas = Array.from({ length: b.uv() }, () => ({ clube: b.uv(), dia: b.uv(), r: b.uv(), tent: b.uv(), salario: b.uv(), anos: b.uv() }));
      s.carreira = { licenca, ...(curso ? { curso } : {}), ate, salario, desde, ofertas };
    } else if (etq === ETQ.historico) {
      s.historico = Array.from({ length: b.uv() }, () => ({ ano: b.uv(), clube: b.uv(), comp: b.txt(), pos: b.uv(), fase: b.uv(), marcos: b.uv(), rep: b.uv() }));
    } else if (etq === ETQ.diretoria) {
      s.confianca = b.uv();
    } else if (etq === ETQ.decisoes) {
      s.decisoes = Array.from({ length: b.uv() }, () => {
        const d: Save["decisoes"][number] = { id: b.uv(), ano: b.uv(), acao: b.uv() };
        if (d.acao === 2) {
          d.valor = b.uv();
          d.salario = b.uv();
          if (formato >= 11) {
            const anos = b.uv();
            const promessa = b.uv();
            if (anos) d.anos = anos;
            if (promessa) d.promessa = promessa;
          }
          if (formato >= 12) {
            const clube = b.uv();
            if (clube) d.clube = clube;
          }
        } else if (d.acao === 7) {
          d.salario = b.uv();
          d.anos = b.uv();
        } else if (d.acao === 8) {
          d.dia = b.uv();
        } else if (d.acao === 4 || d.acao === 9) {
          d.valor = b.uv();
          d.clube = b.uv();
        } else if (d.acao === 10) {
          d.valor = b.uv();
          d.salario = b.uv();
          d.clube = b.uv();
          d.para = b.uv();
        } else if (d.acao === 11) {
          d.clube = b.uv();
          d.para = b.uv();
        } else if (d.acao === 5) d.clube = b.uv();
        if (formato >= 13 && d.acao !== 8) {
          const dia = b.uv();
          if (dia) d.dia = dia;
        }
        return d;
      });
    }
    else if (etq === ETQ.escalacao) s.escalacao = lerEscalacao(b, formato);
    else if (etq === ETQ.taticas) {
      const ativa = b.uv();
      s.taticas = { ativa, planos: Array.from({ length: b.uv() }, () => (b.uv() ? lerEscalacao(b, formato) : null)) };
    }
    else if (etq === ETQ.partida) {
      const comp = b.txt();
      const jogo = b.uv();
      const tick = b.uv();
      const segundoTempo = b.uv() === 1;
      const mudancas: MudancaSalva[] = Array.from({ length: b.uv() }, () => {
        const minute = b.uv();
        const team = (b.uv() ? 1 : 0) as 0 | 1;
        if (b.uv() === 0) return { minute, team, kind: "sub" as const, out: b.uv(), in: b.uv() };
        const mascara = b.uv();
        const m: MudancaSalva = { minute, team, kind: "tactic" };
        CAMPOS_TATICA.forEach((k, i) => {
          if (mascara & (1 << i)) m[k] = b.uv();
        });
        return m;
      });
      s.partida = { comp, jogo, tick, segundoTempo, mudancas };
    }
    // etiqueta desconhecida: já foi pulada ao ler o bloco
  }
  if (!s.pacote || !s.tecnico) throw new Error("save incompleto");
  return s as Save;
}

async function passar(b: Uint8Array, stream: CompressionStream | DecompressionStream): Promise<Uint8Array> {
  const r = new Blob([b as BlobPart]).stream().pipeThrough(stream);
  return new Uint8Array(await new Response(r).arrayBuffer());
}

export const comprimir = (b: Uint8Array) => passar(b, new CompressionStream("gzip"));
export const descomprimir = (b: Uint8Array) => passar(b, new DecompressionStream("gzip"));

/** Hash curto do arquivo (≤ 16 caracteres, coluna checksum). */
export function checksum(b: Uint8Array): string {
  let h1 = 0x811c9dc5;
  let h2 = 0x01000193;
  for (let i = 0; i < b.length; i++) {
    h1 = Math.imul(h1 ^ b[i], 0x01000193);
    h2 = Math.imul(h2 ^ b[i], 0x5bd1e995);
  }
  return (h1 >>> 0).toString(16).padStart(8, "0") + (h2 >>> 0).toString(16).padStart(8, "0");
}

/** Save → arquivo pronto para guardar/enviar. */
export async function empacotar(s: Save) {
  const arquivo = await comprimir(codificar(s));
  return { arquivo, checksum: checksum(arquivo), bytes: arquivo.length };
}

export async function desempacotar(arquivo: Uint8Array): Promise<Save> {
  return decodificar(await descomprimir(arquivo));
}

export { hash32 };
