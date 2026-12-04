"""
Trilha sonora original dos vídeos: chiptune / MIDI anos 90 (cara de manager de PC e de desenho animado).
Tudo é sintetizado aqui (ondas quadrada, triangular, dente de serra e ruído), então não há direitos de terceiros.

Uso: python3 trilha.py cenas.json saida.wav
cenas.json: {"estilo": "tour" | "partida" | "meme", "cenas": [{"ini": s, "dur": s, "tipo": "..."}...]}
"""
import json
import sys
import wave

import numpy as np

SR = 44100
rng = np.random.default_rng(7)


# ─── instrumentos ────────────────────────────────────────────────────────────────

def hz(m):
    return 440.0 * 2 ** ((m - 69) / 12)


def adsr(n, a=0.005, d=0.06, s=0.6, r=0.04):
    t = np.arange(n) / SR
    dur = n / SR
    env = np.where(t < a, t / max(a, 1e-4), np.where(t < a + d, 1 - (1 - s) * (t - a) / d, s))
    rel = np.clip((dur - t) / r, 0, 1)
    return env * rel


def onda(tipo, f, n, duty=0.5, vib=0.0):
    t = np.arange(n) / SR
    desvio = vib * 0.006 * np.sin(2 * np.pi * 5.5 * t) * np.clip(t / 0.25, 0, 1) if vib else 0  # vibrato de ~10 cents
    fase = np.cumsum(f * (1 + desvio)) / SR
    x = fase % 1.0
    if tipo == "quadrada":
        return np.where(x < duty, 1.0, -1.0)
    if tipo == "tri":
        return 4 * np.abs(x - 0.5) - 1
    if tipo == "serra":
        return 2 * x - 1
    return np.sin(2 * np.pi * x)


def passa_baixa(x, corte):
    """Filtro passa-baixa suave no domínio da frequência (rápido com numpy)."""
    X = np.fft.rfft(x)
    f = np.fft.rfftfreq(len(x), 1 / SR)
    X *= 1 / np.sqrt(1 + (f / corte) ** 4)
    return np.fft.irfft(X, len(x))


def nota(tipo, m, dur, vol=0.3, duty=0.5, vib=0.0, env=None):
    n = int(dur * SR)
    if n <= 0:
        return np.zeros(0)
    e = adsr(n, **(env or {}))
    return onda(tipo, hz(m), n, duty, vib) * e * vol


def bumbo(vol=0.9):
    n = int(0.18 * SR)
    t = np.arange(n) / SR
    f = 120 * np.exp(-t * 28) + 42
    fase = np.cumsum(f) / SR
    return np.sin(2 * np.pi * fase) * np.exp(-t * 18) * vol


def caixa(vol=0.45):
    n = int(0.16 * SR)
    t = np.arange(n) / SR
    ruido = rng.uniform(-1, 1, n) * np.exp(-t * 22)
    tom = np.sin(2 * np.pi * 190 * t) * np.exp(-t * 30)
    return (ruido * 0.8 + tom * 0.5) * vol


def chimbal(vol=0.12, aberto=False):
    n = int((0.12 if aberto else 0.04) * SR)
    t = np.arange(n) / SR
    r = rng.uniform(-1, 1, n)
    r = r - np.concatenate([[0], r[:-1]])  # realça agudos
    return r * np.exp(-t * (18 if aberto else 70)) * vol


# ─── efeitos ─────────────────────────────────────────────────────────────────────

def apito(dur=0.55, vol=0.22):
    n = int(dur * SR)
    t = np.arange(n) / SR
    f = 2900 + 180 * np.sign(np.sin(2 * np.pi * 26 * t))  # o "trinado" do apito
    fase = np.cumsum(f) / SR
    x = np.sin(2 * np.pi * fase) + 0.15 * rng.uniform(-1, 1, n)
    return x * adsr(n, 0.01, 0.05, 0.9, 0.08) * vol


