export const scale=['Ruim','Regular','Bom','Ótimo'];
export const colors=['#ca3443','#eb7c12','#2267cb','#11834f'];
export const areas={g:'Gestão escolar',p:'Professores',i:'Inclusão escolar',m:'Merenda escolar',l:'Limpeza e conservação',s:'Secretaria',t:'Tempo integral',c:'Uso de celulares'};
export const qs=[];
function group(key,items){
 items.forEach((item,i)=>{let [short,title,hint,opts]=item;qs.push({id:key+(i+1),key,short,title:title.endsWith('?')?title:'Como você avalia '+title+'?',hint,opts:opts||scale})})
}
group('g',[
 ['Trabalho da gestão','o trabalho da gestão escolar em 2026'],
 ['Comunicação','a comunicação da gestão com as famílias'],
 ['Solução de problemas','a atuação da gestão para resolver os problemas apresentados pelas famílias'],
 ['Eventos e atividades','a organização das atividades e dos eventos escolares'],
 ['Disciplina e respeito','as ações da gestão para promover a disciplina e o respeito na escola']
]);
group('p',[
 ['Qualidade do ensino','a qualidade do ensino oferecido pelos professores'],
 ['Compromisso','o compromisso dos professores com a aprendizagem dos alunos'],
 ['Trato com os alunos','a forma como os professores tratam os estudantes'],
 ['Diálogo com a família','a comunicação dos professores com sua família sobre o desempenho do estudante'],
 ['Apoio nas dificuldades','o acompanhamento dos alunos com dificuldades de aprendizagem'],
 ['Evolução do estudante','a evolução da aprendizagem do estudante em 2026'],
 ['Presença dos professores','a presença dos professores na escola e a regularidade das aulas ao longo do ano']
]);
group('i',[
 ['Participação','o trabalho dos professores para incluir o estudante nas atividades escolares'],
 ['Adaptações','a adaptação das atividades e avaliações às necessidades do estudante'],
 ['Acolhimento','o acolhimento e o respeito dos professores às necessidades individuais do estudante']
]);
group('m',[
 ['Qualidade','a qualidade da merenda escolar'],
 ['Variedade','a variedade das refeições oferecidas'],
 ['Quantidade','a quantidade de alimentos servidos nas refeições'],
 ['Aceitação','a aceitação da merenda escolar pelo estudante']
]);
group('l',[
 ['Salas de aula','a limpeza das salas de aula'],
 ['Banheiros','a limpeza dos banheiros'],
 ['Áreas comuns','a limpeza das áreas comuns da escola'],
 ['Mobiliário e instalações','a conservação dos móveis e das instalações da escola'],
 ['Segurança','a segurança dos espaços físicos da escola']
]);
group('s',[
 ['Cordialidade','a cordialidade e o respeito no atendimento da secretaria'],
 ['Orientações','a clareza das informações fornecidas pela secretaria'],
 ['Tempo de espera','o tempo de espera para ser atendido pela secretaria'],
 ['Resolução de pedidos','a eficiência da secretaria na resolução de pedidos e na entrega de documentos']
]);
group('t',[
 ['Implantação','a implantação do tempo integral na escola em 2026'],
 ['Adaptação','a adaptação do estudante à jornada em tempo integral'],
 ...['Escrita e Leitura Literária','Jogos Matemáticos','Cultura Digital','Música','Basquetebol','Feira de Ciências'].map(x=>[x,'a qualidade da oficina de '+x,'Oficinas do 8º ano']),
 ['Contribuição das oficinas','a contribuição das oficinas para a aprendizagem e o desenvolvimento do estudante'],
 ['Aulas dos professores','a qualidade das aulas dos professores do tempo integral'],
 ['Duração do descanso','o tempo disponível para o descanso dos estudantes durante o dia'],
 ['Salas de aula','as condições das salas de aula durante o tempo integral','Considere o conforto, a temperatura, a iluminação, os móveis e a organização.'],
 ['Refeitório','as condições do refeitório','Considere a higiene, o espaço e o conforto durante as refeições.'],
 ['Local de descanso','as condições do local de descanso','Considere o conforto, a temperatura, a higiene e o espaço para repousar.'],
 ['Banheiros','as condições dos banheiros durante o tempo integral','Considere a limpeza, a conservação e a disponibilidade de água.'],
 ['Espaços educativos','os espaços para oficinas e atividades esportivas, culturais e tecnológicas','Considere se os espaços atendem às necessidades das atividades.']
]);
const agree=['Concordo totalmente','Concordo em parte','Nem concordo nem discordo','Discordo em parte','Discordo totalmente'];
group('c',[
 ['Conhecimento das regras','Antes desta pesquisa, você já conhecia as regras federais e municipais sobre o uso de celulares na escola?','',['Conhecia ambas','Só as federais','Só as municipais','Não conhecia nenhuma']],
 ['Aprendizagem','Você concorda que usar o celular na escola para fins não pedagógicos pode prejudicar a concentração e a aprendizagem do estudante?','',agree],
 ['Armários individuais','Quando o estudante precisar levar o celular à escola, você concorda que a escola ofereça um armário individual para que ele próprio guarde o aparelho desligado?','As exceções previstas em lei seriam respeitadas.',agree]
]);
export const visible=(grade,support)=>qs.filter(x=>(x.key!=='t'||grade==='8')&&(x.key!=='i'||support==='Sim'));
export const $=id=>document.getElementById(id);
export const html=s=>String(s).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;').replaceAll("'",'&#39;');
export const cfg=window.INTEGRO_SUPABASE;
