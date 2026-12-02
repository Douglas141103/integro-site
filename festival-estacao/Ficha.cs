using System;
using System.Drawing;
using System.Drawing.Drawing2D;
using System.Drawing.Printing;
using System.Drawing.Text;
using System.IO;
using System.Runtime.InteropServices;
using System.Collections.Generic;

namespace Etelvina {
 public class Unidade {
    public string Nome;
    public string Icone;
    public Unidade(string nome, string icone) { Nome=nome; Icone=icone; }
 }
 public static class Ficha {
    const float W=70f, H=98.6f, LarguraFaixa=210f, Margem=3.8f, Cabecalho=13f;
    const float MmPorCentesimo=0.254f;
    [DllImport("gdi32.dll")]
    static extern int GetDeviceCaps(IntPtr hdc,int indice);

    static PaperSize EscolherPapel(PrinterSettings driver, string modo) {
        PaperSize ficha=null, faixa=null;
        foreach(PaperSize papel in driver.PaperSizes) {
            if(Math.Abs(papel.Height*MmPorCentesimo-H)>0.5f) continue;
            float largura=papel.Width*MmPorCentesimo;
            if(Math.Abs(largura-W)<0.5f) ficha=papel;
            if(Math.Abs(largura-LarguraFaixa)<0.5f) faixa=papel;
        }
        // Formulário de ficha registrado usa a origem nativa. A faixa de
        // compatibilidade tem a mesma altura da ficha e mantém o centro da bandeja.
        bool nativa=modo=="nativo" || (modo=="automatico" && ficha!=null);
        float w=nativa?W:LarguraFaixa;
        return (nativa?ficha:faixa) ?? new PaperSize(nativa?"Ficha Etelvina 70 x 98,6":"Faixa central Etelvina 210 x 98,6",
            (int)Math.Round(w/MmPorCentesimo),(int)Math.Round(H/MmPorCentesimo));
    }

