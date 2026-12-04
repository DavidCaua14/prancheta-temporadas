"""
Trilha das propagandas: música original composta aqui em MIDI e tocada com o banco General MIDI FluidR3 (licença MIT),
o mesmo tipo de som dos jogos de PC dos anos 90. Por cima, poucos efeitos (vush nos cortes, torcida, caixa registradora).

Uso: python3 musica.py cenas.json saida.wav
cenas.json: {"cenas": [{"ini": s, "dur": s, "tipo": "hit|whoosh|gol|grana|acesso|pergunta|fracasso|fim"}, ...]}
Precisa de: fluidsynth, /usr/share/sounds/sf2/FluidR3_GM.sf2, python3 com numpy e mido.
"""
import json
import os
import subprocess
import sys
import tempfile
import wave

import mido
import numpy as np

import trilha as fx  # efeitos sonoros sintetizados (apito, torcida, caixa registradora, vush)

SR = 44100
SF2 = "/usr/share/sounds/sf2/FluidR3_GM.sf2"
TPB = 480  # ticks por semínima

# ─── composição ──────────────────────────────────────────────────────────────────
# Dó maior, I–vi–IV–V. Melodia em colcheias: None = pausa, "-" = segura a nota anterior.
_ = None
ACORDES = ["C", "Am", "F", "G", "C", "Am", "F", "G7"]
NOTAS_ACORDE = {"C": [48, 52, 55], "Am": [45, 48, 52], "F": [41, 45, 48], "G": [43, 47, 50], "G7": [43, 47, 50, 53]}
MELODIA = [
    [76, _, 79, _, 84, _, 79, 76], [81, "-", "-", 79, 76, _, 72, _],
    [77, _, 81, _, 84, _, 81, 77], [79, "-", "-", "-", 74, _, 79, _],
    [76, _, 79, _, 84, _, 88, _], [86, _, 84, _, 81, _, 79, _],
    [81, _, 84, _, 89, _, 88, 86], [86, "-", 83, "-", 79, "-", _, _],
]

# instrumentos General MIDI (programa, canal)
LEAD, LEAD2, PIANO, BAIXO, METAIS, TROMBONE = (80, 0), (56, 1), (4, 2), (33, 3), (61, 4), (57, 5)
BATERIA = 9
BUMBO, CAIXA, CHIMBAL, CHIMBAL_ABERTO, PRATO, PANDEIRO = 36, 38, 42, 46, 49, 54


