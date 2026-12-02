param([switch]$SomenteTeste,[switch]$Tira)
$ErrorActionPreference='Stop'
[Net.ServicePointManager]::SecurityProtocol=[Net.SecurityProtocolType]::Tls12
Add-Type -AssemblyName System.Drawing
$bibliotecaQr=Join-Path $PSScriptRoot 'zxing.dll'
[void][Reflection.Assembly]::Load([IO.File]::ReadAllBytes($bibliotecaQr))
Add-Type -Path (Join-Path $PSScriptRoot 'Ficha.cs') -ReferencedAssemblies 'System.Drawing.dll','System.dll',$bibliotecaQr
$config=Get-Content (Join-Path $PSScriptRoot 'conexao.json') -Raw -Encoding UTF8 | ConvertFrom-Json
$lista=@([Drawing.Printing.PrinterSettings]::InstalledPrinters | Sort-Object)
if(!$lista.Count){throw 'Instale a Epson L3250 no Windows primeiro.'}
Write-Host 'ESTAÇÃO DE IMPRESSÃO | FESTIVAL ETELVINA 2026'
for($i=0;$i -lt $lista.Count;$i++){Write-Host ('{0}  {1}' -f ($i+1),$lista[$i])}
[int]$num=Read-Host 'Número da Epson que receberá as fichas'
if($num -lt 1 -or $num -gt $lista.Count){throw 'Número de impressora inválido.'}
$nome=$lista[$num-1]
if($Tira){
  Write-Host 'Tira de 54 x 295 mm centralizada nas guias. A borda de 54 mm entra primeiro. Sete cupons de 40 mm por folha.'
  $modo='tira'
} else {
  Write-Host 'Ficha pré-cortada: 70 x 98,6 mm, no CENTRO das guias azuis. A borda de 70 mm entra primeiro.'
  $modo='automatico'
  $arquivoModo=Join-Path ([Environment]::GetFolderPath('LocalApplicationData')) 'Festival-Etelvina-2026'
  $perfilImpressora=Join-Path $arquivoModo ('alinhamento-'+[Convert]::ToBase64String([Text.Encoding]::UTF8.GetBytes($nome)).Replace('/','_').Replace('+','-')+'.txt')
  if(Test-Path -LiteralPath $perfilImpressora){
    $salvo=(Get-Content -LiteralPath $perfilImpressora -Raw).Trim()
    if($salvo -in 'nativo','central'){$modo=$salvo}
  }
}
function Imprimir-Teste([string]$modoTeste){
  $nomes=@('Esquerda 1','Centro 2','Direita 3','Copo de salgados','Bolo de chocolate','Refrigerante 250 ml','Esquerda 7','Centro 8','Direita 9')
  $figuras=@('prato','prato_simples','coca','copo_salgados','chocolate','refri','kikao','pudim','pipoca')
  if($Tira){
    $nomes=@('Prato completo','Kikão','Copo de salgados','Pipoca','Bolo de chocolate','Refrigerante 250 ml','Pudim')
    $figuras=@('prato','kikao','copo_salgados','pipoca','chocolate','refri','pudim')
  }
  $teste=for($i=0;$i -lt $nomes.Count;$i++){[Etelvina.Unidade]::new($nomes[$i],$figuras[$i])}
  [Etelvina.Ficha]::Imprimir($nome,$PSScriptRoot,'TESTE-SEM-VALOR','ALINHAMENTO',[Etelvina.Unidade[]]$teste,$modoTeste)
}
if($SomenteTeste -and $Tira){Imprimir-Teste $modo; Write-Host 'Meça 4 cm entre duas linhas tracejadas consecutivas.'; return}
if($SomenteTeste){
  while($true){
    Write-Host "Modo: $modo. Confira as três colunas e os quatro cantos na mesma ficha."
    $enviado=$false
    try {Imprimir-Teste $modo; $enviado=$true}
    catch {Write-Warning $_.Exception.GetBaseException().Message}
    $r=Read-Host 'Se saiu certo, pressione Enter. Para testar outra referência, C = faixa central, N = ficha nativa, S = sair'
    if([string]::IsNullOrWhiteSpace($r)){
      if(!$enviado){Write-Host 'Selecione C ou N para testar outro modo, ou S para sair.';continue}
      [void][IO.Directory]::CreateDirectory($arquivoModo)
      [IO.File]::WriteAllText($perfilImpressora,$modo)
      Write-Host 'Alinhamento salvo para esta impressora. Abra Abrir-estacao.cmd para atender o caixa.'
      break
    }
    if($r -eq 'C'){$modo='central'} elseif($r -eq 'N'){$modo='nativo'} else{break}
  }
  return
}
function Enviar-Rpc([string]$acao,$dados) {
  $body=@{p_chave=$chave;p_acao=$acao;p_dados=$dados} | ConvertTo-Json -Depth 7 -Compress
  Invoke-RestMethod -Uri $config.api -Method Post -Headers @{apikey=$config.key} -Body ([Text.Encoding]::UTF8.GetBytes($body)) -ContentType 'application/json; charset=utf-8' -TimeoutSec 18
}
$secure=Read-Host 'Código da estação de impressão' -AsSecureString
$ptr=[Runtime.InteropServices.Marshal]::SecureStringToBSTR($secure)
try {$chave=[Runtime.InteropServices.Marshal]::PtrToStringBSTR($ptr)}
finally {[Runtime.InteropServices.Marshal]::ZeroFreeBSTR($ptr)}
if((Enviar-Rpc 'entrar' @{}).perfil -ne 'impressora'){throw 'Utilize o código exclusivo da estação.'}
$tz=[TimeZoneInfo]::FindSystemTimeZoneById('SA Western Standard Time')
if((Read-Host 'Imprimir uma folha de TESTE? S/N') -match '^[Ss]'){
  Imprimir-Teste $modo
}
Write-Host "Estação ligada em $nome. Mantenha esta janela aberta. Ctrl+C para encerrar."
while($true){
 try{
   $job=Enviar-Rpc 'buscar' @{icones='cardapio16'}
   if($null -eq $job -or !$job.id){Start-Sleep -Seconds 4;continue}
   $estado='enviada'
   $detalhe='Aceita pelo spooler do Windows.'
   try{
     $unidades=@(foreach($item in $job.itens){
       for($i=0;$i -lt [int]$item.qtd;$i++){[Etelvina.Unidade]::new($item.nome,$item.icone)}
     })
     $instante=[DateTimeOffset]::Parse($job.data,[Globalization.CultureInfo]::InvariantCulture)
     $local=[TimeZoneInfo]::ConvertTime($instante,$tz).ToString('dd/MM/yyyy HH:mm:ss')
     [Etelvina.Ficha]::Imprimir($nome,$PSScriptRoot,$job.codigo,$local,[Etelvina.Unidade[]]$unidades,$modo)
   }catch{$estado='conferir';$detalhe=$_.Exception.Message;Write-Warning $detalhe}
   $ack=@{id=$job.id;trabalho=$job.trabalho;estado=$estado;detalhe=$detalhe}
   # Repetir somente a confirmação da fila, nunca o envio de papel.
   $confirmado=$false
   for($i=0;$i -lt 5;$i++){
      try{$confirmado=Enviar-Rpc 'confirmar' $ack;break}catch{Start-Sleep -Seconds 3}
   }
   if(!$confirmado){Write-Warning "Conferir manualmente a ficha $($job.codigo) no painel."}
   Write-Host "$($job.codigo) | $estado"
 }catch{Write-Warning ('Falha de conexão com a fila. Nova tentativa em 8 segundos. '+$_.Exception.Message);Start-Sleep -Seconds 8}
}
