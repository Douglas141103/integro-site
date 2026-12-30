// Local screening only. The planner must identify a public study topic before search.
const fold26=(s:string)=>s.normalize('NFD').replace(/\p{M}/gu,'').toLowerCase().replace(/\s+/g,' ').trim()
export function readingRoute(b:any){
 if(!b||b.mode!=='chat'||b.file||b.photo||b.image||b.imageModeSelected||b.officeVersion||b.web==='off'||b.studio?.files?.length||b.studio?.project||!['','tutor','estudo22'].includes(b.studio?.mode||''))return false
 if(typeof b.question!=='string'||b.question.length>1600)return false
 const t=fold26(b.question).replace(/^(?:(?:por favor|agora|chat|intelligence|please)[, ]+)+/,'')
 if(t.length<2||!/\p{L}/u.test(t)||/@|https?:|www\.|\d{7}|\x60\x60\x60|[<>]{2}|\b(?:senha|cpf|telefone|matricula|dados pessoais|meus?|minhas?|nosso aluno|alun[oa] chamad[oa]|nome do aluno|sinto dor|estou sentindo|fui diagnosticad[oa]|password|my (?:son|daughter|school|account|symptoms)|mi (?:hijo|hija|cuenta)|mein(?:e|en)? (?:konto|kind)|anexo|anexad[oa]|(?:este|esse|deste|desse|neste|nesse) (?:arquivo|texto|documento|trecho)|texto (?:abaixo|acima|enviado)|(?:com base n[oa]|a partir d[oa]|segundo o) texto)\b|\b(?:token|rg|chave|api_key)\s*[:=]/u.test(t))return false
 if(/\b(?:offline|sem fontes|sem internet|sem web|sem pesquisa\w*|sem busca|sem usar a internet|nao (?:pesquise|busque|consulte|acesse|navegue|procure|use (?:a )?(?:internet|web|rede|pesquisa|fontes))|without (?:the )?(?:internet|web|search)|no web|do not (?:search|browse)|sin internet|ohne internet)\b/.test(t))return false
 if(/^(?:oi+|ola|bom dia|boa (?:tarde|noite)|tudo bem|obrigad[oa]|valeu|sim|nao|ok+|entendi|certo|beleza|perfeito|legal|tchau|ajuda|teste|ola chat|hi|hello|thanks|hola|gracias|hallo|danke)[!?. ,]*$/.test(t))return false
 if(/^(?:continue|aprofunde|prossiga|detalhe|explique melhor|fale mais|e (?:a|o|as|os))[\s!?.]*$/.test(t))return !!b.continueReading
 if(/\b(?:em|para|como|formato|gerar|baixar|salvar|exportar) (?:um |uma )?(?:pdf|docx?|xlsx?|pptx?|word|slides?|planilha|arquivo)\b|\b(?:corrija|reescreva|traduza|transcreva|calcule|resolva|simplifique|prove que|passo a passo da conta|me ajude a escrever|baixar|quanto custa|que horas|qual a previsao|translate|solve|calculate)\b/.test(t))return false
 if(/^(?:me )?(?:crie|gere|faca|desenhe|edite|monte|produza|envie|escreva|elabore|prepare|quero|preciso|mostre|me de|mande|transforme|create|draw|write|generate)\b/.test(t)&&!/\b(?:explica\w*|esquemas?|diagramas?|fluxogramas?|aprender|entender|conhecer|saber|estudar|ensine|compreender|resumo|aula sobre|texto (?:didatico |explicativo )?sobre|leitura sobre|comparacao entre)\b/.test(t))return false
 if(/\b(?:o que e|como usar|como funciona|explique|como criar) (?:o |a )?(?:integro|intelligence|app|botao|isso|isto|essa resposta)\b/.test(t))return false
 if(b.studio?.mode==='estudo22'||b.studio?.mode==='tutor')return true
 if(/(?:^|\s)(?:expl\w*|aprofunde|detalhe|ensine|ensina|ensinar|estud\w*|entender|compreender|aprender|aula|conceito|resumo|significado|fale|conte|compare|por ?que|como|quem|quando|onde|qual|quais|o que|what|why|how|teach|que es|por que|como funciona|erklare|warum|wie|was ist)\b/.test(t))return true
 // A short topic may be a term, acronym or notation, regardless of subject.
 return t.length<=160&&t.split(' ').length<=20&&!/[{};=]/.test(t)&&!/^(?:\d+\s*[-+*/x÷×]\s*\d+|(?:imagem|foto|mapa|desenho|cartaz|logo) (?:de|da|do|das|dos) )/.test(t)
}
export function visualsAllowed(q:string){
 const t=fold26(q)
 return !/\b(?:apenas|so|somente|exclusivamente) (?:em |por |o )?texto\b|\b(?:sem|nao|nem|evite|dispenso|without|sin|ohne|keine?)\b[^.;?!]{0,55}\b(?:foto\w*|imagem|imagens|ilustra\w*|mapas?|desenh\w*|figuras?|recursos visuais|images?|pictures?|maps?|imagenes?|bilder|karten)\b|\bno (?:images?|pictures?|illustrations?|maps?|photos?|visuals?)\b|\b(?:uma (?:unica )?frase|em uma linha|resposta curta|breve|resuma em|em poucas palavras|text only|solo texto|nur text)\b/.test(t)
}
