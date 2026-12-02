import json, urllib.request as req, urllib.error
root='https://www.institutointegro.com.br/festival-etelvina-2026/'
page=req.urlopen(root,timeout=25).read().decode()
assert 'Sabores do Festival' in page
config=json.loads(req.urlopen(root+'config.js',timeout=25).read().decode().split('=',1)[1].strip().rstrip(';'))
origin='https://www.institutointegro.com.br'
data=json.dumps(dict(p_chave='invalido-teste-de-integracao',p_acao='entrar',p_dados={})).encode()
headers={'apikey':config['key'],'Content-Type':'application/json','Origin':origin}
try:
 req.urlopen(req.Request(config['api'],data=data,headers=headers),timeout=25)
 raise AssertionError('A API aceitou um código incorreto.')
except urllib.error.HTTPError as err:
 body=json.load(err)
 assert body['code']=='42501' and 'Código de acesso inválido' in body['message'],(err.code,body)
 assert err.headers.get('Access-Control-Allow-Origin') in ('*',origin)
print('Página publicada, API do evento e bloqueio de código inválido verificados.')
