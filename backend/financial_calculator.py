"""
SIH26092 - Financial Calculator

POST /calculate-emi
  { scheme, principal, tenure_months, annual_rate_percent?, moratorium_months? }
  -> { monthly_emi, total_interest, total_payment, schedule[], ... }

Standard reducing-balance EMI:
    EMI = P * r * (1+r)^n / ((1+r)^n - 1)
where r = monthly rate and n = number of EMI-paying months (after moratorium).
During the moratorium no EMI is due; simple interest accrues and is capitalised
into the principal when repayment starts (the usual treatment for concessional /
education loans). A month-by-month amortisation schedule is returned so the UI
can chart the outstanding balance and the interest/principal split honestly
instead of approximating it client-side.
"""

from typing import Optional
from inference import SCHEME_INFO


class CalculatorError(ValueError):
    """Raised for user-correctable input problems (mapped to HTTP 400)."""


def _parse_rate_range(rate_str: str) -> tuple[float, float]:
    """'6.5% - 8%' -> (6.5, 8.0)"""
    lo, hi = rate_str.replace("%", "").split("-")
    return float(lo.strip()), float(hi.strip())


def calculate_emi(scheme: str, principal: float, tenure_months: int,
                   annual_rate_percent: Optional[float] = None,
                   moratorium_months: int = 0,
                   include_schedule: bool = True) -> dict:
    """
    scheme:              one of the SCHEME_INFO keys (e.g. "micro_finance")
    principal:           loan amount requested (must be <= scheme's max_loan_amount)
    tenure_months:       repayment period AFTER the moratorium (number of EMIs)
    annual_rate_percent: optional; defaults to the scheme's concessional rate
    moratorium_months:   months with no EMI where interest accrues
    """
    if scheme not in SCHEME_INFO or scheme == "not_eligible":
        raise CalculatorError(f"Cannot calculate EMI for scheme '{scheme}'.")
    info = SCHEME_INFO[scheme]

    try:
        principal = float(principal)
        tenure_months = int(tenure_months)
        moratorium_months = int(moratorium_months or 0)
    except (TypeError, ValueError):
        raise CalculatorError("Principal, tenure and moratorium must be numbers.")

    if principal <= 0:
        raise CalculatorError("Loan amount must be greater than zero.")
    if tenure_months <= 0:
        raise CalculatorError("Tenure must be at least 1 month.")
    if tenure_months > 600:
        raise CalculatorError("Tenure cannot exceed 600 months.")
    if moratorium_months < 0:
        raise CalculatorError("Moratorium cannot be negative.")
    if moratorium_months > 60:
        raise CalculatorError("Moratorium cannot exceed 60 months.")

    max_loan = info["max_loan_amount"]
    if max_loan is not None and principal > max_loan:
        raise CalculatorError(
            f"Loan amount Rs {principal:,.0f} exceeds the {scheme.replace('_', ' ')} "
            f"maximum of Rs {max_loan:,.0f}."
        )

    if annual_rate_percent is None:
        annual_rate_percent = info["default_rate"]
    annual_rate_percent = float(annual_rate_percent)
    if annual_rate_percent < 0 or annual_rate_percent > 100:
        raise CalculatorError("Interest rate must be between 0 and 100 percent.")

    rate_note = None
    if info["rate_min"] is not None and not (info["rate_min"] <= annual_rate_percent <= info["rate_max"]):
        rate_note = (
            f"Entered rate {annual_rate_percent:g}% is outside the scheme's published "
            f"range of {info['interest_rate']}."
        )

    monthly_rate = annual_rate_percent / 12 / 100

    # ---- Moratorium: simple interest accrues, capitalised at repayment start ---
    moratorium_interest = principal * monthly_rate * moratorium_months
    effective_principal = principal + moratorium_interest

    if monthly_rate == 0:
        emi = effective_principal / tenure_months
    else:
        factor = (1 + monthly_rate) ** tenure_months
        emi = effective_principal * monthly_rate * factor / (factor - 1)

    total_payment = emi * tenure_months
    total_interest = total_payment - principal  # includes moratorium interest

    schedule = []
    if include_schedule:
        balance = principal
        month = 0
        for m in range(1, moratorium_months + 1):
            month += 1
            interest = principal * monthly_rate
            balance += interest
            schedule.append({
                "month": month,
                "phase": "moratorium",
                "emi": 0.0,
                "principal_component": 0.0,
                "interest_component": round(interest, 2),
                "outstanding_balance": round(balance, 2),
            })
        balance = effective_principal
        for m in range(1, tenure_months + 1):
            month += 1
            interest = balance * monthly_rate
            principal_component = emi - interest
            balance = max(balance - principal_component, 0.0)
            if m == tenure_months:
                balance = 0.0  # absorb floating point residue
            schedule.append({
                "month": month,
                "phase": "repayment",
                "emi": round(emi, 2),
                "principal_component": round(principal_component, 2),
                "interest_component": round(interest, 2),
                "outstanding_balance": round(balance, 2),
            })

    return {
        "scheme": scheme,
        "principal": round(principal, 2),
        "annual_rate_percent": round(annual_rate_percent, 3),
        "annual_rate": round(annual_rate_percent, 3),          # alias for older clients
        "moratorium_months": moratorium_months,
        "moratorium_interest": round(moratorium_interest, 2),
        "effective_principal": round(effective_principal, 2),
        "tenure_months": tenure_months,
        "tenure_months_after_moratorium": tenure_months,        # alias for older clients
        "total_months": tenure_months + moratorium_months,
        "monthly_emi": round(emi, 2),
        "total_interest": round(total_interest, 2),
        "total_payment": round(total_payment, 2),
        "interest_share_percent": round(total_interest / total_payment * 100, 2) if total_payment else 0.0,
        "scheme_rate_range": info["interest_rate"],
        "rate_note": rate_note,
        "schedule": schedule,
    }


if __name__ == "__main__":
    r = calculate_emi("micro_finance", 120_000, 36, moratorium_months=3, include_schedule=False)
    for k, v in r.items():
        print(f"{k}: {v}")
    print()
    r2 = calculate_emi("term_loan", 2_000_000, 84, annual_rate_percent=10.0, moratorium_months=6)
    print({k: v for k, v in r2.items() if k != "schedule"})
    print("schedule rows:", len(r2["schedule"]), "last:", r2["schedule"][-1])