def torcida(dur=2.5, vol=0.35, explosao=False):
    n = int(dur * SR)
    t = np.arange(n) / SR
    r = rng.uniform(-1, 1, n)
    r = passa_baixa(r, 1800) - passa_baixa(r, 250)
    ondula = 0.75 + 0.25 * np.sin(2 * np.pi * 0.9 * t) * np.sin(2 * np.pi * 0.37 * t + 1)
    if explosao:
        env = np.clip(t / 0.12, 0, 1) * np.exp(-np.maximum(t - 0.6, 0) * 1.1)
    else:
        env = np.clip(t / 0.4, 0, 1) * np.clip((dur - t) / 0.6, 0, 1)
    return r * ondula * env * vol * 3


def moeda(vol=0.25):
    a = nota("quadrada", 83, 0.07, vol, 0.5, env={"a": 0.001, "d": 0.02, "s": 0.8, "r": 0.01})
    b = nota("quadrada", 88, 0.35, vol, 0.5, env={"a": 0.001, "d": 0.1, "s": 0.5, "r": 0.2})
    return np.concatenate([a, b])


def caixa_registradora(vol=0.25):
    sino = nota("seno", 96, 0.5, vol, env={"a": 0.001, "d": 0.4, "s": 0.0, "r": 0.1}) + nota("seno", 103, 0.5, vol * 0.6, env={"a": 0.001, "d": 0.3, "s": 0.0, "r": 0.1})
    return np.concatenate([np.zeros(int(0.05 * SR)), moeda(vol * 0.8)[: int(0.1 * SR)], sino])


def apito_subindo(dur=0.6, vol=0.2):  # "slide whistle" de desenho
    n = int(dur * SR)
    t = np.arange(n) / SR
    f = 600 * 2 ** (t / dur * 1.6)
    return np.sin(2 * np.pi * np.cumsum(f) / SR) * adsr(n, 0.02, 0.05, 0.9, 0.05) * vol


def whoosh(dur=0.35, vol=0.18):
    n = int(dur * SR)
    t = np.arange(n) / SR
    r = rng.uniform(-1, 1, n)
    r = passa_baixa(r, 3000)
    return r * np.sin(np.pi * t / dur) ** 2 * vol


def rufar(dur, vol=0.35):
    out = np.zeros(int(dur * SR) + SR)
    t = 0.0
    while t < dur:
        frac = t / dur
        passo = 0.11 - 0.07 * frac
        c = caixa(vol * (0.35 + 0.65 * frac))
        i = int(t * SR)
        out[i:i + len(c)] += c[: len(out) - i]
        t += passo
    return out[: int(dur * SR)]


def prato(vol=0.25):
    n = int(1.2 * SR)
    t = np.arange(n) / SR
    r = rng.uniform(-1, 1, n)
    r = r - passa_baixa(r, 5000)
    return r * np.exp(-t * 3.2) * vol


def impacto(vol=1.0):
    """Batida de corte: bumbo grave + prato."""
    x = prato(0.3 * vol)
    k = bumbo(1.0 * vol)
    x[: len(k)] += k
    c = caixa(0.4 * vol)
    x[: len(c)] += c
    return x


def subida(dur=1.2, vol=0.25):
    """Riser: ruído e tom subindo até o próximo corte (suspense)."""
    n = int(dur * SR)
    t = np.arange(n) / SR
    f = 200 * 2 ** (t / dur * 3)
    tom = np.sign(np.sin(2 * np.pi * np.cumsum(f) / SR)) * 0.25
    r = rng.uniform(-1, 1, n)
    r = passa_baixa(r, 6000) - passa_baixa(r, 800)
    env = (t / dur) ** 2
    return (tom * 0.5 + r * 1.5) * env * vol


