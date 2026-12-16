"""Build a small raster alphabet for the print engine from the installed DejaVu Sans fonts."""
import gzip,base64,json
from pathlib import Path
from PIL import ImageFont, Image, ImageDraw
all_letters={}
for name,kind in [('regular',''),('bold','-Bold')]:
 font=ImageFont.truetype('/usr/share/fonts/truetype/dejavu/DejaVuSans'+kind+'.ttf',44)
 letters={}
 for char in (''.join(chr(i) for i in range(32,127))+''.join(chr(i) for i in range(161,384))+'–—‘’“”'):
  a,b,c,d=font.getbbox(char,anchor='ls')
  im=Image.new('L',(c-a,d-b))
  ImageDraw.Draw(im).text((-a,-b),char,fill=255,font=font,anchor='ls')
  letters[char]=[a,b,c-a,d-b,round(font.getlength(char)),base64.b64encode(im.tobytes()).decode()]
 all_letters[name]=letters
out=base64.b64encode(gzip.compress(json.dumps(all_letters,separators=(',',':')).encode(),mtime=0)).decode()
Path('letters.ts').write_text("// Raster glyphs from DejaVu Sans. See THIRD_PARTY.txt.\nexport const glyphs='"+out+"'\n")
