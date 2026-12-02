$ErrorActionPreference='Stop'
Add-Type -AssemblyName System.Drawing
$root=(Resolve-Path festival-estacao).Path
$source=[IO.File]::ReadAllText((Join-Path $root 'Ficha.cs'))
$source=$source.Replace('doc.PrintController=new StandardPrintController();','var preview=new PreviewPrintController(); doc.PrintController=preview;')
$source=$source.Replace('doc.Print();',@'
doc.Print();
var pages=preview.GetPreviewPageInfo();
if(pages.Length!=(unidades.Length+capacidade-1)/capacidade) throw new Exception("Paginação incorreta.");
for(int i=0;i<pages.Length;i++){
  var size=pages[i].PhysicalSize;
  double largura=size.Width*0.254, altura=size.Height*0.254;
  if(Math.Abs(largura-(tira?54:(modo=="nativo"?70:210)))>0.5 || Math.Abs(altura-(tira?295:98.6))>0.5)
      throw new Exception("Dimensão incorreta: "+largura+" x "+altura);
  using(var sheet=new Bitmap(size.Width*3,size.Height*3)){
    sheet.SetResolution(300,300);
    using(var ctx=Graphics.FromImage(sheet)){ctx.Clear(Color.White);ctx.DrawImage(pages[i].Image,new Rectangle(0,0,sheet.Width,sheet.Height));}
    int nw=(int)Math.Round((tira?54:70)/25.4*300);
    var rect=new Rectangle((sheet.Width-nw)/2,0,nw,sheet.Height);
    int xmin=sheet.Width, xmax=-1, ymin=sheet.Height, ymax=-1;
    for(int y=0;y<sheet.Height;y+=2)for(int x=0;x<sheet.Width;x+=2){
      if(sheet.GetPixel(x,y).R<210){xmin=Math.Min(xmin,x);xmax=Math.Max(xmax,x);ymin=Math.Min(ymin,y);ymax=Math.Max(ymax,y);}
    }
    if(xmin<rect.Left+20 || xmax>rect.Right-20 || ymin<15 || ymax>rect.Bottom-15 || xmax<xmin)
      throw new Exception("A tinta saiu da área da ficha: "+xmin+".."+xmax+"; centro "+rect);
    if(i==0 && (Math.Abs((xmin+xmax)/2.0-sheet.Width/2.0)>4 || xmax-xmin < (tira?535:720)))
      throw new Exception("Grade incompleta ou fora do centro.");
    if(tira){
       double ppm=300/25.4;
       int itens=Math.Min(7,unidades.Length-7*i);
       for(int row=0;row<=itens;row++){
           int cy=(int)Math.Round((7.5+row*40)*ppm);
           int encontrados=0;
           for(int y=cy-11;y<=cy+11;y++){
               int pontos=0;
               for(int x=rect.Left+45;x<=rect.Right-45;x+=2)if(sheet.GetPixel(x,y).R<210)pontos++;
               encontrados=Math.Max(encontrados,pontos);
           }
           if(encontrados<70){
               var picos=new List<int>();
               for(int y=0;y<sheet.Height;y++){
                   int pontos=0;
                   for(int x=rect.Left+45;x<=rect.Right-45;x+=3)if(sheet.GetPixel(x,y).R<210)pontos++;
                   if(pontos>65) picos.Add(y);
               }
               throw new Exception("Linha de corte ausente: "+row+"; posição "+cy+"; picos "+String.Join(",",picos));
           }
       }
       for(int row=0;row<7;row++){
           int ink=0;
           for(int y=(int)((7.5+row*40+1)*ppm);y<(7.5+row*40+37)*ppm;y+=3)
               for(int x=rect.Left+40;x<rect.Right-40;x+=3)if(sheet.GetPixel(x,y).R<180)ink++;
           if((ink>30)!=(row<itens)) throw new Exception("Conteúdo de unidade incorreto na posição "+row);
       }
    }
    var leitor=new ZXing.BarcodeReader();
    int inicio=i*capacidade;
    for(int n=0;n<capacidade && inicio+n<unidades.Length;n++){
        double ppm=300/25.4;
        double x=tira?0:3.8+(n%3)*20.8;
        double y=tira?7.5+n*40:13+(n/3)*(98.6-3.8-13)/3;
        var area=new Rectangle(rect.Left+(int)Math.Round(x*ppm),(int)Math.Round(y*ppm),(int)Math.Floor((tira?53:20.8)*ppm),(int)Math.Floor((tira?40:20.8)*ppm));
        using(var cupom=sheet.Clone(area,sheet.PixelFormat)){
            var lido=leitor.Decode(cupom);
            string esperado=codigo+"-"+(inicio+n+1).ToString("000");
            if(lido==null || lido.Text!=esperado) throw new Exception("QR ilegível ou incorreto: "+esperado+" ("+modo+")");
            Console.WriteLine("QR conferido "+modo+" "+esperado);
        }
    }
    using(var ticket=sheet.Clone(rect,sheet.PixelFormat)) ticket.Save(Path.Combine(pasta,"amostra-"+modo+"-"+codigo+"-"+i+".png"),System.Drawing.Imaging.ImageFormat.Png);
    Console.WriteLine("Papel virtual "+largura+" x "+altura+" mm; tinta na faixa central "+xmin+".."+xmax+" px.");
  }
  pages[i].Image.Dispose();
}
'@)
$dll=Join-Path $root 'zxing.dll'
[void][Reflection.Assembly]::Load([IO.File]::ReadAllBytes($dll))
Add-Type -TypeDefinition $source -ReferencedAssemblies 'System.Drawing.dll','System.dll',$dll
$printer=@([Drawing.Printing.PrinterSettings]::InstalledPrinters | Where-Object {$_ -match 'PDF|XPS'})[0]
if(!$printer){throw 'Driver virtual ausente.'}
$nomes='Prato completo','Prato simples','Kikão','Salgado grande','Copo de salgados','Pipoca','Bolo de chocolate','Bolo simples','Pudim','Coca-Cola 1 L','Baré 1 L','Refrigerante 250 ml','Água 350 ml'
$icones='prato','prato_simples','kikao','salgado','copo_salgados','pipoca','chocolate','bolo_simples','pudim','coca','bare','refri','agua'
$units=for($i=0;$i -lt 13;$i++){[Etelvina.Unidade]::new($nomes[$i],$icones[$i])}
$venda=@($units)
foreach($modo in 'nativo','central'){
 [Etelvina.Ficha]::Imprimir($printer,$root,'AMOSTRA0000000','03/12/2026 18:05:22',[Etelvina.Unidade[]]$units,$modo)
}
$calibrar='Esquerda 1','Centro 2','Direita 3','Copo de salgados','Bolo de chocolate','Refrigerante 250 ml','Esquerda 7','Centro 8','Direita 9'
$units=for($i=0;$i -lt 9;$i++){[Etelvina.Unidade]::new($calibrar[$i],$icones[$i])}
[Etelvina.Ficha]::Imprimir($printer,$root,'TESTE-SEM-VALOR','ALINHAMENTO',[Etelvina.Unidade[]]$units,'central')

foreach($q in 1,7,8,13){
 [Etelvina.Ficha]::Imprimir($printer,$root,('TESTE{0:D9}' -f $q),'03/12/2026 18:05:22',[Etelvina.Unidade[]]$venda[0..($q-1)],'tira')
}

$novos=@([Etelvina.Unidade]::new('Brigadeiro','brigadeiro'),[Etelvina.Unidade]::new('Refrigerante 2 L','refri_2l'),[Etelvina.Unidade]::new('Mini pizza','pizza'))
[Etelvina.Ficha]::Imprimir($printer,$root,'NOVOS-SEM-VALOR','03/12/2026 18:05:22',[Etelvina.Unidade[]]$novos,'tira')
