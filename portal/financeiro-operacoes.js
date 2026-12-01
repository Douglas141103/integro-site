(function () {
  "use strict";

  // Only the request ID is stored locally. The ledger and personal data stay on the server.
  const inflight = new Map();

  function slot(school, actor, channel) {
    return ["integro-finance", school, actor, channel].join("/");
  }

  function pending(school, actor, channel, proposed) {
    const name = slot(school, actor, channel);
    let key = sessionStorage.getItem(name);
    if (!key) {
      key = proposed || crypto.randomUUID();
      sessionStorage.setItem(name, key);
    } else if (proposed && proposed !== key) {
      throw Error("Há uma confirmação anterior pendente nesta aba. Consulte o histórico antes de iniciar outra venda.");
    }
    return key;
  }

  function complete(school, actor, channel, key) {
    const name = slot(school, actor, channel);
    if (sessionStorage.getItem(name) === key) sessionStorage.removeItem(name);
  }

  async function rpc(db, name, args) {
    const {data, error} = await db.rpc(name, args);
    if (error) throw Object.assign(new Error(error.message), {code: error.code});
    return data;
  }

  function pixReference(channel) {
    const reference = document.getElementById('finance-reference-' + channel)?.value.trim();
    if (reference && !/^E[0-9]{20}[A-Za-z0-9]{11}$/.test(reference)) throw Error("Confira os 32 caracteres do EndToEndId no comprovante Pix.");
    return reference && "pix-e2e:" + reference;
  }

  async function register(db, tipo, rows, channel, proposed) {
    const {school_id: school, created_by: actor} = rows[0];
    const reference = pixReference(channel);
    if (reference) rows = rows.map(row => ({...row, referencia_externa: reference}));
    const key = pending(school, actor, channel, proposed);
    const request = {p_escola: school, p_tipo: tipo, p_chave: key, p_itens: rows};
    const signature = JSON.stringify(request);
    const previous = inflight.get(key);
    if (previous) {
      if (signature !== previous.signature) throw Error("Os dados da confirmação em andamento foram alterados.");
      return previous.promise;
    }
    const promise = (async () => {
      let result = await rpc(db, "finance_registrar_operacao", request);
      if (result?.status === "conferir") {
        const candidates = result.candidatos.map(c => [c.data, c.recibo ? "Recibo " + c.recibo : c.descricao, String(c.valor)].join(" · ")).join("\n");
        const reason = window.prompt("Lançamentos semelhantes:\n" + candidates + "\nSe for outra operação, informe a justificativa.");
        if (!reason || reason.trim().length < 5) {
          complete(school, actor, channel, key);
          throw Object.assign(Error("Lançamento suspenso para conferência."), {code: "FINANCE_CANCELLED"});
        }
        result = await rpc(db, "finance_registrar_operacao", {...request, p_justificativa: reason.trim()});
      }
      if (result?.status !== "registrada" || result.itens?.length !== rows.length) throw Error("Confirmação pendente. Consulte o lançamento e retome a mesma operação.");
      return {rows: result.itens, complete: () => complete(school, actor, channel, key)};
    })();
    inflight.set(key, {signature, promise});
    try { return await promise; }
    finally { inflight.delete(key); }
  }

  window.financeOperacoes = {register, pending, complete, rpc, pixReference};
})();
