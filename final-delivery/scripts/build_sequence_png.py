#!/usr/bin/env python3
"""Render a readable sequence diagram fallback with Pillow (Lucid sequence URL is the editable source)."""
from PIL import Image, ImageDraw, ImageFont
from pathlib import Path

OUT = Path(__file__).resolve().parents[1] / "diagrams" / "document-review-sequence.png"
W, H = 1800, 1320
img = Image.new("RGB", (W, H), "white")
d = ImageDraw.Draw(img)
font_path = "/System/Library/Fonts/Supplemental/Arial.ttf"
bold_path = "/System/Library/Fonts/Supplemental/Arial Bold.ttf"
f = ImageFont.truetype(font_path, 20)
fb = ImageFont.truetype(bold_path, 22)
fs = ImageFont.truetype(font_path, 17)
ft = ImageFont.truetype(bold_path, 30)

d.text((60, 35), "EasyLang — Document Review and Correction Sequence", font=ft, fill="#0F172A")
d.text((60, 78), "Lucid editable source: https://lucid.app/lucidchart/c03d6ac3-6764-4e30-b9eb-3c35b3fa5d76/edit", font=fs, fill="#475569")

parts = [
    ("Translator", 150, "#E8F7F1", "#1F7A5C"),
    ("React SPA", 430, "#EAF2FF", "#2F5597"),
    ("Spring Security", 710, "#FFF4E5", "#B26A00"),
    ("Progress / Review services", 990, "#F3EDFF", "#6B46C1"),
    ("Private Storage", 1270, "#FFF0F3", "#B4234A"),
    ("PostgreSQL", 1550, "#E8F0FE", "#1A73E8"),
]
top = 130
for name, x, fill, stroke in parts:
    w = 230 if name != "Progress / Review services" else 270
    d.rounded_rectangle((x - w // 2, top, x + w // 2, top + 52), 8, fill=fill, outline=stroke, width=2)
    tw = d.textlength(name, font=fb)
    d.text((x - tw / 2, top + 14), name, font=fb, fill="#0F172A")
    y = top + 52
    while y < H - 90:
        d.line((x, y, x, y + 8), fill="#94A3B8", width=2)
        y += 14

def arrow(y, x1, x2, label, color="#334155", dashed=False, note=None):
    d.line((x1, y, x2, y), fill=color, width=2)
    # arrow head
    direction = 1 if x2 > x1 else -1
    d.polygon([(x2, y), (x2 - 14 * direction, y - 7), (x2 - 14 * direction, y + 7)], fill=color)
    if dashed:
        # overwrite with white gaps to suggest a dashed line
        x = min(x1, x2) + 8
        while x < max(x1, x2) - 8:
            d.line((x, y, min(x + 10, max(x1, x2)), y), fill="white", width=3)
            x += 20
    tw = d.textlength(label, font=fs)
    d.rectangle((min(x1, x2) + 20, y - 30, min(x1, x2) + 20 + tw + 8, y - 6), fill="white")
    d.text((min(x1, x2) + 24, y - 30), label, font=fs, fill=color)
    if note:
        d.text((min(x1, x2) + 24, y + 6), note, font=fs, fill="#64748B")

# messages
arrow(215, 150, 430, "1. Finish + upload final PDF", "#1F7A5C")
arrow(260, 430, 710, "2. POST submission + CSRF", "#2F5597")
arrow(305, 710, 990, "3. authorized TRANSLATOR", "#B26A00")
arrow(350, 990, 1550, "4. lock activity; create Review cycle 1", "#6B46C1")
arrow(395, 990, 1270, "5. store immutable bytes + SHA-256", "#B4234A")
arrow(440, 990, 1550, "6. metadata; activity UNDER_CHECKING", "#6B46C1")
arrow(485, 990, 430, "7. 201 review", "#6B46C1", dashed=True)
arrow(530, 430, 150, "8. final receipt", "#2F5597", dashed=True)

d.line((60, 585, 1740, 585), fill="#CBD5E1", width=2)
d.text((60, 600), "Chief Editor review", font=fb, fill="#B4234A")
arrow(650, 150, 430, "9. open assigned queue", "#B4234A")
arrow(695, 430, 710, "10. GET review detail", "#2F5597")
arrow(740, 710, 990, "11. authorized recorded editor", "#B26A00")
arrow(785, 990, 1550, "12. read review + annotations", "#6B46C1")
arrow(830, 990, 430, "13. detail", "#6B46C1", dashed=True)
arrow(875, 430, 990, "14. save mark / comment", "#2F5597")
arrow(920, 990, 1550, "15. insert annotation", "#6B46C1")
arrow(965, 430, 990, "16. expected time + return with pages", "#2F5597")
arrow(1010, 990, 1550, "17. close cycle; activity CORRECTION_REQUIRED", "#6B46C1")
arrow(1055, 990, 150, "18. notify responsible translator", "#6B46C1", dashed=True)

d.text((60, 1100), "Correction and completion", font=fb, fill="#1F7A5C")
arrow(1140, 150, 990, "19. record rework pages/hours", "#1F7A5C")
arrow(1185, 430, 990, "20. upload corrected PDF", "#2F5597")
arrow(1230, 990, 1550, "21. cycle 2; cycle 1 remains immutable", "#6B46C1")

d.text((60, 1270), "Solid = request/command; dashed = response/notification. The editable Lucid sequence diagram is the canonical source; this PNG is a portable fallback.",
       font=fs, fill="#64748B")
img.save(OUT)
print("wrote", OUT)