def trombone_triste(vol=0.3):
    """Wah-wah-wah-waaah de desenho animado."""
    partes = []
    for m, d in ((55, 0.32), (54, 0.32), (53, 0.32), (52, 1.0)):
        n = int(d * SR)
        t = np.arange(n) / SR
        vib = 1 + (0.012 * np.sin(2 * np.pi * 6 * t) if d > 0.5 else 0)
        fase = np.cumsum(hz(m) * vib) / SR
        x = (2 * (fase % 1) - 1) * 0.6 + np.sign(np.sin(2 * np.pi * fase)) * 0.4
        x = passa_baixa(x, 1400)
        partes.append(x * adsr(n, 0.03, 0.1, 0.8, 0.12) * vol)
    return np.concatenate(partes)


# ─── música ──────────────────────────────────────────────────────────────────────

# melodia em colcheias: número = nota MIDI, None = pausa, "-" = segura a anterior
C4, D4, E4, F4, G4, A4, B4 = 60, 62, 64, 65, 67, 69, 71
C5, D5, E5, F5, G5, A5, B5 = 72, 74, 76, 77, 79, 81, 83
C6, D6, E6, F6, G6 = 84, 86, 88, 89, 91
_ = None

TEMA = {  # vinheta principal, Dó maior: C Am F G | C Am F G
    "acordes": [(48, "M"), (45, "m"), (41, "M"), (43, "M"), (48, "M"), (45, "m"), (41, "M"), (43, "M7")],
    "melodia": [
        [E5, _, G5, _, C6, _, G5, E5], [A5, "-", "-", G5, E5, _, C5, _],
        [F5, _, A5, _, C6, _, A5, F5], [G5, "-", "-", "-", D5, _, G5, _],
        [E5, _, G5, _, C6, _, E6, _], [D6, _, C6, _, A5, _, G5, _],
        [A5, _, C6, _, F6, _, E6, D6], [D6, "-", B5, "-", G5, "-", _, _],
    ],
}
TENSO = {  # Lá menor, sem melodia: Am F Dm E
    "acordes": [(45, "m"), (41, "M"), (38, "m"), (40, "M")] * 2,
    "melodia": None,
}
MEME = {  # Fá maior saltitante, bem desenho animado: F C7 F Bb C7 F
    "acordes": [(41, "M"), (36, "M7"), (41, "M"), (46, "M"), (41, "M"), (36, "M7"), (41, "M"), (36, "M7")],
    "melodia": [
        [A4, _, C5, _, F5, _, C5, _], [E5, _, G5, _, B4, _, C5, _],
        [A4, _, C5, _, F5, _, A5, _], [D5, _, F5, _, A5, _, F5, _],
        [C5, _, A4, _, F4, _, A4, _], [E5, _, D5, _, C5, _, B4, _],
        [A4, C5, F5, A5, G5, F5, E5, D5], [C5, _, _, _, F4, _, _, _],
    ],
}

INTERVALOS = {"M": [0, 4, 7], "m": [0, 3, 7], "M7": [0, 4, 7, 10]}


