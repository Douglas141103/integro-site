"""Pack the portal's own layouts and pinned web dependencies into APK assets."""
from pathlib import Path
import concurrent.futures
import hashlib
import os
import re
import shutil
import subprocess
import sys

app = Path(__file__).resolve().parent
repo = app.parent.parent
target = Path(sys.argv[1])
files = ('logo-whatsapp.png assets/portal-ui.css assets/portal-ui.js integro-box/login-errors.mjs '
         'portal/index.html portal/login-form.mjs portal/app.js portal/styles.css portal/config.js '
         'portal/sala-reuniao.html portal/sala-reuniao.css portal/sala-reuniao.js portal/sala-pdf.js '
         'portal/sala-editor.js portal/relatorio-institucional.mjs portal/marca-relatorio.mjs '
         'portal/painel-capa.webp portal/painel.css portal/painel.js portal/painel-android.js').split()
for name in files:
    path = target / name
    path.parent.mkdir(parents=True, exist_ok=True)
    shutil.copyfile(repo / name, path)
shutil.copyfile(app / 'web/aplicativo.js', target / 'portal/aplicativo.js')
assets = {
    'supabase.js': ('@supabase/supabase-js@2.120.0/dist/umd/supabase.js', '41d8bb734a812c41b876a55beb410fe817b5f3910effa2c0cae5199efdd1e474'),
    'pdf.min.mjs': ('pdfjs-dist@5.6.205/build/pdf.min.mjs', '2221020ea508479dcc1221f36f2731656339230097c69ba1f78802832c0ad685'),
    'pdf.worker.min.mjs': ('pdfjs-dist@5.6.205/build/pdf.worker.min.mjs', '51a2fd1ea47f1a9b0814e65e0c336c739c54957795ee774e8f93cb81e8028dd1'),
    'inter.woff2': ('@fontsource-variable/inter@5.2.5/files/inter-latin-wght-normal.woff2','f052ee44c3728dfd23aba8a4567150bc314d23903026fbb6ad089422c2df56af'),
}
(target / 'vendor').mkdir(exist_ok=True)
def vendor(name):
    url, digest = assets[name]
    path = target / 'vendor' / name
    cache_dir = os.getenv('INTEGRO_WEB_VENDOR')
    if cache_dir and (Path(cache_dir)/name).is_file():
        shutil.copyfile(Path(cache_dir)/name, path)
    else:
        subprocess.run(['curl','-fsSL','--retry','3','https://cdn.jsdelivr.net/npm/'+url,'-o',str(path)],check=True)
    if hashlib.sha256(path.read_bytes()).hexdigest()!=digest:
        raise ValueError('Dependência diferente da versão verificada: '+name)
with concurrent.futures.ThreadPoolExecutor() as pool:
    list(pool.map(vendor, assets))
def replace(name, old, new):
    path = target / name
    s = path.read_text()
    if old not in s: raise ValueError('Integração do aplicativo precisa de revisão: '+name)
    path.write_text(s.replace(old,new))

login = target/'portal/index.html'
login.write_text(re.sub(r'<link[^>]+(?:fonts\.(?:googleapis|gstatic)\.com|manifest\.webmanifest|/assets/pwa/)[^>]*>|<script src="/pwa-install.js[^"]*"></script>', '', login.read_text()))
replace('portal/index.html','<script type="module"','<script src="/vendor/supabase.js"></script><script type="module"')
replace('portal/app.js',"import { createClient } from 'https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2/+esm';","const {createClient}=window.supabase;")
replace('portal/app.js',"return './dashboard.html';","return './sala-reuniao.html';")
replace('portal/sala-reuniao.html','https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2','/vendor/supabase.js')
replace('portal/sala-reuniao.html','href="./dashboard.html"','href="./sala-reuniao.html#inicio"')
replace('portal/sala-reuniao.html','<a class="back" href="./gestao-escolar.html">Voltar à Gestão</a>',
        '<div class="app-tools"><button type="button" id="app-avisos" class="back">Avisos</button><button type="button" id="app-sair" class="back">Sair</button></div>')
replace('portal/sala-reuniao.js','    const session=check(await db.auth.getSession()).session;',"""    $('app-sair').onclick=async()=>{
      if(!confirm('Sair desta conta no aplicativo?'))return;
      const {error}=await db.auth.signOut({scope:'local'});
      if(error){noticeFailure(error);return;}
      window.comandoPainel('sair');
    };
    const session=check(await db.auth.getSession()).session;""")
replace('portal/sala-pdf.js','https://cdn.jsdelivr.net/npm/pdfjs-dist@5.6.205/build/','/vendor/')
replace('portal/painel-android.js','Volte ao aplicativo para receber os avisos.','Os avisos deste Painel estão ativados.')
replace('portal/painel-android.js',"sessionStorage.removeItem(storage);await atualizar();texto.textContent=", "sessionStorage.removeItem(storage);window.comandoPainel('vinculado');await atualizar();texto.textContent=")
replace('portal/sala-reuniao.html','</head>','<script src="./aplicativo.js"></script></head>')
shared = target/'assets/portal-ui.js'
s = shared.read_text()
shared.write_text('\n'.join(line for line in s.splitlines() if 's.dataset.integroUpdates=' not in line and 'Todos os portais' not in line))
with (target/'portal/styles.css').open('a') as f:
    f.write("\n@font-face{font-family:Inter;src:url('/vendor/inter.woff2') format('woff2');font-style:normal;font-weight:100 900;font-display:swap}\n")
with (target/'portal/sala-reuniao.css').open('a') as f:
    f.write('\n.app-tools{display:flex;gap:.4rem}.app-tools button{background:transparent;color:inherit;padding:.45rem .55rem}\n')
