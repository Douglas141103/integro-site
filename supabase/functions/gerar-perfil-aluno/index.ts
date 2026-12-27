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
    const serie_ano = body.serie_ano || "";
    const area = body.area || "";
    const escola = body.escola || "INSTITUTO INTEGRO";
    const professor = body.professor || "Não informado";
    const requisitos = Array.isArray(body.requisitos) ? body.requisitos : [];
    const observacao_geral = body.observacao_geral || "";

    if (!serie_ano || !area || !requisitos.length) {
      return new Response(
        JSON.stringify({
          sucesso: false,
          error: "Informe série/ano, área e requisitos avaliados.",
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

    const requisitosTexto = requisitos.map((item: any, index: number) => {
      return `
${index + 1}. ${item.eixo_diagnostico || "Eixo não informado"}
Descrição: ${item.descricao || "Não informada"}
Nível observado: ${item.nivel_observado || "Não avaliado"}
Observação do professor: ${item.observacao || "Sem observação"}
`;
    }).join("\n");

    const promptSistema = `
Você é o especialista pedagógico do INSTITUTO INTEGRO.

Sua função é transformar um diagnóstico por série e área em um PERFIL PEDAGÓGICO GERAL do aluno.

O perfil não é um relatório semanal. Ele é uma síntese pedagógica mais estável, que representa o ponto de partida do aluno, seus requisitos já observados, suas necessidades gerais e as prioridades de intervenção.

REGRAS:
- Não use linguagem clínica.
- Não cite laudo, CID, transtorno ou diagnóstico médico.
- Não exponha o aluno de forma negativa.
- Use linguagem profissional, realista e pedagógica.
- Não escreva de forma artificial.
- Considere a série/ano do aluno e os requisitos esperados para essa série.
- Destaque o que o aluno já demonstra, o que está em desenvolvimento e o que precisa ser fortalecido.
- Evite promessas exageradas.
- Use o conceito de ensino em camadas e retomada de pré-requisitos.
- O texto deve servir como base para planos semanais individualizados.
- Não use Markdown com **.
- Não use emojis.
- Não use separadores ---.

Responda exatamente em JSON válido, sem texto antes e sem texto depois, neste formato:

{
  "perfil_geral": "...",
  "prioridades_pedagogicas": "...",
  "recomendacoes_gerais": "..."
}
`;

    const promptUsuario = `
Gere um PERFIL PEDAGÓGICO GERAL para o aluno abaixo.

DADOS:
Aluno: ${aluno}
Série/Ano: ${serie_ano}
Área avaliada: ${area}
Escola: ${escola}
Professor(a): ${professor}

REQUISITOS AVALIADOS:
${requisitosTexto}

OBSERVAÇÃO GERAL DO PROFESSOR:
${observacao_geral || "Não informada"}

ORIENTAÇÕES PARA A RESPOSTA:

1. PERFIL GERAL
Escreva uma síntese pedagógica geral do aluno nesta área, considerando a série em que está, os requisitos avaliados e o nível observado em cada eixo.

2. PRIORIDADES PEDAGÓGICAS
Liste as prioridades de intervenção, considerando principalmente os eixos marcados como:
- Não domina;
- Domina parcialmente;
- Domina com apoio.

3. RECOMENDAÇÕES GERAIS
Indique recomendações práticas para a atuação pedagógica, como:
- ensino em camadas;
- retomada de pré-requisitos;
- apoio visual;
- atividades graduadas;
- exemplos resolvidos;
- registros semanais de evolução;
- mediação progressiva.

IMPORTANTE:
O perfil deve ser geral, não semanal.
Não transforme isso em plano de aula.
Não escreva como relatório para a família.
Escreva para uso interno do INTEGRO e do professor.
`;

    async function chamarOpenAI(modelo: string) {
      const respostaOpenAI = await meterOpenAI('acompanhamento', fetch, "https://api.openai.com/v1/responses", {
        method: "POST",
        headers: {
          "Authorization": `Bearer ${OPENAI_API_KEY}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          model: modelo,
          reasoning: { effort: "none" },
          text: {
            "format": {
              "type": "json_schema",
              "name": "perfil_pedagogico",
              "strict": true,
              "schema": {
                "type": "object",
                "properties": {
                  "perfil_geral": {
                    "type": "string"
                  },
                  "prioridades_pedagogicas": {
                    "type": "string"
                  },
                  "recomendacoes_gerais": {
                    "type": "string"
                  }
                },
                "required": [
                  "perfil_geral",
                  "prioridades_pedagogicas",
                  "recomendacoes_gerais"
                ],
                "additionalProperties": false
              }
            }
          },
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
          max_output_tokens: 3000,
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
          error: "Erro ao gerar perfil pedagógico pela OpenAI.",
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
          error: "A IA respondeu, mas o texto do perfil não foi encontrado.",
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

    let parsed: any = null;

    try {
      const cleanText = textoGerado
        .replace(/^```json/i, "")
        .replace(/^```/i, "")
        .replace(/```$/i, "")
        .trim();

      parsed = JSON.parse(cleanText);
    } catch (_e) {
      parsed = {
        perfil_geral: textoGerado,
        prioridades_pedagogicas: "",
        recomendacoes_gerais: "",
      };
    }

    return new Response(
      JSON.stringify({
        sucesso: true,
        tipo: "perfil_pedagogico_geral",
        modelo_usado: modeloUsado,
        perfil_geral: parsed.perfil_geral || "",
        prioridades_pedagogicas: parsed.prioridades_pedagogicas || "",
        recomendacoes_gerais: parsed.recomendacoes_gerais || "",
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
        error: "Erro interno na função gerar-perfil-aluno.",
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