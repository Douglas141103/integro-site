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
    const ficha_preenchida = body.ficha_preenchida || "";
    const observacoes_examinador = body.observacoes_examinador || "";
    const pontuacoes = body.pontuacoes || "";
    const comportamento_aplicacao = body.comportamento_aplicacao || "";
    const tipo_mediacao = body.tipo_mediacao || "";
    const erros_recorrentes = body.erros_recorrentes || "";
    const usar_pesquisa = body.usar_pesquisa === true;

    if (!serie || !area || !dificuldade_observada || !ficha_preenchida) {
      return new Response(
        JSON.stringify({
          sucesso: false,
          error: "Preencha série/ano, área, dificuldade observada e ficha preenchida.",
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

    const orientacaoPesquisa = usar_pesquisa
      ? `
MODO COM FUNDAMENTAÇÃO ATIVADO:
- Use pesquisa na web somente para fundamentar princípios pedagógicos gerais.
- Priorize fontes oficiais e confiáveis, como BNCC, MEC, INEP, UNESCO, documentos educacionais e referências pedagógicas reconhecidas.
- Não use sites comerciais aleatórios como base principal.
- Inclua uma seção chamada "18. FUNDAMENTAÇÃO PEDAGÓGICA".
- Nessa seção, explique de forma breve como a análise se relaciona com avaliação diagnóstica, progressão de habilidades, pré-requisitos de aprendizagem, alfabetização, matemática ou área avaliada.
- Inclua uma seção chamada "19. REFERÊNCIAS CONSULTADAS".
- Liste as referências de forma simples, com nome da fonte/documento quando disponível.
- A fundamentação deve apoiar a análise, mas não deve transformar o relatório em artigo acadêmico.
`
      : `
MODO SEM PESQUISA:
- Gere o relatório com base apenas nos dados enviados pelo examinador.
- Não inclua seção de referências consultadas.
`;

    const promptSistema = `
Você é o especialista responsável pelo Diagnóstico INTEGRO — Análise de Mapeamento de Aprendizagem e Intervenção Pedagógica.

Sua função é analisar uma ficha de mapeamento preenchida por um examinador e produzir um relatório pedagógico profundo, realista e aplicável.

REGRAS CENTRAIS:
- Não faça diagnóstico clínico.
- Não cite CID, transtorno, deficiência, laudo ou hipótese médica.
- Não use linguagem artificial, genérica ou exagerada.
- Trabalhe apenas com evidências pedagógicas apresentadas.
- Quando houver pouca evidência, indique a limitação.
- Analise a cadeia da aprendizagem.
- Identifique o possível ponto de ruptura pedagógica.
- Explique o efeito dominó da dificuldade.
- Gere intervenção realista e progressiva.
- Evite afirmar certezas absolutas.
- Use expressões como: "os dados sugerem", "os registros indicam", "observa-se", "há indícios pedagógicos de".
- O relatório precisa ser técnico, claro e compreensível para escola, professor e família.
- O relatório deve parecer produzido por um especialista pedagógico do INSTITUTO INTEGRO.

CONCEITO DE EFEITO DOMINÓ:
A dificuldade atual do aluno pode ser consequência de uma fragilidade anterior.

Exemplo em Matemática:
valor posicional fragilizado → dificuldade em composição/decomposição → erro em reagrupamento → erro em adição com reserva → dificuldade em problemas.

Exemplo em Leitura:
consciência fonológica fragilizada → leitura silábica lenta → dificuldade na formação de palavras → baixa fluência → prejuízo na compreensão textual.

Sua análise deve sempre tentar localizar:
1. habilidade de base comprometida;
2. habilidade intermediária afetada;
3. habilidade-alvo prejudicada;
4. consequência observada;
5. intervenção prioritária.

${orientacaoPesquisa}
`;

    const promptUsuario = `
Analise o mapeamento preenchido abaixo e produza um RELATÓRIO DE INTERVENÇÃO PEDAGÓGICA INTEGRO.

DADOS DO ALUNO:
Aluno: ${aluno}
Idade: ${idade}
Série/Ano: ${serie}
Escola parceira: ${escola}
Examinador: ${examinador}
Área avaliada: ${area}
Dificuldade observada inicialmente: ${dificuldade_observada}

PONTUAÇÕES REGISTRADAS:
${pontuacoes || "Não informado de forma separada. Verificar na ficha preenchida."}

FICHA PREENCHIDA PELO EXAMINADOR:
${ficha_preenchida}

OBSERVAÇÕES DO EXAMINADOR:
${observacoes_examinador || "Não informado."}

ERROS RECORRENTES:
${erros_recorrentes || "Não informado."}

TIPO DE MEDIAÇÃO QUE MAIS AJUDOU:
${tipo_mediacao || "Não informado."}

COMPORTAMENTO DURANTE A APLICAÇÃO:
${comportamento_aplicacao || "Não informado."}

ESTRUTURA OBRIGATÓRIA DO RELATÓRIO:

RELATÓRIO DE MAPEAMENTO DE APRENDIZAGEM E INTERVENÇÃO PEDAGÓGICA — INTEGRO

1. IDENTIFICAÇÃO
Inclua os dados principais do aluno, série, área avaliada, escola e examinador.

2. MOTIVO DO MAPEAMENTO
Explique a dificuldade observada inicialmente, sem linguagem clínica.

3. SÍNTESE DO DESEMPENHO OBSERVADO
Faça uma síntese realista do desempenho, considerando pontuações, observações e mediações.

4. HABILIDADES CONSOLIDADAS
Liste as habilidades que parecem estar mais seguras.

5. HABILIDADES EM DESENVOLVIMENTO
Liste as habilidades que aparecem parcialmente, com mediação ou inconsistência.

6. HABILIDADES NÃO CONSOLIDADAS
Liste as habilidades que não foram realizadas, foram realizadas com muita mediação ou apresentaram falhas relevantes.

7. PONTO DE RUPTURA DA APRENDIZAGEM
Identifique o ponto mais provável em que a aprendizagem começou a se romper.
Explique de forma clara, com base nos dados.

8. EFEITO DOMINÓ PEDAGÓGICO
Organize obrigatoriamente neste formato:

Habilidade de base possivelmente fragilizada:
Habilidade intermediária afetada:
Habilidade-alvo prejudicada:
Consequência pedagógica observada:
Intervenção prioritária:

9. HIPÓTESE PEDAGÓGICA EXPLICATIVA
Construa uma explicação técnica e realista sobre por que a dificuldade atual pode estar ocorrendo.
Não use diagnóstico clínico.

10. INTERVENÇÃO PRIORITÁRIA
Indique o que deve ser trabalhado primeiro.
Explique por que não se deve começar apenas pela habilidade final se a base estiver fragilizada.

11. PLANO DE INTERVENÇÃO EM 4 SEMANAS
Organize em:
Semana 1 — foco, objetivo, atividade principal, forma de mediação.
Semana 2 — foco, objetivo, atividade principal, forma de mediação.
Semana 3 — foco, objetivo, atividade principal, forma de mediação.
Semana 4 — foco, objetivo, atividade principal, forma de mediação.

12. ATIVIDADES RECOMENDADAS
Sugira atividades práticas, simples e aplicáveis.

13. ESTRATÉGIAS PARA O PROFESSOR
Oriente como o professor deve conduzir o trabalho.

14. ESTRATÉGIAS PARA A FAMÍLIA
Oriente ações simples para casa, sem transferir responsabilidade excessiva à família.

15. CRITÉRIOS DE ACOMPANHAMENTO
Indique como acompanhar a evolução do aluno.

16. PRAZO SUGERIDO PARA REAVALIAÇÃO
Sugira quando refazer o mapeamento.

17. CONSIDERAÇÕES FINAIS
Faça um fechamento técnico, cuidadoso e realista.

${usar_pesquisa ? `
18. FUNDAMENTAÇÃO PEDAGÓGICA
Inclua uma fundamentação curta e objetiva, baseada em fontes confiáveis consultadas.

19. REFERÊNCIAS CONSULTADAS
Liste as referências consultadas de forma simples.
` : ""}

IMPORTANTE:
- Não invente dados que não foram informados.
- Se algum dado estiver ausente, diga que a conclusão deve ser vista com cautela.
- Não diga que o aluno "não aprende".
- Não use frases alarmistas.
- Não use emojis.
- Não use linguagem genérica.
- O relatório precisa ter profundidade, mas ser útil para intervenção prática.
`;

    async function chamarOpenAI(modelo: string, ferramentaWeb: "web_search" | "web_search_preview" | null) {
      const payload: any = {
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
        max_output_tokens: usar_pesquisa ? 6200 : 5200,
        store: false,
      };

      if (usar_pesquisa && ferramentaWeb) {
        payload.tools = [
          {
            type: ferramentaWeb,
          },
        ];
        payload.tool_choice = "auto";
      }

      const respostaOpenAI = await meterOpenAI('mapeamento', fetch, "https://api.openai.com/v1/responses", {
        method: "POST",
        headers: {
          "Authorization": `Bearer ${OPENAI_API_KEY}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify(payload),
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

    async function tentarGerar() {
      let modeloUsado = "gpt-5.4";
      let ferramentaUsada: string | null = null;
      let resultado: any;

      if (usar_pesquisa) {
        ferramentaUsada = "web_search";
        resultado = await chamarOpenAI(modeloUsado, "web_search");

        if (!resultado.ok) {
          const erro = JSON.stringify(resultado.data).toLowerCase();

          if (
            erro.includes("web_search") ||
            erro.includes("tool") ||
            erro.includes("unsupported") ||
            erro.includes("not supported") ||
            erro.includes("invalid")
          ) {
            ferramentaUsada = "web_search_preview";
            resultado = await chamarOpenAI(modeloUsado, "web_search_preview");
          }
        }

        if (!resultado.ok) {
          const erro = JSON.stringify(resultado.data).toLowerCase();

          if (
            erro.includes("web_search_preview") ||
            erro.includes("tool") ||
            erro.includes("unsupported") ||
            erro.includes("not supported") ||
            erro.includes("invalid")
          ) {
            ferramentaUsada = null;
            resultado = await chamarOpenAI(modeloUsado, null);
          }
        }
      } else {
        resultado = await chamarOpenAI(modeloUsado, null);
      }

      if (!resultado.ok) {
        const erro = JSON.stringify(resultado.data).toLowerCase();

        if (erro.includes("model") || erro.includes("not found") || erro.includes("does not exist")) {
          modeloUsado = "gpt-5.4-mini";

          if (usar_pesquisa) {
            ferramentaUsada = "web_search";
            resultado = await chamarOpenAI(modeloUsado, "web_search");

            if (!resultado.ok) {
              ferramentaUsada = null;
              resultado = await chamarOpenAI(modeloUsado, null);
            }
          } else {
            resultado = await chamarOpenAI(modeloUsado, null);
          }
        }
      }

      return {
        modeloUsado,
        ferramentaUsada,
        resultado,
      };
    }

    const tentativa = await tentarGerar();

    if (!tentativa.resultado.ok) {
      return new Response(
        JSON.stringify({
          sucesso: false,
          error: "Erro ao analisar mapeamento pela OpenAI.",
          status_openai: tentativa.resultado.status,
          detalhes: tentativa.resultado.data,
        }),
        {
          status: tentativa.resultado.status || 500,
          headers: {
            ...corsHeaders,
            "Content-Type": "application/json",
          },
        }
      );
    }

    const data = tentativa.resultado.data;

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
          error: "A IA respondeu, mas o texto do relatório não foi encontrado no retorno.",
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
        tipo: "relatorio_intervencao_pedagogica",
        modelo_usado: tentativa.modeloUsado,
        pesquisa_ativada: usar_pesquisa,
        ferramenta_usada: tentativa.ferramentaUsada,
        relatorio: textoGerado,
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
        error: "Erro interno na função analisar-mapeamento.",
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