$ErrorActionPreference='Stop'
[Net.ServicePointManager]::SecurityProtocol=[Net.SecurityProtocolType]::Tls12
Add-Type -AssemblyName System.Drawing
Add-Type -Path (Join-Path $PSScriptRoot 'Ficha.cs') -ReferencedAssemblies 'System.Drawing.dll','System.dll'
$config=Get-Content (Join-Path $PSScriptRoot 'conexao.json') -Raw -Encoding UTF8 | ConvertFrom-Json
$lista=@([Drawing.Printing.PrinterSettings]::InstalledPrinters | Sort-Object)
if(!$lista.Count){throw 'Instale a Epson L3250 no Windows primeiro.'}
Write-Host 'ESTAÇÃO DE IMPRESSÃO | FESTIVAL ETELVINA 2026'
for($i=0;$i -lt $lista.Count;$i++){Write-Host ('{0}  {1}' -f ($i+1),$lista[$i])}
[int]$num=Read-Host 'Número da Epson que receberá as fichas'
if($num -lt 1 -or $num -gt $lista.Count){throw 'Número de impressora inválido.'}
$nome=$lista[$num-1]
$papel=Read-Host 'Papel recortado 93,3 x 98,6 mm [Enter] ou digite A4 para imprimir e cortar depois'
if($papel -and $papel -ne 'A4'){throw 'Opção de papel inválida.'}
$a4=($papel -eq 'A4')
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
if((Read-Host 'Imprimir ficha de TESTE com nove unidades? S/N') -match '^[Ss]'){
  $nomes=@('Prato completo','Coca-Cola 1 L','Baré 1 L','Água 350 ml','Bolo de chocolate','Pudim','Kikão','Mini pizza','Pipoca')
  $figuras=@('prato','coca','bare','agua','chocolate','pudim','kikao','pizza','pipoca')
  $teste=for($i=0;$i -lt 9;$i++){[Etelvina.Unidade]::new($nomes[$i],$figuras[$i])}
  [Etelvina.Ficha]::Imprimir($nome,$PSScriptRoot,'TESTE-SEM-VALOR','AMOSTRA',[Etelvina.Unidade[]]$teste,$a4)
}
Write-Host "Estação ligada em $nome. Mantenha esta janela aberta. Ctrl+C para encerrar."
while($true){
 try{
   $job=Enviar-Rpc 'buscar' @{}
   if($null -eq $job -or !$job.id){Start-Sleep -Seconds 4;continue}
   $estado='enviada'
   $detalhe='Aceita pelo spooler do Windows.'
   try{
     $unidades=@(foreach($item in $job.itens){
       for($i=0;$i -lt [int]$item.qtd;$i++){[Etelvina.Unidade]::new($item.nome,$item.icone)}
     })
     $instante=[DateTimeOffset]::Parse($job.data,[Globalization.CultureInfo]::InvariantCulture)
     $local=[TimeZoneInfo]::ConvertTime($instante,$tz).ToString('dd/MM/yyyy HH:mm:ss')
     [Etelvina.Ficha]::Imprimir($nome,$PSScriptRoot,$job.codigo,$local,[Etelvina.Unidade[]]$unidades,$a4)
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
