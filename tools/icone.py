"""Genera le icone di GTO Trainer: una fiche oro con una picche, su fondo verde tavolo.

Uso:  python tools/icone.py
Scrive i PNG in icone/ (192, 512, maskable-512, apple-touch-icon 180, favicon 32).
Serve Pillow (pip install pillow).
"""
import math
import os

from PIL import Image, ImageDraw, ImageFilter

CARTELLA = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "icone")

SFONDO = (14, 21, 18)        # #0e1512
VERDE = (31, 94, 59)         # #1f5e3b
VERDE_SCURO = (20, 64, 40)
ORO = (230, 184, 79)         # #e6b84f
ORO_CHIARO = (246, 214, 134)
ORO_SCURO = (176, 132, 44)
CREMA = (250, 240, 214)

SUPER = 4  # disegno grande e poi rimpicciolisco: bordi lisci


def fondo_verde(img, lato, angoli):
    """Fondo verde con una luce morbida al centro (come il panno sotto la lampada)."""
    d = ImageDraw.Draw(img)
    if angoli:
        d.rounded_rectangle([0, 0, lato - 1, lato - 1], radius=int(lato * 0.22), fill=VERDE_SCURO)
    else:
        d.rectangle([0, 0, lato, lato], fill=VERDE_SCURO)
    luce = Image.new("L", (lato, lato), 0)
    dl = ImageDraw.Draw(luce)
    r = int(lato * 0.48)
    c = lato // 2
    dl.ellipse([c - r, c - r - lato * 0.04, c + r, c + r - lato * 0.04], fill=255)
    luce = luce.filter(ImageFilter.GaussianBlur(lato * 0.12))
    chiaro = Image.new("RGBA", (lato, lato), VERDE + (255,))
    maschera = Image.new("L", (lato, lato), 0)
    if angoli:
        ImageDraw.Draw(maschera).rounded_rectangle([0, 0, lato - 1, lato - 1], radius=int(lato * 0.22), fill=255)
    else:
        maschera.paste(255, (0, 0, lato, lato))
    luce = Image.composite(luce, Image.new("L", (lato, lato), 0), maschera)
    img.paste(chiaro, (0, 0), luce)


def picche(d, cx, cy, h, colore):
    """Una picche alta h centrata in (cx, cy): cuore capovolto + gambo."""
    punti = []
    for i in range(400):
        t = 2 * math.pi * i / 400
        x = 16 * math.sin(t) ** 3
        y = 13 * math.cos(t) - 5 * math.cos(2 * t) - 2 * math.cos(3 * t) - math.cos(4 * t)
        # sullo schermo la y cresce verso il basso: (x, y) e' il cuore capovolto,
        # cioe' punta in alto (y=-17) e lobi in basso
        punti.append((x, y))
    # normalizzo l'altezza del cuore capovolto
    ys = [p[1] for p in punti]
    xs = [p[0] for p in punti]
    alto_cuore = max(ys) - min(ys)
    scala = (h * 0.78) / alto_cuore
    y0 = cy - h / 2 - min(ys) * scala
    forma = [(cx + x * scala, y0 + y * scala) for x, y in punti]
    d.polygon(forma, fill=colore)
    # gambo: trapezio che si allarga verso il basso
    base_cuore = y0 + max(ys) * scala
    largo_cuore = (max(xs) - min(xs)) * scala
    top = base_cuore - h * 0.20
    fondo = cy + h / 2
    d.polygon(
        [
            (cx - largo_cuore * 0.04, top),
            (cx + largo_cuore * 0.04, top),
            (cx + largo_cuore * 0.07, fondo - h * 0.10),
            (cx + largo_cuore * 0.24, fondo),
            (cx - largo_cuore * 0.24, fondo),
            (cx - largo_cuore * 0.07, fondo - h * 0.10),
        ],
        fill=colore,
    )


def fiche(img, cx, cy, r, dettagli=True):
    d = ImageDraw.Draw(img)
    # ombra
    ombra = Image.new("L", img.size, 0)
    ImageDraw.Draw(ombra).ellipse([cx - r, cy - r + r * 0.07, cx + r, cy + r + r * 0.07], fill=150)
    ombra = ombra.filter(ImageFilter.GaussianBlur(r * 0.08))
    img.paste(Image.new("RGBA", img.size, (0, 0, 0, 255)), (0, 0), ombra)
    d = ImageDraw.Draw(img)
    # disco oro
    d.ellipse([cx - r, cy - r, cx + r, cy + r], fill=ORO)
    # tacche sul bordo (6 rettangoli crema, come una fiche vera)
    if dettagli:
        for k in range(6):
            a = math.pi / 2 + k * math.pi / 3
            larg = 0.20  # mezza ampiezza angolare in radianti
            r_in = r * 0.80
            poli = []
            for s in range(13):
                aa = a - larg + 2 * larg * s / 12
                poli.append((cx + r * math.cos(aa), cy - r * math.sin(aa)))
            for s in range(13):
                aa = a + larg - 2 * larg * s / 12
                poli.append((cx + r_in * math.cos(aa), cy - r_in * math.sin(aa)))
            d.polygon(poli, fill=CREMA)
    # anello interno
    r2 = r * 0.74
    d.ellipse([cx - r2, cy - r2, cx + r2, cy + r2], fill=ORO_SCURO)
    r3 = r * 0.68
    d.ellipse([cx - r3, cy - r3, cx + r3, cy + r3], fill=ORO_CHIARO)
    r4 = r * 0.63
    d.ellipse([cx - r4, cy - r4, cx + r4, cy + r4], fill=ORO)
    # picche verde al centro
    picche(d, cx, cy + r * 0.01, r * 0.80, VERDE_SCURO)


def disegna(lato_finale, maskable=False, angoli=True):
    lato = lato_finale * SUPER
    img = Image.new("RGBA", (lato, lato), (0, 0, 0, 0))
    fondo_verde(img, lato, angoli=angoli and not maskable)
    # maskable: tutto dentro il cerchio sicuro (raggio 40%), quindi fiche piu' piccola
    raggio = lato * (0.33 if maskable else 0.40)
    fiche(img, lato / 2, lato / 2, raggio, dettagli=lato_finale >= 48)
    return img.resize((lato_finale, lato_finale), Image.LANCZOS)


def main():
    os.makedirs(CARTELLA, exist_ok=True)
    uscite = [
        ("icona-192.png", 192, False, True),
        ("icona-512.png", 512, False, True),
        ("icona-maskable-512.png", 512, True, False),
        ("apple-touch-icon.png", 180, False, False),  # iOS arrotonda da solo: niente angoli trasparenti
        ("favicon.png", 32, False, True),
    ]
    for nome, lato, mask, angoli in uscite:
        img = disegna(lato, maskable=mask, angoli=angoli)
        if not angoli or mask:
            img = img.convert("RGB")  # pieno, senza trasparenze
        img.save(os.path.join(CARTELLA, nome), optimize=True)
        print("scritto", nome)


if __name__ == "__main__":
    main()
