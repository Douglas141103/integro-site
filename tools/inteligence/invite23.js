// Local intent detection only. Never execute code returned in a chat answer.
const plain=s=>String(s||'').slice(0,12000).toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g,'').replace(/\s+/g,' ').trim()
const product=/\b(?:app|aplicativo|aplicacao|sistema|ferramenta|programa|painel|simulador|calculadora|gerenciador|organizador|dashboard|plataforma|formulario)\b/
const request=/\b(?:crie|cria|criar|fa[cç]a|faz|fazer|monte|monta|montar|desenvolv[ae]|desenvolver|elabore|criasse|fizesse|desenvolvesse|construa|preciso|quero|queria|gostaria|seria possivel|da pra|pode|poderia|consegue|ajude|tem como|automatiz\w*)\b/
const goal=/\b(?:controle|controlar|registrar|gerir|gerenciar|organizar|lancar|acompanhar|calcular|monitorar|comparar|cadastrar|verificar|conferir|identificar|filtrar|detectar|triagem|automatizar|analisar|organizador|cadastro|gestao|acompanhamento|registro|verificacao|analise|calculo|monitoramento|planilha|checklist|tabela)\b/
const domain=/\b(?:estoques?|entradas?|saidas?|presenca|faltas?|frequencia|turmas?|alunos?|estudantes?|notas?|medias?|boletins?|mensalidades?|gastos?|receitas?|despesas?|pagamentos?|vendas?|financas?|contas?|caixa|clientes?|cadastros?|honorarios?|treinos?|consultas?|atendimentos?|reservas?|tarefas?|projetos?|horarios?|eventos?|agenda|produtos?|pedidos?|materiais|prazos?|livros?|emprestimos?|entregas?|funcionarios?|inscricoes|matriculas?|fichas?|orcamento|metas?|avaliacoes|disciplinas?|pedagogic[ao])\b/
const avoid=/\b(?:sem (?:um |o )?(?:app|aplicativo|sistema|programa)|nao (?:quero|faca|crie|desenvolva|preciso|monte|gere|ofereca)(?: \w+){0,5} (?:apps?|aplicativo|ferramenta|programa|sistema)|(?:so|somente|apenas) (?:o |a |um |uma )?(?:texto|codigo|html|explicacao|pdf|planilha|documento)|(?:codigo|html|texto) (?:apenas|somente)|nao (?:faca|crie|desenvolva|monte)|baixe|instalar|desinstalar|recomende|indique|pesquise|procure|encontre|corrija (?:este |esse |o )?codigo|depure|bug|erro de codigo|tutorial|passo a passo|exemplo de codigo|como programar|como (?:faco para )?(?:criar|desenvolver|programar) (?:um |uma )?(?:app|aplicativo|programa)|o que (?:e|significa)|significado|defina|qual (?:e )?(?:o )?melhor|escreva (?:um |uma )?(?:texto|redacao|convite|comunicado|mensagem|carta|conto|poema)|(?:plano de aula|atividade sobre|prova de|questoes sobre|crie uma imagem|faca uma imagem|gerar uma imagem))\b/
export function suggestion(q,answer=''){
 const s=plain(q),a=plain(answer)
 if(!s||avoid.test(s)||/\b(?:quero entender|gostaria de entender|quero saber o que|(?:me )?explique|explicar|sistema (?:solar|nervoso|digestorio|respiratorio|cardiovascular|imunologico|circulatorio)|programa de (?:tv|televisao)|corrija|revise|traduza|resuma|reescreva|corrigir|traduzir|resumir|atualize o app|como usar|instale)\b/.test(s))return ''
 const showCode=/\b(?:index\.html|app web|aplicativo web|app funcional|aplicacao web|app interativo)\b|<!doctype html|<html\b/.test(a)
 const demand=request.test(s)
 const unusual=/\b(?:notas?|medias?)\b.{0,80}\b(?:estranh\w*|incoerent\w*|incompative\w*|atipic\w*|suspeit\w*|inconsisten\w*|discrepan\w*|destoan\w*|fora (?:do|de) (?:padrao|curva)|altas?.{0,50}baixas?|baixas?.{0,50}altas?)\b/.test(s)
 const concrete=(goal.test(s)||unusual)&&domain.test(s)
 const building=product.test(s)&&(demand||showCode||/\b(?:para|pra|de)\b/.test(s)&&concrete)
 const repeated=concrete&&(demand||/^(?:como (?:eu )?(?:posso )?|controle |cadastro |planilha |tabela |triagem |gestao |registro |monitoramento )/.test(s)||/\b(?:todo dia|todos os dias|diariamente|semanalmente|por aluno|por turma|por mes|mensalmente|por disciplina|automaticamente)\b/.test(s))
 if(!building&&!repeated&&!(showCode&&(demand||concrete||/^(?:sim|pode|isso|faca|continue)\b/.test(s))))return ''
 if(!building&&!showCode&&/\b(?:quanto|qual a media|me explique|explique|calcule|somente|apenas|em pdf|em word|em excel|relatorio|passo a passo|nota fiscal|notas fiscais)\b/.test(s))return ''
 if(!building&&!showCode&&/\bcalcular\b/.test(s)&&/\d/.test(s)&&!/\b(?:por aluno|todos|cada|automaticamente)\b/.test(s))return ''
 const grades=/\b(?:notas?|boletim|desempenho escolar|rendimento escolar|medias escolares)\b/.test(s)&&!/\b(?:fiscais|fiscal|musicais|musical|rodape)\b/.test(s)
 if(grades&&(unusual||/\b(?:triagem|estranh\w*|atipic\w*|inconsisten\w*|discrepan\w*|destoan\w*|diferenc\w*|divergen\w*|fora (?:do|de) (?:padrao|curva)|anomali\w*|alertas?|comparar|comparacao|contrast\w*|verificacao de notas|conferencia de notas)\b/.test(s)))return 'triagem'
 return 'app'
}
export function directTriage(q){
 const s=plain(q)
 return suggestion(s)==='triagem'&&request.test(s)&&product.test(s)&&!/\b(?:codigo|html|javascript|excel|sql|python|revisar|como|explique|ajuste|altere|alterar|corrigir|planilha|formato|pdf apenas|api)\b/.test(s)
}
const subjectNames=['Matemática','Física','Química','Português','História','Geografia','Biologia','Ciências','Inglês','Artes','Filosofia','Sociologia','Espanhol']
export function triage(q){
 const original=plain(q).replace(/\bfisca\b/g,'fisica').replace(/\blingua portuguesa\b/g,'portugues')
 let names=subjectNames.filter(n=>new RegExp('\\b'+plain(n)+'\\b').test(original)).slice(0,7)
 if(names.length<2)names=[...new Set([...names,'Matemática','Física','Química'])]
 const campos=['Código do aluno',...names].map((nome,i)=>({nome,tipo:i?'numero':'texto',inicial:''}))
 return {versao:'ferramenta22',tipo:'registros',titulo:'Triagem de notas',descricao:'Compare as notas de cada aluno e veja quais diferenças vale a pena conferir.',campos,linhas:[],expressao:'',alerta:'',resultado:'',symbol:'media',cards:true,triagem:{alta:8,baixa:5,diferenca:4}}
}
export function validatedRules(d){
 const r=d.triagem
 if(!r||d.tipo!=='registros'||d.campos.length<3||d.campos[0].tipo!=='texto'||!d.campos.slice(1).every(f=>f.tipo==='numero'))return
 const {alta,baixa,diferenca}=r
 if([alta,baixa,diferenca].every(x=>Number.isFinite(x)&&x>=0&&x<=10)&&alta>baixa&&diferenca>0)return {alta,baixa,diferenca}
}
export function compareScores(d,values){
 const scores=values.slice(1).map(n=>n.trim()?Number(n.replace(',','.')):NaN)
 if(scores.some(n=>!Number.isFinite(n)||n<0||n>10))return 'Confira as notas de 0 a 10.'
 const {alta,baixa,diferenca}=d.triagem
 const min=Math.min(...scores),max=Math.max(...scores),gap=+(max-min).toFixed(4)
 const list=pred=>scores.map((v,i)=>pred(v)?d.campos[i+1].nome:'').filter(Boolean).join(', ')
 if(max>=alta&&min<=baixa)return 'Conferir • Altas em '+list(n=>n>=alta)+' e baixas em '+list(n=>n<=baixa)+'. Diferença de '+gap.toLocaleString('pt-BR')+' pontos.'
 if(gap>=diferenca)return 'Conferir • Diferença de '+gap.toLocaleString('pt-BR')+' pontos entre '+list(n=>n===max)+' e '+list(n=>n===min)+'.'
 return 'Dentro dos limites definidos.'
}
