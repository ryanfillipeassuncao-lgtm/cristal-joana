// Backend inicial da campanha. As credenciais ficam somente no servidor.
const express = require("express");
const path = require("path");
const crypto = require("crypto");
require("dotenv").config();

const app = express();
app.use(express.json({ limit: "100kb" }));
app.use(express.static(path.join(__dirname)));

const PORT = process.env.PORT || 3000;
const API_BASE = (process.env.SIGILOPAY_BASE_URL || "https://app.sigilopay.com.br/api/v1").replace(/\/$/, "");
const CREATE_PATH = process.env.SIGILOPAY_PIX_CREATE_PATH;
const PUBLIC_KEY = process.env.SIGILOPAY_PUBLIC_KEY;
const SECRET_KEY = process.env.SIGILOPAY_SECRET_KEY;
const WEBHOOK_TOKEN = process.env.SIGILOPAY_WEBHOOK_TOKEN;

app.get("/api/health", (_req, res) => res.json({ ok: true, integrationConfigured: Boolean(CREATE_PATH && PUBLIC_KEY && SECRET_KEY) }));

app.post("/api/pix/create", async (req, res) => {
  try {
    const amount = Number(req.body?.amount);
    if (!Number.isFinite(amount) || amount < 1 || amount > 10000) {
      return res.status(400).json({ error: "Escolha um valor entre R$ 1,00 e R$ 10.000,00." });
    }
    if (!CREATE_PATH || !PUBLIC_KEY || !SECRET_KEY) {
      return res.status(503).json({
        error: "Integração ainda não configurada.",
        detail: "Falta confirmar na documentação da SigiloPay o endpoint e o formato do corpo para criar PIX. Configure SIGILOPAY_PIX_CREATE_PATH e as chaves no servidor."
      });
    }

    // IMPORTANTE: o formato do body e os nomes dos campos devem ser preenchidos
    // conforme a documentação oficial da conta SigiloPay. Não presumimos um schema.
    const template = process.env.SIGILOPAY_PIX_BODY_TEMPLATE;
    if (!template) {
      return res.status(503).json({
        error: "Falta configurar SIGILOPAY_PIX_BODY_TEMPLATE conforme o schema oficial da SigiloPay."
      });
    }
    const externalReference = `cristal-joana-${crypto.randomUUID()}`;
    const body = JSON.parse(template
      .replaceAll("{{amount}}", amount.toFixed(2))
      .replaceAll("{{externalReference}}", externalReference));

    const upstream = await fetch(`${API_BASE}${CREATE_PATH.startsWith("/") ? "" : "/"}${CREATE_PATH}`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "x-public-key": PUBLIC_KEY,
        "x-secret-key": SECRET_KEY
      },
      body: JSON.stringify(body)
    });
    const data = await upstream.json().catch(() => ({}));
    if (!upstream.ok) return res.status(502).json({ error: "A SigiloPay recusou a solicitação.", providerStatus: upstream.status, providerResponse: data });
    // Retorna a resposta original para o frontend; mapear QR/PIX após validar o schema real.
    return res.json({ provider: data, externalReference });
  } catch (error) {
    console.error("Erro ao criar PIX:", error.message);
    return res.status(500).json({ error: "Não foi possível iniciar o PIX." });
  }
});

app.post("/api/webhooks/sigilopay", (req, res) => {
  if (!WEBHOOK_TOKEN) return res.status(503).json({ error: "Webhook ainda não configurado." });
  const received = String(req.body?.token || "");
  const expected = String(WEBHOOK_TOKEN);
  const a = Buffer.from(received);
  const b = Buffer.from(expected);
  if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) {
    return res.status(401).json({ error: "Token de webhook inválido." });
  }
  const event = req.body?.event;
  if (event === "TRANSACTION_PAID") {
    // TODO obrigatório antes de produção: localizar a doação no banco pelo ID/referência
    // e atualizar o status de forma idempotente. Não confie apenas no evento/token.
    console.log("Webhook TRANSACTION_PAID recebido. Integrar persistência do pagamento.", req.body);
  }
  return res.status(200).json({ received: true });
});

app.listen(PORT, () => console.log(`Campanha disponível na porta ${PORT}`));