def compor(cenas):
    """Monta o MIDI: groove contínuo até o cartão final, que cai no começo de um compasso, e fanfarra no final."""
    fim = next(c for c in cenas if c["tipo"] == "fim")
    t_fim = fim["ini"]
    compassos = max(4, round(t_fim * 132 / 60 / 4))
    bpm = compassos * 4 * 60 / t_fim  # andamento ajustado para o cartão final cair no compasso
    seg_por_tick = 60 / bpm / TPB
    colcheia = TPB // 2

    eventos = []  # (tick, mensagem)

    def poe(canal, nota, ini, dur, vel):
        eventos.append((ini, mido.Message("note_on", channel=canal, note=nota, velocity=vel)))
        eventos.append((ini + max(1, dur), mido.Message("note_off", channel=canal, note=nota, velocity=0)))

    def silencio(tick):  # dentro de uma cena de "fracasso" a banda para (só o trombone toca)
        s = tick * seg_por_tick
        return any(c["tipo"] == "fracasso" and c["ini"] <= s < c["ini"] + c["dur"] for c in cenas)

    for prog, canal in (LEAD, LEAD2, PIANO, BAIXO, METAIS, TROMBONE):
        eventos.append((0, mido.Message("program_change", channel=canal, program=prog)))
    for canal, vol, pan in ((0, 92, 56), (1, 50, 72), (2, 74, 40), (3, 108, 64), (4, 96, 64), (5, 110, 64), (9, 100, 64)):
        eventos.append((0, mido.Message("control_change", channel=canal, control=7, value=vol)))
        eventos.append((0, mido.Message("control_change", channel=canal, control=10, value=pan)))
        eventos.append((0, mido.Message("control_change", channel=canal, control=91, value=40)))  # reverb leve

    for b in range(compassos):
        t0 = b * 4 * TPB
        nome = ACORDES[b % 8]
        acorde = NOTAS_ACORDE[nome]
        raiz = acorde[0]
        # bateria (pop-rock anos 90, com pandeiro para dar balanço brasileiro)
        for s in range(8):
            t = t0 + s * colcheia
            if silencio(t):
                continue
            if s in (0, 4) or s == 5 and b % 2:
                poe(BATERIA, BUMBO, t, 60, 112)
            if s in (2, 6):
                poe(BATERIA, CAIXA, t, 60, 104)
            poe(BATERIA, CHIMBAL_ABERTO if s == 7 and b % 4 == 3 else CHIMBAL, t, 60, 84 if s % 2 == 0 else 62)
            poe(BATERIA, PANDEIRO, t + colcheia // 2, 40, 46)
        if b % 8 == 0 and not silencio(t0):
            poe(BATERIA, PRATO, t0, 200, 100)
        if b % 8 == 7:  # virada
            for k in range(4):
                tt = t0 + 6 * colcheia + k * colcheia // 2
                if not silencio(tt):
                    poe(BATERIA, CAIXA, tt, 40, 80 + k * 10)
        # baixo: tônica e oitava em colcheias
        for s in range(8):
            t = t0 + s * colcheia
            if not silencio(t):
                poe(BAIXO[1], raiz - 12 + (12 if s % 2 else 0), t, colcheia - 30, 100 if s % 2 == 0 else 84)
        # piano elétrico: acorde nos contratempos
        for s in (1, 3, 5, 7):
            t = t0 + s * colcheia
            if not silencio(t):
                for n in acorde:
                    poe(PIANO[1], n + 12, t, colcheia - 40, 70)
        # melodia (a partir do 2º compasso: o 1º é só a banda, deixa o gancho de texto respirar)
        if b >= 1:
            frase = MELODIA[b % 8]
            for s, n in enumerate(frase):
                if n is None or n == "-":
                    continue
                segura = 1
                while s + segura < 8 and frase[s + segura] == "-":
                    segura += 1
                t = t0 + s * colcheia
                if silencio(t):
                    continue
                d = segura * colcheia - 20
                poe(LEAD[1], n, t, d, 96)
                poe(LEAD2[1], n - 12, t, d, 70)  # trompete uma oitava abaixo engorda o som

    # efeitos musicais nas cenas
    for c in cenas:
        tick = int(c["ini"] / seg_por_tick)
        if c["tipo"] in ("gol", "acesso"):  # metais de comemoração
            for k, n in enumerate((72, 76, 79)):
                poe(METAIS[1], n, tick + k * colcheia // 2, colcheia * 3, 110)
        if c["tipo"] == "fracasso":  # wah-wah-wah-waaah
            for k, (n, d) in enumerate(((55, 1), (54, 1), (53, 1), (52, 3))):
                poe(TROMBONE[1], n, tick + k * TPB * 2 // 3, int(d * TPB * 2 // 3) - 20, 112)

    # cartão final: virada, prato e acorde de metais segurado
    tf = compassos * 4 * TPB
    poe(BATERIA, PRATO, tf, TPB * 4, 120)
    poe(BATERIA, BUMBO, tf, 60, 120)
    for k, n in enumerate((67, 72, 76)):
        poe(METAIS[1], n, tf - (3 - k) * colcheia // 2, colcheia // 2, 110)
    for n in (60, 64, 67, 72):
        poe(METAIS[1], n, tf, TPB * 5, 112)
    for n in (48, 60):
        poe(BAIXO[1], n - 12 if n == 48 else n - 24, tf, TPB * 5, 110)
    poe(LEAD[1], 84, tf, TPB * 5, 96)

    mid = mido.MidiFile(ticks_per_beat=TPB)
    trilha = mido.MidiTrack()
    mid.tracks.append(trilha)
    trilha.append(mido.MetaMessage("set_tempo", tempo=int(60_000_000 / bpm)))
    eventos.sort(key=lambda e: (e[0], e[1].type == "note_on"))
    agora = 0
    for tick, msg in eventos:
        trilha.append(msg.copy(time=tick - agora))
        agora = tick
    return mid


def ler_wav(caminho):
    with wave.open(caminho) as w:
        x = np.frombuffer(w.readframes(w.getnframes()), dtype="<i2").astype(np.float64) / 32768
        return x.reshape(-1, w.getnchannels())


def main():
    dados = json.load(open(sys.argv[1]))
    cenas = dados["cenas"]
    total = cenas[-1]["ini"] + cenas[-1]["dur"]
    with tempfile.TemporaryDirectory() as tmp:
        mid_path, wav_path = os.path.join(tmp, "m.mid"), os.path.join(tmp, "m.wav")
        compor(cenas).save(mid_path)
        subprocess.run(["fluidsynth", "-ni", "-q", "-g", "0.9", "-r", str(SR), "-F", wav_path, SF2, mid_path], check=True, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
        mus = ler_wav(wav_path)
    mix = np.zeros((int((total + 1) * SR), 2))
    mix[: min(len(mus), len(mix))] += mus[: len(mix)]

    def poe(x, t, vol=1.0):
        if x.ndim == 1:
            x = np.stack([x, x], axis=1)
        i = int(t * SR)
        x = x[: len(mix) - i]
        mix[i:i + len(x)] += x * vol

    for c in cenas:
        t, d, tp = c["ini"], c["dur"], c["tipo"]
        if tp in ("whoosh", "grana") and t > 0:
            poe(fx.whoosh(0.3, 0.12), t - 0.15)
        if tp == "gol" or tp == "acesso":
            poe(fx.torcida(min(d + 0.4, 2.2), 0.14, explosao=True), t + 0.05)
        if tp == "grana":
            poe(fx.caixa_registradora(0.16), t + 0.3)

    mix = mix[: int(total * SR)]
    k = int(0.6 * SR)
    mix[-k:] *= np.linspace(1, 0, k)[:, None] ** 1.5
    mix = np.tanh(mix * 1.2) / np.tanh(1.2)
    mix = mix / (np.abs(mix).max() or 1) * 0.89
    with wave.open(sys.argv[2], "wb") as w:
        w.setnchannels(2)
        w.setsampwidth(2)
        w.setframerate(SR)
        w.writeframes((mix * 32767).astype("<i2").tobytes())


if __name__ == "__main__":
    main()
