from pathlib import Path
import sys
from docx import Document
from docx.shared import Inches
from PIL import Image, ImageDraw
import fitz

out = Path(sys.argv[1] if len(sys.argv)>1 else '/tmp/easylang-doc-smoke')
out.mkdir(parents=True, exist_ok=True)
chart=out/'chart.png'
im=Image.new('RGB',(600,160),'white');d=ImageDraw.Draw(im)
d.rectangle((20,50,160,110),outline='black',width=3);d.text((40,70),'Browser',fill='black')
d.line((160,80,235,80),fill='black',width=3)
d.rectangle((235,50,365,110),outline='black',width=3);d.text((260,70),'API',fill='black')
d.line((365,80,440,80),fill='black',width=3)
d.rectangle((440,50,580,110),outline='black',width=3);d.text((465,70),'Database',fill='black')
im.save(chart)
doc=Document();doc.add_heading('EasyLang document tooling smoke test',0);doc.add_paragraph('Text and table render check.'); t=doc.add_table(rows=2,cols=2);t.cell(0,0).text='Tool';t.cell(0,1).text='Status';t.cell(1,0).text='DOCX';t.cell(1,1).text='Ready';doc.add_picture(str(chart),width=Inches(5.5));doc.save(out/'smoke.docx')
print(out/'smoke.docx')
