using System;
using System.Drawing;
using System.Drawing.Drawing2D;
using System.Drawing.Printing;
using System.Drawing.Text;
using System.IO;
using System.Collections.Generic;

namespace Etelvina {
 public class Unidade {
    public string Nome;
    public string Icone;
    public Unidade(string nome, string icone) { Nome=nome; Icone=icone; }
 }
 public static class Ficha {
    const float W=93.3f, H=98.6f, Margem=3.8f, Cabecalho=13.0f;
    static readonly HashSet<string> Icones = new HashSet<string>(new[]{"prato","coca","bare","refri","agua","chocolate","laranja","pudim","kikao","pizza","pipoca","prato_simples","salgado","copo_salgados","bolo_simples"});
    public static void Imprimir(string impressora, string pasta, string codigo, string data, Unidade[] unidades) {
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
            PaperSize papel=null;
            foreach(PaperSize tamanho in doc.PrinterSettings.PaperSizes){
              if(Math.Abs(tamanho.Width*0.254f-W)<0.5f && Math.Abs(tamanho.Height*0.254f-H)<0.5f){papel=tamanho;break;}
            }
            if(papel==null) papel=new PaperSize("Ficha Etelvina 93,3 x 98,6 mm",(int)Math.Round(W/0.254),(int)Math.Round(H/0.254));
            doc.DefaultPageSettings.PaperSize=papel;
            doc.DefaultPageSettings.Landscape=false;
            doc.DefaultPageSettings.Color=false;
            foreach(PrinterResolution modo in doc.PrinterSettings.PrinterResolutions) {
              if(modo.Kind==PrinterResolutionKind.Draft){doc.DefaultPageSettings.PrinterResolution=modo;break;}
            }
            doc.DefaultPageSettings.Margins=new Margins(0,0,0,0);
            doc.OriginAtMargins=false;
            doc.PrintController=new StandardPrintController();
            doc.DocumentName="Festival "+codigo;
            int pagina=0, paginas=(unidades.Length+8)/9;
            doc.PrintPage+=delegate(object sender,PrintPageEventArgs e){
              if(Math.Abs(e.PageBounds.Width*0.254f-W)>0.6f || Math.Abs(e.PageBounds.Height*0.254f-H)>0.6f)
                throw new InvalidOperationException("O driver não aplicou o tamanho da ficha. Cadastre o papel personalizado de 93,3 × 98,6 mm nas preferências da Epson.");
              var g=e.Graphics;
              g.PageUnit=GraphicsUnit.Millimeter;
              g.TranslateTransform(-e.PageSettings.HardMarginX*0.254f,-e.PageSettings.HardMarginY*0.254f);
              g.InterpolationMode=InterpolationMode.NearestNeighbor;
              g.PixelOffsetMode=PixelOffsetMode.Half;
              g.TextRenderingHint=TextRenderingHint.SingleBitPerPixelGridFit;
              using(var borda=new Pen(Color.FromArgb(145,145,145),0.16f))
              using(var suave=new SolidBrush(Color.FromArgb(136,136,136)))
              using(var pequeno=new Font("Arial",6.3f))
              using(var mini=new Font("Arial",5.5f))
              using(var titulo=new Font("Arial",10,FontStyle.Bold))
              using(var centro=new StringFormat{Alignment=StringAlignment.Center,LineAlignment=StringAlignment.Center}){
                g.DrawString("Festival de Fim de Ano 2026",titulo,Brushes.Black,new RectangleF(Margem,Margem,W-2*Margem,4.8f),centro);
                g.DrawString(codigo+"   ·   "+data+"   ·   "+(pagina+1)+"/"+paginas,pequeno,suave,new RectangleF(Margem,Margem+5.1f,W-2*Margem,4.2f),centro);
                float top=Cabecalho, ch=(H-Margem-top)/3f;
                float cw=Math.Min(ch,(W-2*Margem)/3f), esquerda=(W-3*cw)/2;
                for(int n=0;n<9 && pagina*9+n<unidades.Length;n++){
                  int idx=pagina*9+n; var u=unidades[idx];float x=esquerda+(n%3)*cw,y=top+(n/3)*ch;
                  g.DrawRectangle(borda,x,y,cw,ch);
                  float lim=10.6f;
                  var img=imagens[u.Icone]; float scale=Math.Min((cw-4)/img.Width,lim/img.Height);
                  float iw=img.Width*scale,ih=img.Height*scale;
                  g.DrawImage(img,new RectangleF(x+(cw-iw)/2,y+1+(lim-ih)/2,iw,ih));
                  RectangleF label=new RectangleF(x+0.8f,y+11.6f,cw-1.6f,ch-15.3f);
                  float tamanhoNome=9.2f;
                  while(tamanhoNome>6.4f){
                    using(var candidato=new Font("Arial",tamanhoNome,FontStyle.Bold)){
                      int caracteres,linhas;
                      g.MeasureString(u.Nome,candidato,label.Size,centro,out caracteres,out linhas);
                      if(caracteres==u.Nome.Length)break;
                    }
                    tamanhoNome-=0.4f;
                  }
                  using(var fonteNome=new Font("Arial",tamanhoNome,FontStyle.Bold))
                    g.DrawString(u.Nome,fonteNome,Brushes.Black,label,centro);
                  g.DrawString(codigo+"-"+(idx+1).ToString("000"),mini,suave,new RectangleF(x+0.4f,y+ch-3.6f,cw-0.8f,3.1f),centro);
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
