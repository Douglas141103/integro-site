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
    static readonly HashSet<string> Icones = new HashSet<string>(new[]{"prato","coca","bare","refri","agua","chocolate","laranja","pudim","kikao","pizza","pipoca"});
    public static void Imprimir(string impressora, string pasta, string codigo, string data, Unidade[] unidades, bool a4) {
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
              if(a4?tamanho.Kind==PaperKind.A4:(Math.Abs(tamanho.Width*0.254f-W)<0.5f && Math.Abs(tamanho.Height*0.254f-H)<0.5f)){papel=tamanho;break;}
            }
            if(papel==null) papel=a4?new PaperSize("A4",827,1169):new PaperSize("Ficha Etelvina 93,3 x 98,6 mm",(int)Math.Round(W/0.254),(int)Math.Round(H/0.254));
            doc.DefaultPageSettings.PaperSize=papel;
            doc.DefaultPageSettings.Landscape=false;
            doc.DefaultPageSettings.Margins=new Margins(0,0,0,0);
            doc.OriginAtMargins=false;
            doc.PrintController=new StandardPrintController();
            doc.DocumentName="Festival "+codigo;
            int pagina=0, paginas=(unidades.Length+8)/9;
            doc.PrintPage+=delegate(object sender,PrintPageEventArgs e){
              if(!a4 && (Math.Abs(e.PageBounds.Width*0.254f-W)>1.0f || Math.Abs(e.PageBounds.Height*0.254f-H)>1.0f))
                throw new InvalidOperationException("O driver não aplicou o tamanho da ficha. Cadastre o papel personalizado no driver Epson ou use a opção A4.");
              var g=e.Graphics;
              g.PageUnit=GraphicsUnit.Millimeter;
              g.TranslateTransform(-e.PageSettings.HardMarginX*0.254f,-e.PageSettings.HardMarginY*0.254f);
              if(a4)g.TranslateTransform(7,7);
              g.InterpolationMode=InterpolationMode.HighQualityBicubic;
              g.TextRenderingHint=TextRenderingHint.AntiAliasGridFit;
              using(var borda=new Pen(Color.FromArgb(145,145,145),0.16f))
              using(var suave=new SolidBrush(Color.FromArgb(136,136,136)))
              using(var normal=new Font("Arial",8.0f,FontStyle.Bold))
              using(var pequeno=new Font("Arial",6.3f))
              using(var mini=new Font("Arial",5.5f))
              using(var titulo=new Font("Arial",10,FontStyle.Bold))
              using(var centro=new StringFormat{Alignment=StringAlignment.Center,LineAlignment=StringAlignment.Center}){
                if(a4)g.DrawRectangle(borda,0,0,W,H);
                g.DrawString("Festival de Fim de Ano 2026",titulo,Brushes.Black,new RectangleF(Margem,Margem,W-2*Margem,4.8f),centro);
                g.DrawString(codigo+"   ·   "+data+"   ·   "+(pagina+1)+"/"+paginas,pequeno,suave,new RectangleF(Margem,Margem+5.1f,W-2*Margem,4.2f),centro);
                float top=Margem+Cabecalho, cw=(W-2*Margem)/3f, ch=(H-Margem-top)/3f;
                for(int n=0;n<9 && pagina*9+n<unidades.Length;n++){
                  int idx=pagina*9+n; var u=unidades[idx];float x=Margem+(n%3)*cw,y=top+(n/3)*ch;
                  g.DrawRectangle(borda,x,y,cw,ch);
                  float lim=11.4f;
                  var img=imagens[u.Icone]; float scale=Math.Min((cw-4)/img.Width,lim/img.Height);
                  float iw=img.Width*scale,ih=img.Height*scale;
                  g.DrawImage(img,new RectangleF(x+(cw-iw)/2,y+1+(lim-ih)/2,iw,ih));
                  RectangleF label=new RectangleF(x+0.9f,y+12.4f,cw-1.8f,ch-16.1f);
                  using(var fit=new Font("Arial",u.Nome.Length>30?6.1f:7.4f,FontStyle.Bold))
                    g.DrawString(u.Nome,fit,Brushes.Black,label,centro);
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