def secao(dur, peca, bpm, camadas, offset_compasso=0):
    """Toca `peca` (em loop) por `dur` segundos. camadas: conjunto de 'melodia', 'baixo', 'arpejo', 'bateria'."""
    col = 60 / bpm / 2  # duração da colcheia
    n = int(dur * SR)
    out = np.zeros((n + SR, 2))

    def poe(x, t, pan=0.0):
        i = int(t * SR)
        if i >= n or len(x) == 0:
            return
        x = x[: n + SR - i]
        out[i:i + len(x), 0] += x * (1 - max(pan, 0))
        out[i:i + len(x), 1] += x * (1 + min(pan, 0))

    total_comp = int(np.ceil(dur / (col * 8))) + 1
    for c in range(total_comp):
        k = (c + offset_compasso) % len(peca["acordes"])
        raiz, tipo = peca["acordes"][k]
        t0 = c * 8 * col
        if t0 >= dur:
            break
        acorde = [raiz + i for i in INTERVALOS[tipo]]
        if "baixo" in camadas:
            for s in range(8):
                m = raiz - 12 + (12 if s % 2 else 0) if "meme" not in camadas else (raiz - 12 if s % 2 == 0 else raiz - 5)
                poe(nota("tri", m, col * 0.9, 0.42, env={"a": 0.003, "d": 0.05, "s": 0.7, "r": 0.03}), t0 + s * col)
        if "pulso" in camadas:  # baixo tenso, só semínimas
            for s in range(0, 8, 2):
                poe(nota("tri", raiz - 12, col * 1.6, 0.45, env={"a": 0.005, "d": 0.2, "s": 0.4, "r": 0.05}), t0 + s * col)
        if "arpejo" in camadas:
            semi = col / 2
            for s in range(16):
                m = acorde[s % len(acorde)] + 24
                poe(nota("quadrada", m, semi * 0.8, 0.07, duty=0.125, env={"a": 0.002, "d": 0.03, "s": 0.5, "r": 0.01}), t0 + s * semi, pan=0.35 if s % 2 else -0.35)
        if "acordes" in camadas:  # "órgão" de MIDI segurando o acorde
            for m in acorde[:3]:
                poe(nota("serra", m + 12, col * 7.6, 0.035, env={"a": 0.05, "d": 0.3, "s": 0.6, "r": 0.2}), t0)
        if "bateria" in camadas:
            for s in range(8):
                t = t0 + s * col
                if s in (0, 4) or (s == 5 and c % 2):
                    poe(bumbo(), t)
                if s in (2, 6):
                    poe(caixa(), t)
                poe(chimbal(0.1 if s % 2 else 0.14, aberto=(s == 7 and c % 4 == 3)), t, pan=0.2)
            if c % 8 == 7:  # virada no fim da frase
                for s in range(4):
                    poe(caixa(0.3 + 0.08 * s), t0 + (6 + s * 0.5) * col)
        if "chimbal" in camadas:
            for s in range(8):
                poe(chimbal(0.08), t0 + s * col, pan=0.2)
            poe(bumbo(0.6), t0)
        if "melodia" in camadas and peca["melodia"]:
            frase = peca["melodia"][k % len(peca["melodia"])]
            for s, m in enumerate(frase):
                if m is None or m == "-":
                    continue
                segura = 1
                while s + segura < 8 and frase[s + segura] == "-":
                    segura += 1
                staccato = "meme" in camadas
                d = col * segura * (0.55 if staccato else 0.92)
                x = nota("quadrada", m, d, 0.16, duty=0.25, vib=0.0 if staccato else 0.5, env={"a": 0.004, "d": 0.08, "s": 0.7, "r": 0.05})
                x += nota("quadrada", m + 12, d, 0.04, duty=0.5, env={"a": 0.004, "d": 0.05, "s": 0.4, "r": 0.03})  # brilho
                poe(x, t0 + s * col, pan=-0.1)
                eco = nota("quadrada", m, d, 0.05, duty=0.25)  # eco à direita, típico de trilha de jogo
                poe(eco, t0 + s * col + col * 0.75, pan=0.6)
    return out[:n]


def fanfarra(vol=0.22):
    """Ta-ra-ra-RAAAM final (metais de MIDI)."""
    col = 0.13
    notas = [(G4, 1), (C5, 1), (E5, 1), (G5, 5)]
    partes = []
    for m, d in notas:
        x = nota("serra", m, col * d, vol, env={"a": 0.01, "d": 0.1, "s": 0.8, "r": 0.06}) + nota("quadrada", m - 12, col * d, vol * 0.4, env={"a": 0.01, "d": 0.1, "s": 0.8, "r": 0.06})
        partes.append(x)
    return np.concatenate(partes)


