"""Prepare a tiny Android resource template from the project's own 2.2.2 release."""
import base64,json,sys,zipfile,struct
from pathlib import Path
with zipfile.ZipFile(sys.argv[1]) as z:
 b=z.read('AndroidManifest.xml')
 res=z.read('resources.arsc')
def u(pos):return struct.unpack_from('<I',b,pos)[0]
p=[]
for i in range(u(16)):
 o=8+u(28)+u(36+i*4)
 p.append(b[o+2:o+2+struct.unpack_from('<H',b,o)[0]*2].decode('utf-16le'))
assert p[25]=='br.com.institutointegro.inteligence' and p[38]=='.Inteligence'
assert res[92:].startswith(p[25].encode('utf-16le'))
# Remove the network permission and file provider, including their end tags.
p[38]='br.com.institutointegro.apps.LocalApp'
for k in (25,30,31,33,34,35,36):p[k]=''
p[26]='1.0.0'
tail=bytearray()
i=8+u(12)
while i<len(b):
 t,h,n=struct.unpack_from('<HHI',b,i)
 if t not in [258,259] or u(i+20) not in (30,34):
  if t==258 and u(i+20)==24:
   assert u(i+40)==0
   code=len(tail)+52
  tail+=b[i:i+n]
 i+=n
b64=lambda x:base64.b64encode(x).decode('ascii')
data=dict(pool=p,tail=b64(tail),code=code,resources=b64(res),dex=b64(Path(sys.argv[2]).read_bytes()))
Path(__file__).with_name('modelo.json').write_text(json.dumps(data,separators=(',',':')))
