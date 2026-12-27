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
    const serie = body.serie || "Não informada";
    const escola = body.escola || "Não informada";
    const professor = body.professor || "Não informado";
    const area = body.area || "";
    const semana = body.semana || "";
    const tempo_atendimento = body.tempo_atendimento || "";
    const objetivo_semana = body.objetivo_semana || "";
    const perfil_pedagogico = body.perfil_pedagogico || "";
    const evolucoes_anteriores = body.evolucoes_anteriores || "";
    const observacoes_professor = body.observacoes_professor || "";

    if (!area || !semana || !tempo_atendimento || !perfil_pedagogico) {
      return new Response(
        JSON.stringify({
          sucesso: false,
          error: "Preencha área, semana, tempo de atendimento e perfil pedagógico.",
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
Você é o especialista pedagógico do INSTITUTO INTEGRO.

Sua função é gerar um PLANO SEMANAL INDIVIDUALIZADO para um aluno, com base no perfil pedagógico e nas evoluções anteriores.

Você deve gerar DUAS VERSÕES:

1. VERSÃO INTERNA DO PROFESSOR / INTEGRO
- Mais completa.
- Pode ter linguagem pedagógica.
- Deve explicar objetivo, justificativa, etapas, mediação, registro e próximos passos.
- Serve para o professor aplicar e para o INTEGRO acompanhar.

2. VERSÃO PARA A FAMÍLIA
- Mais curta, simples e objetiva.
- Não deve ser técnica demais.
- Deve dizer o que o aluno vai estudar na semana.
- Deve explicar como o aluno será acompanhado.
- Deve trazer uma orientação simples para casa.
- Não deve expor dificuldades de forma pesada.
- Não deve usar linguagem clínica.
- Não deve citar laudo, transtorno, CID ou diagnóstico.
- Deve ser acolhedora e profissional.

REGRAS DE FORMATAÇÃO:
- Não use Markdown com **.
- Não use separadores com ---.
- Não use emojis.
- Não escreva em tom artificial.
- Use títulos claros em letras maiúsculas.
- Use tópicos simples com hífen quando necessário.
- O texto deve estar pronto para ser colado no portal.
- A versão da família deve ser bem menor que a versão interna.

REGRAS PEDAGÓGICAS:
- Não gere plano genérico.
- Use o perfil pedagógico do aluno como base principal.
- Use as evoluções anteriores para decidir se deve avançar, manter ou retomar.
- Trabalhe com ensino em camadas e ensino piramidal.
- Retome pré-requisitos antes de avançar para habilidades mais complexas.
- Gere atividades aplicáveis, simples e progressivas.
- Não exagere nas promessas.
`;

    const promptUsuario = `
Gere um PLANO SEMANAL INDIVIDUALIZADO INTEGRO para o aluno abaixo.

DADOS:
Aluno: ${aluno}
Série/Ano: ${serie}
Escola: ${escola}
Professor(a): ${professor}
Área: ${area}
Semana/período: ${semana}
Tempo de atendimento: ${tempo_atendimento}
Objetivo informado pelo professor: ${objetivo_semana || "Não informado"}

PERFIL PEDAGÓGICO DO ALUNO:
${perfil_pedagogico}

EVOLUÇÕES ANTERIORES:
${evolucoes_anteriores || "Nenhuma evolução anterior informada."}

OBSERVAÇÕES DO PROFESSOR:
${observacoes_professor || "Não informado."}

GERE EXATAMENTE NESTE FORMATO:

###PLANO_INTERNO###
PLANO SEMANAL INDIVIDUALIZADO — INTEGRO

1. IDENTIFICAÇÃO
Aluno:
Área:
Semana:
Professor(a):

2. SÍNTESE PEDAGÓGICA DO ALUNO
Explique brevemente como o aluno se encontra nesta área.

3. JUSTIFICATIVA DO PLANO
Explique por que este foco foi escolhido para a semana.

4. HABILIDADE PRIORITÁRIA DA SEMANA
Indique a habilidade principal a ser trabalhada.

5. OBJETIVO DA SEMANA
Defina objetivo claro, possível e observável.

6. CONTEÚDO / FOCO DA SEMANA
Liste o conteúdo ou eixo de trabalho.

7. SEQUÊNCIA DE ATIVIDADES
Organize em etapas:
Etapa 1 — Retomada
Etapa 2 — Desenvolvimento
Etapa 3 — Prática orientada
Etapa 4 — Fixação
Etapa 5 — Fechamento / verificação

Para cada etapa, indique:
- atividade;
- comando ao aluno;
- material sugerido;
- mediação do professor;
- resultado esperado.

8. ESTRATÉGIAS DE MEDIAÇÃO
Indique como o professor deve apoiar o aluno.

9. ADAPTAÇÕES PEDAGÓGICAS
Indique adaptações simples, se necessárias.

10. REGISTRO DA EVOLUÇÃO
Diga o que o professor deve observar e registrar ao final da semana.

11. PRÓXIMO PASSO SUGERIDO
Diga se, na próxima semana, o aluno provavelmente deve avançar, retomar ou aprofundar, dependendo do desempenho.

###PLANO_FAMILIA###
PLANO DE ESTUDO DA SEMANA — INTEGRO

Aluno:
Área:
Semana:

O QUE SERÁ TRABALHADO:
Explique em 2 a 4 linhas o foco da semana em linguagem simples para a família.

COMO SERÁ FEITO:
Explique em 2 a 4 linhas como o aluno será acompanhado no INTEGRO.

OBJETIVO DA SEMANA:
Escreva um objetivo simples, claro e compreensível.

ORIENTAÇÃO PARA A FAMÍLIA:
Dê uma orientação simples para casa, sem sobrecarregar os responsáveis.

ACOMPANHAMENTO:
Explique que a evolução será observada durante as atividades e registrada pelo professor.

IMPORTANTE:
- A versão da família deve ser objetiva.
- Não use linguagem técnica excessiva.
- Não exponha o aluno de forma negativa.
- Não use termos como "não consolidado", "ruptura", "defasagem grave" ou "fracasso".
- Prefira expressões como "será acompanhado", "será retomado", "será fortalecido", "será praticado".
`;

    async function chamarOpenAI(modelo: string) {
      const respostaOpenAI = await meterOpenAI('plano_individual', fetch, "https://api.openai.com/v1/responses", {
        method: "POST",
        headers: {
          "Authorization": `Bearer ${OPENAI_API_KEY}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          model: modelo,
          reasoning: { effort: "none" },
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
          max_output_tokens: 5600,
          store: false,
        }),
      });

      let data: any = null;

      try {
        data = await respostaOpenAI.json();
      } catch (_e) {
        return {
          ok: false,
          status: respostaOpenAI.status,
          data: {
            error: "A OpenAI respondeu, mas não foi possível ler o retorno como JSON.",
          },
        };
      }

      return {
        ok: respostaOpenAI.ok,
        status: respostaOpenAI.status,
        data,
      };
    }

    let modeloUsado = "gpt-6-luna";
    let resultado = await chamarOpenAI(modeloUsado);

    if (!resultado.ok) {
      const erro = JSON.stringify(resultado.data).toLowerCase();

      if (resultado.data?.error?.code === "model_not_found" ||
          (resultado.status === 404 && erro.includes("model"))) {
        modeloUsado = "gpt-6.1-terra";
        resultado = await chamarOpenAI(modeloUsado);
      }
    }

    if (!resultado.ok) {
      return new Response(
        JSON.stringify({
          sucesso: false,
          error: "Erro ao gerar plano semanal pela OpenAI.",
          status_openai: resultado.status,
          detalhes: resultado.data,
        }),
        {
          status: resultado.status || 500,
          headers: {
            ...corsHeaders,
            "Content-Type": "application/json",
          },
        }
      );
    }

    const data = resultado.data;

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
          error: "A IA respondeu, mas o texto do plano não foi encontrado no retorno.",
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

    function extrairEntre(texto: string, inicio: string, fim?: string) {
      const inicioIndex = texto.indexOf(inicio);

      if (inicioIndex === -1) {
        return "";
      }

      const start = inicioIndex + inicio.length;
      const end = fim ? texto.indexOf(fim, start) : -1;

      if (end === -1) {
        return texto.slice(start).trim();
      }

      return texto.slice(start, end).trim();
    }

    let planoInterno = extrairEntre(textoGerado, "###PLANO_INTERNO###", "###PLANO_FAMILIA###");
    let planoFamilia = extrairEntre(textoGerado, "###PLANO_FAMILIA###");

    // Missing or duplicated delimiters must never copy internal notes to the family.
    const internalMarkers = textoGerado.split("###PLANO_INTERNO###").length - 1;
    const familyMarkers = textoGerado.split("###PLANO_FAMILIA###").length - 1;
    if (!planoInterno || !planoFamilia || internalMarkers !== 1 || familyMarkers !== 1 ||
        textoGerado.indexOf("###PLANO_INTERNO###") > textoGerado.indexOf("###PLANO_FAMILIA###") ||
        planoInterno === planoFamilia || data?.status === "incomplete") {
      return new Response(
        JSON.stringify({
          sucesso: false,
          error: "A IA não separou completamente o plano interno e a versão da família. Gere novamente e revise antes de salvar.",
        }),
        { status: 502, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    return new Response(
      JSON.stringify({
        sucesso: true,
        tipo: "plano_semanal_individualizado",
        modelo_usado: modeloUsado,
        plano: planoInterno,
        plano_interno: planoInterno,
        plano_familia: planoFamilia,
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
        error: "Erro interno na função gerar-plano-aluno.",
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