def acorde_final(dur=2.6, vol=0.12):
    n = int(dur * SR)
    x = np.zeros(n)
    for m in (48, 60, 64, 67, 72, 76):
        x += nota("serra", m, dur, vol * 0.5, env={"a": 0.01, "d": 0.4, "s": 0.6, "r": 1.4})
        x += nota("quadrada", m, dur, vol * 0.25, duty=0.25, env={"a": 0.01, "d": 0.4, "s": 0.5, "r": 1.4})
    x[: len(bumbo())] += bumbo(1.0)
    c = caixa(0.6)
    x[: len(c)] += c
    return x


# ─── roteiros ────────────────────────────────────────────────────────────────────

def montar(estilo, cenas):
    fim = cenas[-1]["ini"] + cenas[-1]["dur"]
    mix = np.zeros((int((fim + 1) * SR), 2))

    def poe(x, t, vol=1.0, pan=0.0):
        if x.ndim == 1:
            x = np.stack([x * (1 - max(pan, 0)), x * (1 + min(pan, 0))], axis=1)
        i = int(t * SR)
        x = x[: len(mix) - i]
        mix[i:i + len(x)] += x * vol

    def trecho(ini, fimt, peca, bpm, camadas, offset=0, fade=0.03):
        x = secao(fimt - ini, peca, bpm, camadas, offset)
        k = int(fade * SR)
        if k and len(x) > 2 * k:
            x[:k] *= np.linspace(0, 1, k)[:, None]
            x[-k:] *= np.linspace(1, 0, k)[:, None]
        poe(x, ini)

    cartao = next(c for c in cenas if c["tipo"] == "fim")
    corpo = [c for c in cenas if c["tipo"] != "fim"]

    if estilo == "tour":
        poe(apito(), 0.05)
        trecho(0, cartao["ini"], TEMA, 140, {"melodia", "baixo", "arpejo", "bateria", "acordes"})
        for c in corpo[1:]:
            poe(whoosh(), max(0, c["ini"] - 0.18))
        for c in corpo:
            if c["tipo"] == "partida":
                poe(torcida(c["dur"], 0.25), c["ini"])
            if c["tipo"] == "mercado":
                poe(moeda(), c["ini"] + 1.0)
            if c["tipo"] == "virada":
                poe(torcida(2.5, 0.35, explosao=True), c["ini"] + 0.2)
    elif estilo == "partida":
        for c in corpo:
            t, d, tp = c["ini"], c["dur"], c["tipo"]
            if tp == "inicio":
                trecho(t, t + d, TENSO, 116, {"pulso", "chimbal"})
                poe(torcida(d, 0.15), t)
            elif tp == "golsofrido":
                poe(torcida(1.2, 0.3, explosao=True), t + 0.15)
                trecho(t, t + d, TENSO, 116, {"pulso", "chimbal", "acordes"}, offset=2)
            elif tp == "pressao":
                trecho(t, t + d, TENSO, 132, {"pulso", "bateria", "arpejo"})
                poe(torcida(d, 0.2), t)
            elif tp == "gol":
                poe(torcida(d + 0.5, 0.5, explosao=True), t)
                poe(fanfarra(0.18), t + 0.05)
                trecho(t + 1.0, t + d, TEMA, 140, {"melodia", "baixo", "arpejo", "bateria", "acordes"})
            elif tp == "tenso":
                trecho(t, t + d, TENSO, 128, {"pulso", "bateria", "acordes"})
                poe(torcida(d, 0.18), t)
            elif tp == "penalti":
                poe(apito(0.45), t + 0.1)
                poe(rufar(d - 0.3), t + 0.6)
                trecho(t, t + d, TENSO, 116, {"pulso"}, offset=3)
            elif tp == "defesa":
                poe(torcida(d + 0.3, 0.5, explosao=True), t)
                poe(fanfarra(0.2), t + 0.05)
                trecho(t + 1.0, t + d, TEMA, 140, {"melodia", "baixo", "arpejo", "bateria", "acordes"}, offset=4)
                poe(apito(0.35), t + d - 1.2)
                poe(apito(0.35), t + d - 0.75)
                poe(apito(0.9), t + d - 0.3)
    elif estilo == "meme":
        for c in corpo:
            t, d, tp = c["ini"], c["dur"], c["tipo"]
            if tp == "pov":
                trecho(t, t + d, MEME, 150, {"melodia", "baixo", "meme", "chimbal"})
            elif tp == "pede":
                poe(apito_subindo(), t + 0.05)
                trecho(t + 0.5, t + d, MEME, 150, {"baixo", "meme", "chimbal"}, offset=1)
            elif tp == "topam":
                poe(caixa_registradora(0.3), t)
                poe(torcida(1.2, 0.18, explosao=True), t + 0.2)
                trecho(t + 0.3, t + d, MEME, 150, {"melodia", "baixo", "meme", "bateria"}, offset=2)
            elif tp == "compras":
                trecho(t, t + d, MEME, 165, {"melodia", "baixo", "meme", "bateria", "arpejo"}, offset=4)
            elif tp == "fecha":
                poe(moeda(), t + 0.4)
                trecho(t, t + d, MEME, 165, {"melodia", "baixo", "meme", "bateria", "arpejo"}, offset=6)

    elif estilo == "anuncio":
        pausas = {"pergunta", "fracasso"}
        grupo = None
        for c in corpo + [None]:
            musica = c is not None and c["tipo"] not in pausas
            if musica and grupo is None:
                grupo = c["ini"]
            if not musica and grupo is not None:
                trecho(grupo, c["ini"] if c else cartao["ini"], TEMA, 150, {"melodia", "baixo", "arpejo", "bateria", "acordes"})
                grupo = None
        for c in corpo:
            t, d, tp = c["ini"], c["dur"], c["tipo"]
            if tp == "hit":
                poe(impacto(0.8), t)
            elif tp == "whoosh":
                poe(whoosh(0.3, 0.3), max(0, t - 0.15))
            elif tp == "gol":
                poe(impacto(0.7), t)
                poe(torcida(d + 0.6, 0.55, explosao=True), t + 0.05)
            elif tp == "grana":
                poe(whoosh(0.3, 0.25), max(0, t - 0.15))
                poe(caixa_registradora(0.35), t + 0.25)
            elif tp == "acesso":
                poe(impacto(0.8), t)
                poe(torcida(d + 0.5, 0.5, explosao=True), t + 0.05)
                poe(fanfarra(0.25), t + 0.1)
            elif tp == "pergunta":
                trecho(t, t + d, TEMA, 150, {"chimbal"})
                poe(subida(d, 0.3), t)
            elif tp == "fracasso":
                poe(impacto(0.6), t)
                poe(trombone_triste(0.35), t + 0.05)
    # cartão final: fanfarra + acorde
    t = cartao["ini"]
    poe(fanfarra(0.42), t)
    poe(acorde_final(min(3.0, cartao["dur"]), 0.24), t + 0.13 * 3)

    # mixagem: tira o DC, satura de leve e normaliza
    mix -= mix.mean(axis=0)
    mix = np.stack([passa_baixa(mix[:, 0], 9000), passa_baixa(mix[:, 1], 9000)], axis=1)  # tira a aspereza das ondas quadradas
    mix = np.tanh(mix * 1.1) / np.tanh(1.1)
    mix = mix[: int(fim * SR)]
    k = int(0.4 * SR)
    mix[-k:] *= np.linspace(1, 0, k)[:, None] ** 2
    pico = np.abs(mix).max() or 1
    return mix / pico * 0.89


def main():
    dados = json.load(open(sys.argv[1]))
    audio = montar(dados["estilo"], dados["cenas"])
    pcm = (audio * 32767).astype("<i2")
    with wave.open(sys.argv[2], "wb") as w:
        w.setnchannels(2)
        w.setsampwidth(2)
        w.setframerate(SR)
        w.writeframes(pcm.tobytes())


if __name__ == "__main__":
    main()
