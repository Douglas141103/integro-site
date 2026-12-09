import { meterOpenAI } from '../_shared/openai-usage.mjs';
const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response("ok", {
      status: 200,
      headers: corsHeaders,
    });
  }

  try {
    if (req.method !== "POST") {
      return new Response(
        JSON.stringify({
          sucesso: false,
          error: "Método não permitido. Use POST.",
        }),
        {
          status: 405,
          headers: {
            ...corsHeaders,
            "Content-Type": "application/json",
          },
        }
      );
    }

    let body: any = {};

    try {
      body = await req.json();
    } catch (_e) {
      return new Response(
        JSON.stringify({
          sucesso: false,
          error: "O corpo da requisição precisa estar em JSON válido.",
        }),
        {
          status: 400,
          headers: {
            ...corsHeaders,
            "Content-Type": "application/json",
          },
        }
      );
    }

    const aluno = body.aluno || "Não informado";
    const idade = body.idade || "Não informada";
    const serie = body.serie || "";
    const escola = body.escola || "Não informada";
    const examinador = body.examinador || "Não informado";
    const area = body.area || "";
    const dificuldade_observada = body.dificuldade_observada || "";
    const tempo_avaliacao = body.tempo_avaliacao || "";
    const observacoes_iniciais = body.observacoes_iniciais || "Não informado";

    if (!serie || !area || !dificuldade_observada || !tempo_avaliacao) {
      return new Response(
        JSON.stringify({
          sucesso: false,
          error: "Preencha série/ano, área, dificuldade observada e tempo de avaliação.",
          recebido: body,
        }),
        {
          status: 400,
          headers: {
            ...corsHeaders,
            "Content-Type": "application/json",
          },
        }
      );
    }

    const OPENAI_API_KEY = Deno.env.get("OPENAI_API_KEY");

    if (!OPENAI_API_KEY) {
      return new Response(
        JSON.stringify({
          sucesso: false,
          error: "A variável OPENAI_API_KEY não está configurada nos Secrets do Supabase.",
        }),
        {
          status: 500,
          headers: {
            ...corsHeaders,
            "Content-Type": "application/json",
          },
        }
      );
    }

    const promptSistema = `
Você é o especialista responsável pelo Diagnóstico INTEGRO — Mapeamento de Aprendizagem.

Sua função é gerar uma FICHA PRÁTICA DE APLICAÇÃO DIAGNÓSTICA, e não um relatório.

O documento deve ser usado por um examinador/professor durante uma avaliação real com o aluno.

REGRAS PRINCIPAIS:
- Não produza texto corrido longo.
- Não produza relatório final.
- Não produza intervenção ainda.
- Não produza diagnóstico clínico, médico, psicológico, CID, laudo ou transtorno.
- Produza uma ficha aplicável, objetiva e profunda.
- Cada item deve ter comando claro para o examinador aplicar.
- Cada item deve ter uma habilidade observada.
- Cada item deve ter campo de pontuação.
- Cada item deve ter campo de observação.
- O instrumento deve investigar o efeito dominó da aprendizagem.
- O instrumento deve buscar onde está o ponto de ruptura pedagógica.
- A linguagem deve ser técnica, mas simples para quem aplica.

ESCALA OBRIGATÓRIA:
0 — Não realiza
1 — Realiza somente com muita mediação
2 — Realiza com pouca mediação
3 — Realiza com autonomia
N/O — Não observado

FORMATO DA FICHA:
Use blocos organizados.
Use linhas para preenchimento manual.
Use checkboxes em texto: [ ].
Use campos como: Observação: ___________________________________________
Use comandos curtos.
Evite parágrafos longos.

A ficha precisa parecer um instrumento profissional do INSTITUTO INTEGRO.
`;

    const promptUsuario = `
Crie uma FICHA DE APLICAÇÃO DIAGNÓSTICA do INSTITUTO INTEGRO.

DADOS:
Aluno: ${aluno}
Idade: ${idade}
Série/Ano: ${serie}
Escola parceira: ${escola}
Examinador: ${examinador}
Área avaliada: ${area}
Dificuldade observada: ${dificuldade_observada}
Tempo disponível para avaliação: ${tempo_avaliacao}
Observações iniciais: ${observacoes_iniciais}

OBJETIVO:
Gerar uma ficha prática para o examinador aplicar com o aluno, identificando a cadeia da aprendizagem e o possível ponto de ruptura pedagógica.

A ficha deve ser profunda, mas fácil de aplicar.

ESTRUTURA OBRIGATÓRIA DO DOCUMENTO:

TÍTULO:
FICHA DE MAPEAMENTO DE APRENDIZAGEM INTEGRO

1. DADOS DA APLICAÇÃO
Inclua os dados informados.

2. OBJETIVO DA AVALIAÇÃO
Escreva de forma breve o que será investigado.

3. ESCALA DE DESEMPENHO
Apresente a escala:
[ ] 0 — Não realiza
[ ] 1 — Realiza somente com muita mediação
[ ] 2 — Realiza com pouca mediação
[ ] 3 — Realiza com autonomia
[ ] N/O — Não observado

4. CADEIA DA APRENDIZAGEM A SER INVESTIGADA
Monte uma sequência em efeito dominó, por exemplo:
Habilidade de base → habilidade intermediária → habilidade-alvo → aplicação em situação-problema.
Adapte à área e à dificuldade observada.

5. BLOCO 1 — HABILIDADES DE BASE
Crie de 3 a 5 itens.
Cada item deve ter este formato:

Item 1 — Nome da habilidade
Habilidade observada:
Comando ao examinador:
Material sugerido:
Resposta esperada:
Pontuação: [ ] 0  [ ] 1  [ ] 2  [ ] 3  [ ] N/O
Tipo de mediação necessária: ___________________________________________
Observação do examinador: ___________________________________________

6. BLOCO 2 — HABILIDADES INTERMEDIÁRIAS
Crie de 3 a 5 itens no mesmo formato.

7. BLOCO 3 — HABILIDADE-ALVO
Crie de 2 a 4 itens diretamente relacionados à dificuldade observada.

8. BLOCO 4 — APLICAÇÃO PRÁTICA
Crie uma atividade prática curta para verificar se o aluno aplica a habilidade em uma situação real.
Use comando simples.

9. QUADRO DE SÍNTESE DO EXAMINADOR
Crie campos para preenchimento:
Habilidades que realizou com autonomia:
________________________________________________________

Habilidades que realizou com mediação:
________________________________________________________

Habilidades que não realizou:
________________________________________________________

Erros mais recorrentes:
________________________________________________________

Tipo de ajuda que mais funcionou:
________________________________________________________

Comportamento durante a aplicação:
________________________________________________________

10. HIPÓTESE PEDAGÓGICA INICIAL
Não feche diagnóstico. Apenas deixe campos para o examinador marcar:
[ ] Dificuldade possivelmente localizada em habilidade de base.
[ ] Dificuldade possivelmente localizada em habilidade intermediária.
[ ] Dificuldade possivelmente localizada na habilidade-alvo.
[ ] Dificuldade aparece principalmente na aplicação prática.
[ ] Necessário novo mapeamento complementar.

Justificativa do examinador:
________________________________________________________
________________________________________________________

11. PRÓXIMO PASSO
Orientar que o examinador preencha a ficha e depois envie as respostas para análise e geração do relatório de intervenção.

IMPORTANTE:
- A ficha deve ser aplicável em papel.
- Use formato de formulário.
- Não faça relatório.
- Não faça intervenção.
- Não explique teorias longas.
- O documento precisa ser visualmente limpo e prático.
- Evite excesso de texto.
- Cada item deve ajudar a descobrir onde o aluno travou.
`;

    const respostaOpenAI = await meterOpenAI('mapeamento', fetch, "https://api.openai.com/v1/responses", {
      method: "POST",
      headers: {
        "Authorization": `Bearer ${OPENAI_API_KEY}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        model: "gpt-5.4-mini",
        input: [
          {
            role: "system",
            content: promptSistema,
          },
          {
            role: "user",
            content: promptUsuario,
          },
        ],
        max_output_tokens: 4200,
        store: false,
      }),
    });

    let data: any = null;

    try {
      data = await respostaOpenAI.json();
    } catch (_e) {
      return new Response(
        JSON.stringify({
          sucesso: false,
          error: "A OpenAI respondeu, mas não foi possível ler o retorno como JSON.",
          status_openai: respostaOpenAI.status,
        }),
        {
          status: 500,
          headers: {
            ...corsHeaders,
            "Content-Type": "application/json",
          },
        }
      );
    }

    if (!respostaOpenAI.ok) {
      return new Response(
        JSON.stringify({
          sucesso: false,
          error: "Erro ao gerar ficha de mapeamento pela OpenAI.",
          status_openai: respostaOpenAI.status,
          detalhes: data,
        }),
        {
          status: respostaOpenAI.status,
          headers: {
            ...corsHeaders,
            "Content-Type": "application/json",
          },
        }
      );
    }

    let textoGerado = "";

    if (data && typeof data.output_text === "string") {
      textoGerado = data.output_text;
    }

    if (!textoGerado && data && Array.isArray(data.output)) {
      textoGerado = data.output
        .flatMap((item: any) => item.content || [])
        .map((content: any) => content.text || "")
        .filter(Boolean)
        .join("\n")
        .trim();
    }

    if (!textoGerado) {
      return new Response(
        JSON.stringify({
          sucesso: false,
          error: "A IA respondeu, mas o texto da ficha não foi encontrado no retorno.",
          retorno_bruto: data,
        }),
        {
          status: 500,
          headers: {
            ...corsHeaders,
            "Content-Type": "application/json",
          },
        }
      );
    }

    return new Response(
      JSON.stringify({
        sucesso: true,
        tipo: "ficha_mapeamento_aprendizagem",
        modelo_usado: "gpt-5.4-mini",
        mapeamento: textoGerado,
      }),
      {
        status: 200,
        headers: {
          ...corsHeaders,
          "Content-Type": "application/json",
        },
      }
    );
  } catch (error) {
    return new Response(
      JSON.stringify({
        sucesso: false,
        error: "Erro interno na função gerar-mapeamento.",
        detalhes: String(error),
      }),
      {
        status: 500,
        headers: {
          ...corsHeaders,
          "Content-Type": "application/json",
        },
      }
    );
  }
});