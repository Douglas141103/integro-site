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
    const serie_ano = body.serie_ano || "Não informada";
    const area = body.area || "";
    const semana = body.semana || "";
    const professor = body.professor || "Não informado";
    const escola = body.escola || "INSTITUTO INTEGRO";

    const perfil_pedagogico = body.perfil_pedagogico || "";
    const plano_semana = body.plano_semana || "";
    const historico_evolucoes = body.historico_evolucoes || "";

    const habilidade_foco = body.habilidade_foco || "";
    const o_que_foi_trabalhado = body.o_que_foi_trabalhado || "";
    const resposta_aluno = body.resposta_aluno || "";
    const nivel_autonomia = body.nivel_autonomia || "";
    const dificuldade_observada = body.dificuldade_observada || "";
    const mediacao_utilizada = body.mediacao_utilizada || "";
    const observacao_professor = body.observacao_professor || "";

    if (!area || !semana || !o_que_foi_trabalhado || !resposta_aluno) {
      return new Response(
        JSON.stringify({
          sucesso: false,
          error: "Informe área, semana, o que foi trabalhado e como o aluno respondeu.",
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

Sua função é analisar uma EVOLUÇÃO SEMANAL de um aluno e transformar o registro do professor em uma análise pedagógica útil para o acompanhamento e para o próximo plano semanal.

A evolução semanal deve funcionar como parte de um sistema orgânico:
Perfil pedagógico geral do aluno
+ Plano semanal aplicado
+ Registro da evolução da semana
+ Histórico das semanas anteriores
= decisão para o próximo plano.

REGRAS IMPORTANTES:
- Não use linguagem clínica.
- Não cite laudo, CID, transtorno ou diagnóstico médico.
- Não exponha o aluno de forma negativa.
- Não escreva de forma artificial.
- Use linguagem pedagógica, realista e profissional.
- Considere o perfil geral do aluno, mas não reescreva o perfil inteiro.
- Considere se o plano da semana foi adequado ou se precisa ser ajustado.
- Considere a sequência das semanas anteriores.
- Identifique se o aluno deve avançar, manter, retomar, aprofundar ou intervir na base.
- A análise deve ajudar diretamente na criação do próximo plano semanal.
- Não use Markdown com **.
- Não use emojis.
- Não use separadores com ---.

DECISÕES PEDAGÓGICAS POSSÍVEIS:
1. Avançar
2. Manter
3. Retomar
4. Aprofundar
5. Intervir na base

Responda exatamente em JSON válido, sem texto antes e sem texto depois, neste formato:

{
  "summary": "...",
  "strengths": "...",
  "difficulties": "...",
  "next_steps": "...",
  "resultado_semana": "...",
  "decisao_pedagogica": "...",
  "impacto_proximo_plano": "...",
  "recomendacao_proxima_semana": "...",
  "resumo_familia": "..."
}
`;

    const promptUsuario = `
Analise a evolução semanal do aluno abaixo.

DADOS DO ALUNO:
Aluno: ${aluno}
Série/Ano: ${serie_ano}
Área: ${area}
Semana/período: ${semana}
Professor(a): ${professor}
Escola: ${escola}

PERFIL PEDAGÓGICO GERAL SALVO:
${perfil_pedagogico || "Perfil pedagógico geral não informado."}

PLANO SEMANAL APLICADO:
${plano_semana || "Plano semanal não informado."}

HISTÓRICO DAS EVOLUÇÕES ANTERIORES:
${historico_evolucoes || "Ainda não há histórico anterior informado."}

REGISTRO RÁPIDO DO PROFESSOR NESTA SEMANA:

Habilidade ou foco da semana:
${habilidade_foco || "Não informado."}

O que foi trabalhado:
${o_que_foi_trabalhado}

Como o aluno respondeu:
${resposta_aluno}

Nível de autonomia observado:
${nivel_autonomia || "Não informado."}

Dificuldade observada:
${dificuldade_observada || "Não informada."}

Mediação utilizada:
${mediacao_utilizada || "Não informada."}

Observação adicional do professor:
${observacao_professor || "Não informada."}

GERE:

1. summary
Resumo pedagógico da evolução da semana.

2. strengths
Pontos fortes observados, mesmo que pequenos.

3. difficulties
Dificuldades persistentes ou novas dificuldades percebidas.

4. next_steps
Próximos passos pedagógicos imediatos.

5. resultado_semana
Classifique o resultado geral da semana em uma frase.
Exemplos:
- Houve avanço consistente.
- Houve avanço parcial.
- Houve manutenção com necessidade de reforço.
- Houve dificuldade persistente.
- O aluno ainda necessita de retomada de base.

6. decisao_pedagogica
Escolha apenas uma decisão principal:
Avançar, Manter, Retomar, Aprofundar ou Intervir na base.

7. impacto_proximo_plano
Explique como esta evolução deve influenciar o próximo plano semanal.

8. recomendacao_proxima_semana
Diga objetivamente o que o próximo plano deve priorizar.

9. resumo_familia
Escreva uma versão curta, simples e acolhedora para a família acompanhar a evolução, sem linguagem técnica excessiva.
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
              "name": "evolucao_pedagogica",
              "strict": true,
              "schema": {
                "type": "object",
                "properties": {
                  "summary": {
                    "type": "string"
                  },
                  "strengths": {
                    "type": "string"
                  },
                  "difficulties": {
                    "type": "string"
                  },
                  "next_steps": {
                    "type": "string"
                  },
                  "resultado_semana": {
                    "type": "string"
                  },
                  "decisao_pedagogica": {
                    "type": "string"
                  },
                  "impacto_proximo_plano": {
                    "type": "string"
                  },
                  "recomendacao_proxima_semana": {
                    "type": "string"
                  },
                  "resumo_familia": {
                    "type": "string"
                  }
                },
                "required": [
                  "summary",
                  "strengths",
                  "difficulties",
                  "next_steps",
                  "resultado_semana",
                  "decisao_pedagogica",
                  "impacto_proximo_plano",
                  "recomendacao_proxima_semana",
                  "resumo_familia"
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
          max_output_tokens: 3200,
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
          error: "Erro ao analisar evolução semanal pela OpenAI.",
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
          error: "A IA respondeu, mas o texto da análise não foi encontrado.",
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
        summary: textoGerado,
        strengths: "",
        difficulties: "",
        next_steps: "",
        resultado_semana: "",
        decisao_pedagogica: "",
        impacto_proximo_plano: "",
        recomendacao_proxima_semana: "",
        resumo_familia: "",
      };
    }

    return new Response(
      JSON.stringify({
        sucesso: true,
        tipo: "analise_evolucao_semanal",
        modelo_usado: modeloUsado,

        summary: parsed.summary || "",
        strengths: parsed.strengths || "",
        difficulties: parsed.difficulties || "",
        next_steps: parsed.next_steps || "",

        resultado_semana: parsed.resultado_semana || "",
        decisao_pedagogica: parsed.decisao_pedagogica || "",
        impacto_proximo_plano: parsed.impacto_proximo_plano || "",
        recomendacao_proxima_semana: parsed.recomendacao_proxima_semana || "",
        resumo_familia: parsed.resumo_familia || "",

        ai_analysis_json: parsed,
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
        error: "Erro interno na função analisar-evolucao-aluno.",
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