"""
SIH26092 - Partner Eligibility Ranker

rank_partners(recommended_scheme, partner_shortlist[]) -> ranked_partners[]

The backend hands over a shortlist already filtered by distance. This module
filters by scheme match and ranks by fund-utilisation health first, distance
second. Partners with high NPAs or overdues stay in the list but are flagged
`eligible_for_disbursement = False` with an `exclusion_reason`, so the UI can
show *why* an application should not be routed there (PS requirement:
"ensuring applications aren't sent to partners with high NPAs or overdues").
"""

STATUS_PENALTY = {"healthy": 0, "high_npa": 2, "overdue": 3}  # lower is better

STATUS_LABELS = {
    "en": {"healthy": "Healthy", "high_npa": "High NPA", "overdue": "Overdue"},
    "hi": {"healthy": "स्वस्थ", "high_npa": "उच्च NPA", "overdue": "बकाया"},
}

EXCLUSION_REASONS = {
    "en": {
        "high_npa": "Excluded from fresh disbursement: NPA level above the tolerance threshold.",
        "overdue": "Excluded from fresh disbursement: repayment to the corporation is overdue.",
    },
    "hi": {
        "high_npa": "नए वितरण से बाहर: NPA स्तर सहनशीलता सीमा से अधिक है।",
        "overdue": "नए वितरण से बाहर: निगम को पुनर्भुगतान बकाया है।",
    },
}


def _handles_scheme(recommended_scheme: str, scheme_types_handled) -> list[str]:
    """Return the normalised list of schemes handled (accepts list or CSV string)."""
    if isinstance(scheme_types_handled, str):
        return [s.strip() for s in scheme_types_handled.split(",") if s.strip()]
    return list(scheme_types_handled or [])


def rank_partners(recommended_scheme: str, partner_shortlist: list[dict],
                  lang: str = "en") -> list[dict]:
    """
    partner_shortlist: list of dicts, each like
        { partner_id, name, category, scheme_types_handled (list | csv string),
          distance_km, fund_utilization_status, ... }

    Returns: ranked list, healthiest + nearest + scheme-matched first.
    Partners that don't handle the recommended scheme are excluded entirely.
    """
    labels = STATUS_LABELS.get(lang, STATUS_LABELS["en"])
    reasons = EXCLUSION_REASONS.get(lang, EXCLUSION_REASONS["en"])

    eligible = []
    for p in partner_shortlist:
        handled = _handles_scheme(recommended_scheme, p.get("scheme_types_handled"))
        if recommended_scheme in handled:
            q = dict(p)
            q["scheme_types_handled"] = handled
            eligible.append(q)

    ranked = sorted(
        eligible,
        key=lambda p: (STATUS_PENALTY.get(p["fund_utilization_status"], 9), p["distance_km"]),
    )

    for rank, p in enumerate(ranked, start=1):
        status = p["fund_utilization_status"]
        p["rank"] = rank
        p["status_label"] = labels.get(status, status)
        p["eligible_for_disbursement"] = status == "healthy"
        p["exclusion_reason"] = None if status == "healthy" else reasons.get(status)

    return ranked


if __name__ == "__main__":
    sample = [
        {"partner_id": "CP004", "name": "OSFDC District Office – Keonjhar", "category": "SCA",
         "scheme_types_handled": ["micro_finance", "term_loan", "educational_loan"],
         "distance_km": 3.2, "fund_utilization_status": "healthy"},
        {"partner_id": "CP008", "name": "Odisha Grameen Bank – Balikuda", "category": "RRB",
         "scheme_types_handled": "micro_finance,term_loan",
         "distance_km": 1.5, "fund_utilization_status": "high_npa"},
        {"partner_id": "CP001", "name": "Annapurna Finance – Niali", "category": "NBFC-MFI",
         "scheme_types_handled": ["micro_finance"],
         "distance_km": 2.1, "fund_utilization_status": "overdue"},
    ]
    for p in rank_partners("micro_finance", sample):
        print(p["rank"], p["name"], p["eligible_for_disbursement"], p["exclusion_reason"])
