$ErrorActionPreference='Stop'
Add-Type -AssemblyName System.Drawing
$root=(Resolve-Path festival-estacao).Path
$source=[IO.File]::ReadAllText((Join-Path $root 'Ficha.cs'))
# Render the shipping PrintPage handler on two in-memory pages, without physical hardware.
$source=$source.Replace('doc.PrintController=new StandardPrintController();','var preview=new PreviewPrintController(); doc.PrintController=preview;')
$source=$source.Replace('doc.Print();',@'
doc.Print();
var pages=preview.GetPreviewPageInfo();
if (pages.Length!=2) throw new Exception("Paginação inesperada.");
for (int i=0;i<pages.Length;i++) {
  var size=pages[i].PhysicalSize;
  using(var sheet=new Bitmap((int)Math.Round(size.Width*3.0),(int)Math.Round(size.Height*3.0))) {
    sheet.SetResolution(300f,300f);
    using(var ctx=Graphics.FromImage(sheet)) {ctx.Clear(Color.White);ctx.DrawImage(pages[i].Image,new Rectangle(0,0,sheet.Width,sheet.Height));}
    var rectangle=new Rectangle(0,0,sheet.Width,sheet.Height);
    using(var ticket=sheet.Clone(rectangle,sheet.PixelFormat)) ticket.Save(Path.Combine(pasta,"amostra-"+i+".png"),System.Drawing.Imaging.ImageFormat.Png);
  }
  pages[i].Image.Dispose();
}
'@)
Add-Type -TypeDefinition $source -ReferencedAssemblies 'System.Drawing.dll','System.dll'
$printer=@([Drawing.Printing.PrinterSettings]::InstalledPrinters | Where-Object {$_ -match 'PDF|XPS'})[0]
if(!$printer){throw 'Driver virtual ausente.'}
$nomes='Prato completo','Prato simples','Kikão','Salgado grande','Copo de salgados','Pipoca','Bolo de chocolate','Bolo simples','Pudim','Coca-Cola 1 L','Baré 1 L','Refrigerante 250 ml','Água 350 ml'
$icones='prato','prato_simples','kikao','salgado','copo_salgados','pipoca','chocolate','bolo_simples','pudim','coca','bare','refri','agua'
$units=for($i=0;$i -lt 13;$i++){[Etelvina.Unidade]::new($nomes[$i],$icones[$i])}
[Etelvina.Ficha]::Imprimir($printer,$root,'AMOSTRA0000000','03/12/2026 18:05:22',[Etelvina.Unidade[]]$units)
