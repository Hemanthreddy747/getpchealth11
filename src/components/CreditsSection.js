import { useEffect, useState } from "react";
import AccessPurchase from "./AccessPurchase";
import "./CreditsSection.css";

const DEFAULT_API_BASE = process.env.REACT_APP_PAYMENT_API_URL || "/api/p1";

const PRESET_PACKS = [5, 10, 20, 50, 100];

function rupees(paise) {
  if (!Number.isFinite(paise)) return "—";
  return `₹${(paise / 100).toLocaleString("en-IN", {
    minimumFractionDigits: paise % 100 === 0 ? 0 : 2,
    maximumFractionDigits: 2,
  })}`;
}

function CreditsSection({ apiBase = DEFAULT_API_BASE }) {
  const [pricing, setPricing] = useState(null);
  const [pack, setPack] = useState(10);
  const [custom, setCustom] = useState("");
  const [lookupKey, setLookupKey] = useState("");
  const [lookup, setLookup] = useState(null);
  const [lookupError, setLookupError] = useState("");
  const [lookingUp, setLookingUp] = useState(false);

  useEffect(() => {
    let active = true;
    fetch(`${apiBase.replace(/\/$/, "")}/pricing`)
      .then((r) => (r.ok ? r.json() : null))
      .then((data) => {
        if (active && data) setPricing(data);
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [apiBase]);

  const individual = pricing?.individual || { amountPaise: 100, days: 90 };
  const credit = pricing?.credit || { amountPaise: 100, days: 30, min: 1, max: 500 };

  const min = credit.min;
  const max = credit.max;
  const unit = credit.amountPaise;
  const creditDays = credit.days;

  const chosen = custom === "" ? pack : Number(custom);
  const chosenValid = Number.isInteger(chosen) && chosen >= min && chosen <= max;

  const checkKey = async (event) => {
    event.preventDefault();
    setLookupError("");
    setLookup(null);
    setLookingUp(true);
    try {
      const response = await fetch(`${apiBase.replace(/\/$/, "")}/credit-info`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ code: lookupKey.trim() }),
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "Could not read that key.");
      setLookup(data);
    } catch (error) {
      setLookupError(error.message || "Could not read that key.");
    } finally {
      setLookingUp(false);
    }
  };

  return (
    <section id="credits" className="pricing">
      <div className="pricing-head">
        <p className="eyebrow">Pricing</p>
        <h2 className="section-title">Simple, clear pricing</h2>
        <p className="section-sub">
          Choose the plan that fits you. Pay once by UPI. No subscription.
        </p>
      </div>

      <div className="pricing-grid">
        {/* One-time purchase */}
        <article className="pricing-card">
          <div className="pricing-card-top">
            <p className="pricing-kicker">For one PC</p>
            <h3 className="pricing-name">One-time purchase</h3>
            <div className="pricing-price">
              <span className="pricing-amount">{rupees(individual.amountPaise)}</span>
              <span className="pricing-period">/ {individual.days} days</span>
            </div>
            <p className="pricing-desc">
              Unlock Pro on a single machine. Best for personal use or checking one PC.
            </p>
          </div>

          <ul className="pricing-features">
            <li>Works on <b>1 machine</b></li>
            <li><b>{individual.days} days</b> of Pro access</li>
            <li>Key locked to that machine</li>
            <li>One-time payment, no subscription</li>
          </ul>

          <div className="pricing-action">
            <AccessPurchase kind="individual" apiBase={apiBase} embedded />
          </div>
        </article>

        {/* Institutional purchase */}
        <article className="pricing-card pricing-card-featured">
          <div className="pricing-card-top">
            <p className="pricing-kicker">For teams & labs</p>
            <h3 className="pricing-name">Institutional purchase</h3>
            <div className="pricing-price">
              <span className="pricing-amount">{rupees(credit.amountPaise)}</span>
              <span className="pricing-period">/ credit</span>
            </div>
            <p className="pricing-desc">
              Buy credits in bulk and share one key. Best for classrooms, repair shops, and labs.
            </p>
          </div>

          <ul className="pricing-features">
            <li><b>1 credit = {creditDays} days</b> of Pro on 1 machine</li>
            <li>One shared key for your whole team</li>
            <li>Buy multiple credits in one payment</li>
            <li>Check remaining balance anytime</li>
          </ul>

          <div className="pricing-action">
            <div className="pack-picker">
              <p className="pack-picker-label">Choose number of credits</p>
              <div className="pack-row">
                {PRESET_PACKS.map((n) => (
                  <button
                    key={n}
                    type="button"
                    className={`pack${custom === "" && pack === n ? " pack-active" : ""}`}
                    onClick={() => {
                      setPack(n);
                      setCustom("");
                    }}
                  >
                    <b>{n}</b>
                    <span>{rupees(unit * n)}</span>
                  </button>
                ))}
              </div>
              <label className="pack-custom" htmlFor="custom-credits">
                Or enter a custom number
                <input
                  id="custom-credits"
                  type="number"
                  min={min}
                  max={max}
                  value={custom}
                  placeholder={String(pack)}
                  onChange={(event) => setCustom(event.target.value)}
                />
              </label>
              <p className="pack-summary">
                {chosenValid ? (
                  <>
                    <b>{chosen}</b> credit{chosen === 1 ? "" : "s"} = <b>{rupees(unit * chosen)}</b> total
                  </>
                ) : (
                  `Enter a number between ${min} and ${max}.`
                )}
              </p>
            </div>

            {chosenValid ? (
              <AccessPurchase
                kind="credits"
                credits={chosen}
                apiBase={apiBase}
                embedded
                onComplete={() => setLookup("")}
              />
            ) : (
              <p className="credits-idle">Select a credit pack to continue.</p>
            )}
          </div>
        </article>
      </div>

      <div className="credits-lookup">
        <h3>Check credit balance</h3>
        <p className="credits-lookup-sub">Already have an institutional key? See how many credits are left.</p>
        <form onSubmit={checkKey}>
          <input
            value={lookupKey}
            onChange={(event) => setLookupKey(event.target.value)}
            placeholder="Paste your gphc- key"
            spellCheck="false"
            required
          />
          <button type="submit" disabled={lookingUp}>
            {lookingUp ? "Checking..." : "Check balance"}
          </button>
        </form>
        {lookup && (
          <p className="lookup-result" aria-live="polite">
            <b>{lookup.creditsRemaining} of {lookup.creditsTotal}</b> credits left
            {" · "}{lookup.daysPerCredit} days per credit
          </p>
        )}
        {lookupError && (
          <p className="buy-error" role="alert">
            {lookupError}
          </p>
        )}
      </div>
    </section>
  );
}

export default CreditsSection;
