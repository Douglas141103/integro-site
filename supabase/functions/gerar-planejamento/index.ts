import { meterOpenAI } from '../_shared/openai-usage.mjs';
const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response("ok", { headers: corsHeaders });
  }

  try {
    if (req.method !== "POST") {
      return new Response(
        JSON.stringify({ error: "Método não permitido." }),
        {
          status: 405,
          headers: { ...corsHeaders, "Content-Type": "application/json" },
        }
      );
    }

    const body = await req.json();

    const {
      modo,
      professor,
      disciplina,
      serie,
      assunto,
      tempo,
      perfilTurma,
      objetivo,
      nomeAluno,
      dificuldadeAluno,
      nivelAluno,
    } = body;

    if (!disciplina || !serie || !assunto || !tempo) {
      return new Response(
        JSON.stringify({
          error: "Preencha disciplina, série/ano, assunto e tempo de aula.",
        }),
        {
          status: 400,
          headers: { ...corsHeaders, "Content-Type": "application/json" },
        }
      );
    }

    const OPENAI_API_KEY = Deno.env.get("OPENAI_API_KEY");

    if (!OPENAI_API_KEY) {
      return new Response(
        JSON.stringify({
          error: "A chave OPENAI_API_KEY não está configurada no Supabase.",
        }),
        {
          status: 500,
          headers: { ...corsHeaders, "Content-Type": "application/json" },
        }
      );
    }

    let modelo = "gpt-6-luna";
    let esforcoRaciocinio = "low";
    let limiteResposta = 2200;

    if (modo === "individualizado") {
      modelo = "gpt-6-luna";
      esforcoRaciocinio = "medium";
      limiteResposta = 3000;
    }

    if (modo === "intervencao") {
      modelo = "gpt-5.5";
      esforcoRaciocinio = "medium";
      limiteResposta = 3800;
    }

    const promptSistema = `
Você é o Planejador Pedagógico Oficial do Instituto INTEGRO.

Sua função é elaborar planejamentos pedagógicos claros, organizados e aplicáveis para professores.

PARÂMETROS PEDAGÓGICOS DO INTEGRO:
- ensino em camadas;
- explicação piramidal, começando pelo mais simples até chegar ao mais complexo;
- retomada do conteúdo ao longo da aula;
- linguagem clara e profissional;
- comandos objetivos;
- atividades práticas;
- mediação ativa do professor;
- adaptação para alunos com dificuldade;
- avaliação rápida ao final;
- encaminhamento para a próxima aula.

REGRAS:
- Não use emojis.
- Não produza plano genérico.
- Não invente diagnóstico médico.
- Quando o plano for individualizado, trate as informações como dados pedagógicos, não clínicos.
- Se mencionar BNCC, apresente como habilidade sugerida e indique que deve ser validada pela professora.
- Organize tudo de forma pronta para copiar, imprimir ou salvar no portal.
- O plano deve ser realista para o tempo informado.
`;

    const promptUsuario = `
Crie um planejamento pedagógico no padrão INTEGRO.

DADOS DO PLANEJAMENTO:
Tipo de planejamento: ${modo || "coletivo"}
Professor(a): ${professor || "Não informado"}
Disciplina: ${disciplina}
Série/Ano: ${serie}
Assunto: ${assunto}
Tempo de aula: ${tempo}
Objetivo informado: ${objetivo || "Não informado"}
Perfil da turma: ${perfilTurma || "Não informado"}

DADOS INDIVIDUALIZADOS, SE HOUVER:
Nome do aluno: ${nomeAluno || "Não se aplica"}
Dificuldade pedagógica: ${dificuldadeAluno || "Não se aplica"}
Nível atual do aluno: ${nivelAluno || "Não se aplica"}

ESTRUTURA OBRIGATÓRIA:

1. Identificação do planejamento
2. Objetivo geral
3. Objetivos específicos
4. Habilidade sugerida, quando possível
5. Diagnóstico inicial rápido
6. Aquecimento cognitivo
7. Explicação em camadas
8. Desenvolvimento da aula passo a passo, com tempo estimado
9. Atividade prática orientada
10. Atividade de fixação
11. Adaptação pedagógica
12. Avaliação rápida
13. Registro do desempenho esperado
14. Encaminhamento para próxima aula
15. Materiais necessários

ORIENTAÇÃO ESPECIAL:
Se for plano coletivo, pense na turma.
Se for plano individualizado, personalize para o aluno informado.
Se for plano de intervenção, faça um planejamento mais profundo, com foco em evolução progressiva, mediação, retomada e acompanhamento.
`;

    const respostaOpenAI = await meterOpenAI('planejamento', fetch, "https://api.openai.com/v1/responses", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${OPENAI_API_KEY}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        model: modelo,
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
        reasoning: {
          effort: esforcoRaciocinio,
        },
        max_output_tokens: limiteResposta,
        store: false,
      }),
    });

    const data = await respostaOpenAI.json();

    if (!respostaOpenAI.ok) {
      return new Response(
        JSON.stringify({
          error: "Erro ao gerar planejamento pela OpenAI.",
          details: data,
        }),
        {
          status: respostaOpenAI.status,
          headers: { ...corsHeaders, "Content-Type": "application/json" },
        }
      );
    }

    let textoGerado = "";

    if (data.output_text) {
      textoGerado = data.output_text;
    } else if (data.output && Array.isArray(data.output)) {
      textoGerado = data.output
        .flatMap((item: any) => item.content || [])
        .map((content: any) => content.text || "")
        .join("\n")
        .trim();
    }

    return new Response(
      JSON.stringify({
        sucesso: true,
        modelo_usado: modelo,
        planejamento: textoGerado || "Não foi possível extrair o texto gerado.",
      }),
      {
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      }
    );
  } catch (error) {
    return new Response(
      JSON.stringify({
        error: "Erro interno na função.",
        details: String(error),
      }),
      {
        status: 500,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      }
    );
  }
});