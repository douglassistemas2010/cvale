"""
Gera os ícones do app "Minhas Atividades" (instalação como app no Windows / PWA).

Desenho: quadrado de cantos arredondados (estilo iOS) com degradê C.Vale (marinho → azul → ciano),
reflexo de vidro no topo e o raio âmbar que já é o símbolo do app (favicon.svg / cabeçalho).

Saídas (nesta pasta):
  icon-192.png, icon-512.png          → manifesto (ícone normal, fundo transparente fora dos cantos)
  icon-maskable-512.png               → manifesto "maskable" (sangra até a borda; raio na zona segura)
  apple-touch-icon.png (180)          → atalho em iPhone/iPad
  minhas-atividades.ico (16 a 256)    → atalho do Windows (Área de Trabalho / Menu Iniciar)

Uso: python gerar_icones.py   (requer Pillow)
"""
from pathlib import Path

from PIL import Image, ImageDraw, ImageFilter

PASTA = Path(__file__).resolve().parent
BASE = 1024  # desenha grande e reduz (antisserrilhado)

# Paleta C.Vale
MARINHO = (0, 41, 74)
AZUL = (10, 111, 181)
CIANO = (0, 169, 220)
AMBAR_CLARO = (253, 230, 138)
AMBAR = (245, 158, 11)

# Raio (mesmos pontos do favicon.svg, grade 24×24)
RAIO_24 = [(13, 2), (3, 14), (12, 14), (11, 22), (21, 10), (12, 10)]


def degrade_diagonal(tamanho, cores):
    """Degradê do canto superior esquerdo ao inferior direito passando pelas cores dadas."""
    img = Image.new("RGB", (tamanho, tamanho))
    px = img.load()
    n = len(cores) - 1
    for y in range(tamanho):
        for x in range(tamanho):
            t = (x + y) / (2 * (tamanho - 1))
            i = min(int(t * n), n - 1)
            f = t * n - i
            a, b = cores[i], cores[i + 1]
            px[x, y] = tuple(round(a[k] + (b[k] - a[k]) * f) for k in range(3))
    return img


def raio(escala, deslocamento):
    return [(deslocamento[0] + x * escala, deslocamento[1] + y * escala) for x, y in RAIO_24]


def desenhar(maskable=False):
    fundo = degrade_diagonal(BASE, [MARINHO, AZUL, CIANO]).convert("RGBA")

    # reflexo de vidro: elipse branca suave cobrindo o topo
    brilho = Image.new("RGBA", (BASE, BASE), (0, 0, 0, 0))
    ImageDraw.Draw(brilho).ellipse((-BASE * 0.3, -BASE * 0.7, BASE * 1.3, BASE * 0.44), fill=(255, 255, 255, 40))
    fundo = Image.alpha_composite(fundo, brilho.filter(ImageFilter.GaussianBlur(BASE * 0.07)))

    # raio: no maskable fica menor (zona segura = 80% central)
    escala = BASE * (0.026 if maskable else 0.031)
    largura = 18 * escala  # o raio ocupa x 3..21 e y 2..22 na grade
    altura = 20 * escala
    desl = ((BASE - largura) / 2 - 3 * escala, (BASE - altura) / 2 - 2 * escala)
    pontos = raio(escala, desl)

    # brilho âmbar atrás do raio
    halo = Image.new("RGBA", (BASE, BASE), (0, 0, 0, 0))
    ImageDraw.Draw(halo).polygon(pontos, fill=AMBAR + (200,))
    fundo = Image.alpha_composite(fundo, halo.filter(ImageFilter.GaussianBlur(BASE * 0.045)))

    # raio com degradê vertical âmbar
    mascara_raio = Image.new("L", (BASE, BASE), 0)
    ImageDraw.Draw(mascara_raio).polygon(pontos, fill=255)
    tinta = Image.new("RGBA", (BASE, BASE))
    pt = tinta.load()
    for y in range(BASE):
        f = y / (BASE - 1)
        cor = tuple(round(AMBAR_CLARO[k] + (AMBAR[k] - AMBAR_CLARO[k]) * f) for k in range(3)) + (255,)
        for x in range(BASE):
            pt[x, y] = cor
    fundo.paste(tinta, (0, 0), mascara_raio)

    if maskable:
        return fundo

    # cantos arredondados (≈ ícone do iOS) com fundo transparente fora deles
    mascara = Image.new("L", (BASE, BASE), 0)
    ImageDraw.Draw(mascara).rounded_rectangle((0, 0, BASE - 1, BASE - 1), radius=round(BASE * 0.225), fill=255)
    final = Image.new("RGBA", (BASE, BASE), (0, 0, 0, 0))
    final.paste(fundo, (0, 0), mascara)
    return final


def main():
    normal = desenhar()
    maskable = desenhar(maskable=True)
    for lado in (192, 512):
        normal.resize((lado, lado), Image.LANCZOS).save(PASTA / f"icon-{lado}.png", optimize=True)
    maskable.resize((512, 512), Image.LANCZOS).save(PASTA / "icon-maskable-512.png", optimize=True)
    maskable.resize((180, 180), Image.LANCZOS).convert("RGB").save(PASTA / "apple-touch-icon.png", optimize=True)
    normal.save(PASTA / "minhas-atividades.ico", sizes=[(16, 16), (24, 24), (32, 32), (48, 48), (64, 64), (128, 128), (256, 256)])
    print("Ícones gerados em", PASTA)


if __name__ == "__main__":
    main()
