const {
  clearPricingCache,
  defaultPricing,
  getPricing,
  getSupabaseAdmin,
  requireAdmin,
  sendJson,
} = require("./_helpers");

function readInt(value, { min, max }) {
  const num = Number(value);
  return Number.isInteger(num) && num >= min && num <= max ? num : null;
}

function formatPricing(p) {
  return {
    individual: { amountPaise: p.individualAmountPaise, days: p.individualDays },
    credit: {
      amountPaise: p.creditAmountPaise,
      days: p.creditDays,
      min: p.creditMin,
      max: p.creditMax,
    },
  };
}

module.exports = async function managePricing(request, response) {
  if (request.method === "OPTIONS") return sendJson(response, 204, {});
  if (request.method !== "GET" && request.method !== "POST") {
    return sendJson(response, 405, { error: "Method not allowed." });
  }

  const auth = await requireAdmin(request);
  if (auth.error) return sendJson(response, auth.error.status, { error: auth.error.message });

  try {
    if (request.method === "GET") {
      const pricing = await getPricing({ fresh: true });
      return sendJson(response, 200, { pricing: formatPricing(pricing) });
    }

    const body = request.body || {};
    const current = await getPricing({ fresh: true });

    const individualAmountPaise = readInt(
      body.individualAmountPaise ?? body.individual?.amountPaise ?? current.individualAmountPaise,
      { min: 1, max: 10000000 },
    );
    const individualDays = readInt(
      body.individualDays ?? body.individual?.days ?? current.individualDays,
      { min: 1, max: 3650 },
    );
    const creditAmountPaise = readInt(
      body.creditAmountPaise ?? body.credit?.amountPaise ?? current.creditAmountPaise,
      { min: 1, max: 10000000 },
    );
    const creditDays = readInt(
      body.creditDays ?? body.credit?.days ?? current.creditDays,
      { min: 1, max: 3650 },
    );
    const creditMin = readInt(
      body.creditMin ?? body.credit?.min ?? current.creditMin,
      { min: 1, max: 100000 },
    );
    const creditMax = readInt(
      body.creditMax ?? body.credit?.max ?? current.creditMax,
      { min: 1, max: 100000 },
    );

    if (
      individualAmountPaise == null ||
      individualDays == null ||
      creditAmountPaise == null ||
      creditDays == null ||
      creditMin == null ||
      creditMax == null
    ) {
      return sendJson(response, 400, { error: "Invalid pricing values." });
    }
    if (creditMax < creditMin) {
      return sendJson(response, 400, { error: "Credit max must be greater than or equal to min." });
    }

    const supabase = getSupabaseAdmin();
    const row = {
      id: 1,
      individual_amount_paise: individualAmountPaise,
      individual_days: individualDays,
      credit_amount_paise: creditAmountPaise,
      credit_days: creditDays,
      credit_min: creditMin,
      credit_max: creditMax,
      updated_at: new Date().toISOString(),
      updated_by: auth.user.email || auth.user.id || null,
    };

    const { error } = await supabase
      .from("pricing_config")
      .upsert(row, { onConflict: "id" });
    if (error) throw error;

    clearPricingCache();
    const pricing = await getPricing({ fresh: true });
    return sendJson(response, 200, { ok: true, pricing: formatPricing(pricing) });
  } catch (error) {
    return sendJson(response, 500, { error: error.message || "Could not update pricing." });
  }
};
