import { meterOpenAI } from '../_shared/openai-usage.mjs';
import { serve } from "https://deno.land/std@0.224.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.45.4";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};

const REQUIRED_OPENING =
  "Ao cumprimentá-los cordialmente, venho, por meio deste, solicitar";

function jsonResponse(body: Record<string, unknown>, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: {
      ...corsHeaders,
      "Content-Type": "application/json",
    },
  });
}

function extractOutputText(data: any): string {
  if (typeof data?.output_text === "string" && data.output_text.trim()) {
    return data.output_text.trim();
  }

  const parts: string[] = [];

  for (const item of data?.output || []) {
    for (const content of item?.content || []) {
      if (typeof content?.text === "string") {
        parts.push(content.text);
      }
    }
  }

  return parts.join("\n").trim();
}

function cleanInstitutionText(text: string, schoolName: string): string {
  return String(text || "")
    .replace(/Instituto INTEGRO/gi, schoolName)
    .replace(/Instituto Integro/gi, schoolName)
    .replace(/Instituto Íntegro/gi, schoolName)
    .replace(/Portal INTEGRO/gi, "sistema institucional")
    .replace(/O Instituto/gi, "A escola")
    .replace(/o Instituto/gi, "a escola")
    .replace(/Instituto/gi, "escola")
    .replace(/^\s*Prezado\(a\).*?,\s*/i, "")
    .replace(/^\s*Prezado.*?,\s*/i, "")
    .replace(/^\s*Senhor\(a\).*?,\s*/i, "")
    .replace(/Atenciosamente,?/gi, "")
    .replace(/\(Assinado Digitalmente\)/gi, "")
    .replace(/\s+\./g, ".")
    .replace(/\s+,/g, ",")
    .trim();
}

function ensureRequiredOpening(text: string): string {
  let result = String(text || "").trim();

  result = result
    .replace(/^\s*Ao cumprimentá-los cordialmente,\s*venho,\s*por meio deste,\s*solicitar/i, REQUIRED_OPENING)
    .replace(/^\s*Ao cumprimentá-los cordialmente,\s*solicito/i, REQUIRED_OPENING)
    .replace(/^\s*Cumprimentando-os cordialmente,\s*venho,\s*por meio deste,\s*solicitar/i, REQUIRED_OPENING)
    .trim();

  if (result.toLowerCase().startsWith(REQUIRED_OPENING.toLowerCase())) {
    return result;
  }

  result = result
    .replace(/^\s*Solicita-se\s+/i, "")
    .replace(/^\s*Solicitamos\s+/i, "")
    .replace(/^\s*Venho,\s*por meio deste,\s*solicitar\s+/i, "")
    .replace(/^\s*Por meio deste,\s*solicito\s+/i, "")
    .replace(/^\s*Por meio deste,\s*solicitamos\s+/i, "")
    .trim();

  if (!result) {
    return `${REQUIRED_OPENING} as providências necessárias, conforme a demanda apresentada.`;
  }

  const firstChar = result.charAt(0).toLowerCase();
  const rest = result.slice(1);

  return `${REQUIRED_OPENING} ${firstChar}${rest}`;
}

serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response("ok", { headers: corsHeaders });
  }

  if (req.method !== "POST") {
    return jsonResponse({ error: "Método não permitido." }, 405);
  }

  try {
    const supabaseUrl = Deno.env.get("SUPABASE_URL");

    const serviceRoleKey =
      Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ||
      Deno.env.get("INTEGRO_SERVICE_ROLE_KEY");

    const openaiKey = Deno.env.get("OPENAI_API_KEY");
    const model = Deno.env.get("OPENAI_MODEL") || "gpt-4.1-mini";

    if (!supabaseUrl) {
      return jsonResponse(
        { error: "SUPABASE_URL não configurada." },
        500,
      );
    }

    if (!serviceRoleKey) {
      return jsonResponse(
        {
          error:
            "Service Role Key não configurada. Cadastre SUPABASE_SERVICE_ROLE_KEY ou INTEGRO_SERVICE_ROLE_KEY nos Secrets da Edge Function.",
        },
        500,
      );
    }

    if (!openaiKey) {
      return jsonResponse(
        {
          error:
            "OPENAI_API_KEY não configurada. Cadastre a chave da OpenAI nos Secrets da Edge Function.",
        },
        500,
      );
    }

    const authHeader = req.headers.get("Authorization") || "";

    if (!authHeader) {
      return jsonResponse(
        { error: "Usuário não autenticado. Token ausente." },
        401,
      );
    }

    const token = authHeader.replace("Bearer ", "").trim();

    if (!token) {
      return jsonResponse(
        { error: "Usuário não autenticado. Token inválido." },
        401,
      );
    }

    const supabase = createClient(supabaseUrl, serviceRoleKey);

    const {
      data: { user },
      error: userError,
    } = await supabase.auth.getUser(token);

    if (userError || !user) {
      return jsonResponse(
        { error: "Usuário não autenticado ou sessão expirada." },
        401,
      );
    }

    const { data: profile, error: profileError } = await supabase
      .from("profiles")
      .select("id, full_name, role, school_id")
      .eq("id", user.id)
      .maybeSingle();

    if (profileError || !profile) {
      return jsonResponse(
        { error: "Perfil do usuário não encontrado." },
        403,
      );
    }

    if (!["integro_admin", "diretor", "coordenacao"].includes(profile.role)) {
      return jsonResponse(
        { error: "Perfil sem permissão para gerar memorando com IA." },
        403,
      );
    }

    const payload = await req.json();

    const schoolName =
      payload.schoolName ||
      "Escola Municipal Etelvina Pereira Braga";

    const schoolShortName =
      payload.schoolShortName ||
      "EMEF Etelvina Pereira Braga";

    const systemPrompt = `
Você é um assistente de redação institucional da Escola Municipal Etelvina Pereira Braga.

Sua função é redigir memorandos administrativos oficiais da escola, em português do Brasil, destinados a setores como DDZ, SEMED, chefias, coordenações e demais órgãos administrativos.

Identidade institucional obrigatória:
- O documento pertence à Escola Municipal Etelvina Pereira Braga.
- Não mencione Instituto INTEGRO.
- Não mencione Portal INTEGRO.
- Não use a expressão "Instituto".
- Quando precisar se referir à instituição emissora, use "esta Unidade de Ensino", "esta escola", "a Escola Municipal Etelvina Pereira Braga" ou "${schoolShortName}".

Regra obrigatória de abertura:
- O primeiro parágrafo do memorando deve iniciar obrigatoriamente com a expressão: "${REQUIRED_OPENING}".
- Após essa expressão, continue a solicitação de acordo com o assunto informado pelo usuário.
- Não substitua essa abertura por "Solicita-se", "Solicitamos", "Venho solicitar" ou expressões semelhantes.

Regras obrigatórias:
- Não invente fatos.
- Use apenas as informações fornecidas pelo usuário.
- Use linguagem formal, objetiva, administrativa e clara.
- Evite exageros, acusações, julgamento pessoal ou linguagem emocional.
- O texto deve ser adequado para memorando institucional oficial.
- Não coloque cabeçalho, rodapé, assinatura nem tabela.
- Não inclua "MEMORANDO Nº".
- Não inclua "DA:", "PARA:" ou "ASSUNTO:".
- Não inclua saudação inicial, pois o modelo já colocará a saudação.
- Não inclua "Atenciosamente".
- Não inclua nome, cargo ou assinatura.
- Não use emojis.
- Não use markdown.
- Não use tópicos, salvo quando o usuário pedir expressamente.
- Mantenha o texto coeso, bem redigido e pronto para documento oficial.
`.trim();

    const userPrompt = `
Elabore o corpo de um memorando institucional oficial da ${schoolName}, com base nas informações abaixo.

Assunto pré-pronto:
${payload.subjectCategory || "Não informado"}

Outro assunto, se houver:
${payload.subjectCustom || "Não informado"}

Destinatário:
${payload.destinationName || "Não informado"}

Setor destinatário:
${payload.destinationSector || "Não informado"}

Assunto formal:
${payload.memoSubject || "Não informado"}

Prioridade:
${payload.priority || "normal"}

Prazo desejado:
${payload.deadlineText || "Não informado"}

Local relacionado:
${payload.locationText || "Não informado"}

Equipamento, material ou item relacionado:
${payload.equipmentText || "Não informado"}

Descrição do problema ou situação:
${payload.problemDescription || "Não informado"}

Providência solicitada:
${payload.requestedAction || "Não informado"}

Informações adicionais fornecidas pelo usuário:
${payload.userContext || "Não informado"}

Tom desejado:
${payload.tone || "institucional, claro e objetivo"}

Produza um texto único, formal e pronto para ser inserido no corpo do memorando.

O texto deve começar obrigatoriamente com:
"${REQUIRED_OPENING}"

Não escreva "Instituto INTEGRO".
Não escreva "Instituto".
Não escreva "Portal INTEGRO".
Quando mencionar a origem, use "esta Unidade de Ensino", "esta escola" ou "${schoolName}".
`.trim();

    const openaiResponse = await meterOpenAI('memorandos', fetch, "https://api.openai.com/v1/responses", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${openaiKey}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        model,
        input: [
          {
            role: "system",
            content: systemPrompt,
          },
          {
            role: "user",
            content: userPrompt,
          },
        ],
        temperature: 0.22,
        max_output_tokens: 1600,
      }),
    });

    const data = await openaiResponse.json();

    if (!openaiResponse.ok) {
      console.error("Erro OpenAI:", data);

      return jsonResponse(
        {
          error: "Erro ao gerar texto com IA.",
          details: data,
        },
        500,
      );
    }

    let text = extractOutputText(data);

    if (!text) {
      return jsonResponse(
        { error: "A IA não retornou texto para o memorando." },
        500,
      );
    }

    text = cleanInstitutionText(text, schoolName);
    text = ensureRequiredOpening(text);

    return jsonResponse({
      text,
      model,
    });
  } catch (error) {
    console.error("Erro interno gerar-memorando-ia:", error);

    return jsonResponse(
      {
        error:
          error?.message || "Erro interno na função gerar-memorando-ia.",
      },
      500,
    );
  }
});