    static void PosicionarFicha(PrintPageEventArgs e, bool previa) {
        var g=e.Graphics;
        float largura=e.PageBounds.Width*MmPorCentesimo, altura=e.PageBounds.Height*MmPorCentesimo;
        float margemX=e.PageSettings.HardMarginX*MmPorCentesimo, margemY=e.PageSettings.HardMarginY*MmPorCentesimo;
        // O DEVMODE pedido e a página efetiva do driver podem ser diferentes.
        // O DC de impressão informa papel e origem em pixels físicos.
        if(!previa) {
            IntPtr dc=g.GetHdc();
            try {
                const int TECHNOLOGY=2, DT_RASPRINTER=2, LOGPIXELSX=88, LOGPIXELSY=90;
                const int PHYSICALWIDTH=110, PHYSICALHEIGHT=111, PHYSICALOFFSETX=112, PHYSICALOFFSETY=113;
                if(GetDeviceCaps(dc,TECHNOLOGY)==DT_RASPRINTER) {
                    int dx=GetDeviceCaps(dc,LOGPIXELSX),dy=GetDeviceCaps(dc,LOGPIXELSY);
                    int px=GetDeviceCaps(dc,PHYSICALWIDTH),py=GetDeviceCaps(dc,PHYSICALHEIGHT);
                    if(dx>0 && dy>0 && px>0 && py>0) {
                        largura=px*25.4f/dx; altura=py*25.4f/dy;
                        margemX=GetDeviceCaps(dc,PHYSICALOFFSETX)*25.4f/dx;
                        margemY=GetDeviceCaps(dc,PHYSICALOFFSETY)*25.4f/dy;
                    }
                }
            } finally {g.ReleaseHdc(dc);}
        } else {
            // A metaimagem da prévia começa na borda física e usa o papel pedido.
            largura=e.PageSettings.PaperSize.Width*MmPorCentesimo;
            altura=e.PageSettings.PaperSize.Height*MmPorCentesimo;
            margemX=0; margemY=0;
        }
        if(largura<W-0.6f || Math.Abs(altura-H)>1f)
            throw new InvalidOperationException(String.Format("O driver aplicou {0:F1} x {1:F1} mm. Cadastre o formato 70 x 98,6 mm no driver Epson e selecione papel de saída igual ao documento, escala 100%.",largura,altura));
        g.PageUnit=GraphicsUnit.Millimeter;
        g.TranslateTransform((largura-W)/2f-margemX,-margemY);
    }
    static readonly HashSet<string> Icones = new HashSet<string>(new[]{"prato","coca","bare","refri","agua","chocolate","laranja","pudim","kikao","pizza","pipoca","prato_simples","salgado","copo_salgados","bolo_simples"});
    public static void Imprimir(string impressora, string pasta, string codigo, string data, Unidade[] unidades, string modo = "automatico") {
        if(unidades==null || unidades.Length<1 || unidades.Length>300) throw new ArgumentException("Quantidade de unidades inválida.");
        var imagens = new Dictionary<string,Image>();
        try {
          foreach(var unidade in unidades){
            if(!Icones.Contains(unidade.Icone)) throw new ArgumentException("Ícone não reconhecido.");
            if(!imagens.ContainsKey(unidade.Icone)) imagens.Add(unidade.Icone,Image.FromFile(Path.Combine(pasta,unidade.Icone+".png")));
          }
          using(var doc=new PrintDocument()){
            doc.PrinterSettings.PrinterName=impressora;
            if(!doc.PrinterSettings.IsValid) throw new InvalidOperationException("A impressora selecionada está indisponível.");
            doc.DefaultPageSettings.PaperSize=EscolherPapel(doc.PrinterSettings,modo);
            doc.DefaultPageSettings.Landscape=false;
            doc.DefaultPageSettings.Color=false;
            foreach(PrinterResolution resolucao in doc.PrinterSettings.PrinterResolutions) {
              if(resolucao.Kind==PrinterResolutionKind.Draft){doc.DefaultPageSettings.PrinterResolution=resolucao;break;}
            }
            doc.DefaultPageSettings.Margins=new Margins(0,0,0,0);
            doc.OriginAtMargins=false;
            doc.PrintController=new StandardPrintController();
            doc.DocumentName="Festival "+codigo;
            int pagina=0, paginas=(unidades.Length+8)/9;
            doc.PrintPage+=delegate(object sender,PrintPageEventArgs e){
              PosicionarFicha(e,doc.PrintController.IsPreview);
              var g=e.Graphics;
              g.InterpolationMode=InterpolationMode.NearestNeighbor;
              g.PixelOffsetMode=PixelOffsetMode.Half;
              g.TextRenderingHint=TextRenderingHint.SingleBitPerPixelGridFit;
              using(var borda=new Pen(Color.FromArgb(145,145,145),0.16f))
              using(var suave=new SolidBrush(Color.FromArgb(136,136,136)))
              using(var pequeno=new Font("Arial",6.3f))
              using(var mini=new Font("Consolas",4.8f))
              using(var titulo=new Font("Arial",10,FontStyle.Bold))
              using(var centro=new StringFormat{Alignment=StringAlignment.Center,LineAlignment=StringAlignment.Center}){
                g.DrawString("Festival de Fim de Ano 2026",titulo,Brushes.Black,new RectangleF(Margem,Margem,W-2*Margem,4.8f),centro);
                g.DrawString(codigo+"   ·   "+data+"   ·   "+(pagina+1)+"/"+paginas,pequeno,suave,new RectangleF(Margem,Margem+5.1f,W-2*Margem,4.2f),centro);
                float lado=(W-2*Margem)/3f;
                float passoY=(H-Margem-Cabecalho)/3f;
                for(int n=0;n<9 && pagina*9+n<unidades.Length;n++){
                  int idx=pagina*9+n; var u=unidades[idx];float x=Margem+(n%3)*lado,y=Cabecalho+(n/3)*passoY;
                  g.DrawRectangle(borda,x,y,lado,lado);
                  float lim=7.0f;
                  var img=imagens[u.Icone]; float scale=Math.Min((lado-2)/img.Width,lim/img.Height);
                  float iw=img.Width*scale,ih=img.Height*scale;
                  g.DrawImage(img,new RectangleF(x+(lado-iw)/2,y+0.6f+(lim-ih)/2,iw,ih));
                  RectangleF label=new RectangleF(x+0.4f,y+7.6f,lado-0.8f,lado-10.85f);
                  string nome=System.Text.RegularExpressions.Regex.Replace(u.Nome,@"\s+(?=\d+\s*(?:ml|l)\s*$)","\n",System.Text.RegularExpressions.RegexOptions.IgnoreCase);
                  string[] palavras=nome.Split(new[]{' ','\n'},StringSplitOptions.RemoveEmptyEntries);
                  float tamanhoNome=9.2f;
                  while(tamanhoNome>6.4f){
                    using(var candidato=new Font("Arial",tamanhoNome,FontStyle.Bold)){
                      int caracteres,linhas;
                      g.MeasureString(nome,candidato,label.Size,centro,out caracteres,out linhas);
                      bool cabe=caracteres==nome.Length;
                      foreach(string palavra in palavras)
                        if(g.MeasureString(palavra,candidato).Width>label.Width){cabe=false;break;}
                      if(cabe)break;
                    }
                    tamanhoNome-=0.4f;
                  }
                  using(var fonteNome=new Font("Arial",tamanhoNome,FontStyle.Bold))
                    g.DrawString(nome,fonteNome,Brushes.Black,label,centro);
                  g.DrawString(codigo+"-"+(idx+1).ToString("000"),mini,suave,new RectangleF(x+0.2f,y+lado-3.2f,lado-0.4f,3f),centro);
                }
              }
              pagina++; e.HasMorePages=pagina<paginas;
            };
            doc.Print();
          }
        } finally { foreach(var img in imagens.Values) img.Dispose(); }
    }
 }
}
