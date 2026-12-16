"""Natural Earth 5.1.x (public domain) -> a pack of independently gzipped vector layers.
python buildAtlas.py */ne_10m_admin_1_states_provinces.shp */ne_50m_admin_0_countries.shp
"""
import base64, collections, gzip, json, math, re, sys, unicodedata
from pathlib import Path
import shapefile, shapely as S
from shapely.geometry import shape,Polygon,MultiPolygon

def poly(g):
 if g.geom_type=='Polygon': return [g] if not g.is_empty else []
 return [p for a in getattr(g,'geoms',[]) for p in poly(a)]

def clean(g):
 p=poly(g if g.is_valid else S.make_valid(g))
 return S.union_all(p) if len(p)>1 else p[0]

def label(s):
 return ' '.join(unicodedata.normalize('NFC',s or '').strip().split())

def compress(obj):
 return base64.b64encode(gzip.compress(json.dumps(obj,ensure_ascii=False,separators=(',',':')).encode(),9,mtime=0)).decode()

def simplify(parts,tol):
 try:
  return S.coverage_simplify(parts,tol)
 except S.GEOSException:
  return [p.simplify(tol,preserve_topology=True) for p in parts]

def pack(rows,tol):
 paths=[]
 features=simplify([r[-1] for r in rows],tol)
 for r,feat in zip(rows,features):
  polygons=[]
  for area in sorted(poly(feat),key=lambda k:-k.area):
   if polygons and area.area<tol*tol*1.8: continue
   for ring in [area.exterior,*area.interiors]:
    v=[];x=y=0
    for px,py in list(ring.coords)[:-1]:
     a,b=round(px*10000),round(py*10000)
     if a!=x or b!=y or not v:v.extend([a-x,b-y])
     x,y=a,b
    if len(v)>=6:polygons.append(v)
  if polygons: paths.append([*r[:-1],polygons])
 return paths

def build(admin,political):
 countries={}
 for r,g in ((sr.record,sr.shape) for sr in shapefile.Reader(political).iterShapeRecords()):
  key=r.ISO_A3 if re.fullmatch('[A-Z]{3}',r.ISO_A3) else r.ADM0_A3
  if not re.fullmatch('[A-Z]{3}',key): continue
  countries[key]=[key,label(r.NAME_PT or r.NAME),label(r.NAME_EN or r.NAME),label(r.CONTINENT),clean(shape(g.__geo_interface__))]
 names={r[0]:r[1:3] for r in countries.values()}
 lookup=collections.defaultdict(dict)
 for sr in shapefile.Reader(admin).iterShapeRecords():
  r=sr.record
  if not r.name or not re.fullmatch('[A-Z]{3}',r.adm0_a3):continue
  k=r.adm0_a3
  names.setdefault(k,[r.admin,r.admin])
  code=r.iso_3166_2
  if code.endswith('~') or not re.fullmatch('[A-Z]{2}-[A-Z0-9]{1,4}',code):
   code=r.adm1_code
  places=lookup[k]
  g=clean(shape(sr.shape.__geo_interface__))
  if code in places:
   places[code][-1]=S.union_all([places[code][-1],g])
   continue
  places[code]=[code,label(r.name_pt or r.name_en or r.name),label(r.name_en or r.name),label(r.type_en or r.type),g]
 data={}
 counts={}
 for k,places in sorted(lookup.items()):
  rows=list(places.values())
  if len(rows)<2:continue
  # Where valid ISO 3166-2 units cover the territory, omit tiny unsuffixed dependencies and statistical extras.
  land=sum(r[-1].area for r in rows)
  coded=[r for r in rows if re.fullmatch('[A-Z]{2}-[A-Z0-9]{1,4}',r[0])]
  if len(coded)>1 and sum(r[-1].area for r in coded)>=land*.999:rows=coded
  rows.sort(key=lambda r:r[0])
  layer=pack(rows,max(.0005,min(.075,math.sqrt(land)/390)))
  if len(layer)<2:continue
  data[k]=compress(layer);counts[k]=len(layer)
 data['WORLD']=compress(pack(list(countries.values()),.095))
 return data,names,counts

if __name__=='__main__':
 data,names,counts=build(*sys.argv[1:])
 print(len(counts),sum(counts.values()),counts.get('AUS'),sum(map(len,data.values())),len(data['WORLD']))
 with open('atlasPack.ts','w') as out:
  out.write('// Natural Earth. Generated with tools/inteligence/buildAtlas.py\nexport const layerData:Record<string,string>='+json.dumps(data,separators=(',',':'))+'\n')
  out.write('export const catalog:Record<string,string[]>='+json.dumps(names,separators=(',',':'))+'\n')
  out.write('export const totals:Record<string,number>='+json.dumps(counts,separators=(',',':'))+'\n')
