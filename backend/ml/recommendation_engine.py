HIGH = "High"; MEDIUM = "Medium"; LOW = "Low"

def generate_recommendations(sentiment_agg, topics_result, csi_result, churn_result) -> list:
    recs = []
    primary = sentiment_agg.get("primary", sentiment_agg.get("vader", {}))
    neg_pct = primary.get("negative_pct", 0)
    pos_pct = primary.get("positive_pct", 0)
    model   = sentiment_agg.get("model_used", "VADER")

    if neg_pct >= 40:
        recs.append({"category":"Sentiment","priority":HIGH,
            "title":"Critical: High Negative Sentiment Detected",
            "detail":f"{neg_pct:.1f}% of reviews are negative (analysed via {model}).",
            "action":"Launch emergency customer satisfaction survey. Assign dedicated response team."})
    elif neg_pct >= 25:
        recs.append({"category":"Sentiment","priority":MEDIUM,
            "title":"Elevated Negative Feedback",
            "detail":f"{neg_pct:.1f}% negative reviews signal growing dissatisfaction.",
            "action":"Schedule monthly feedback review. Identify and address top complaint drivers."})

    if pos_pct >= 70:
        recs.append({"category":"Sentiment","priority":LOW,
            "title":"Strong Positive Sentiment — Leverage for Marketing",
            "detail":f"{pos_pct:.1f}% positive reviews. Customer advocacy opportunity.",
            "action":"Launch referral programme. Collect testimonials for marketing."})

    for pp in topics_result.get("pain_points", [])[:3]:
        kw = ", ".join(pp.get("keywords", [])[:5])
        recs.append({"category":"Product / Operations",
            "priority": HIGH if pp.get("pct", 0) >= 15 else MEDIUM,
            "title":  f"Recurring Complaint: {pp.get('label','Unknown')}",
            "detail": f"Detected in {pp.get('count',0)} reviews. Key signals: {kw}.",
            "action": f"Investigate root cause. Assign cross-functional team within 30 days."})

    csi = csi_result.get("overall_csi")
    if csi is not None:
        if csi < 50:
            recs.append({"category":"Customer Satisfaction","priority":HIGH,
                "title":"CSI Below Acceptable Threshold",
                "detail":f"Overall CSI is {csi:.1f}/100. Urgent intervention required.",
                "action":"Initiate executive review. Set 60-day improvement target."})
        elif csi < 65:
            recs.append({"category":"Customer Satisfaction","priority":MEDIUM,
                "title":"CSI Below Industry Benchmark",
                "detail":f"CSI at {csi:.1f}/100. Industry benchmark is 70.",
                "action":"Focus improvement on lowest performing departments."})

    for d in sorted(csi_result.get("dept_csi", []), key=lambda x: x["csi"])[:2]:
        if d["csi"] < 60:
            recs.append({"category":"Department Performance","priority":MEDIUM,
                "title":f"Low CSI in {d['name']} Department",
                "detail":f"CSI {d['csi']:.1f}. Avg rating {d['avg_rating']:.1f}.",
                "action":f"Conduct focused review of {d['name']} operations."})

    summary       = churn_result.get("summary", {})
    total         = summary.get("total_customers", 1)
    high_risk     = summary.get("high_risk_count", 0)
    high_risk_pct = (high_risk / total * 100) if total > 0 else 0

    if high_risk_pct >= 20:
        recs.append({"category":"Customer Retention","priority":HIGH,
            "title":"Significant Churn Risk Identified",
            "detail":f"{high_risk} customers ({high_risk_pct:.1f}%) at high churn risk.",
            "action":"Deploy targeted win-back campaign. Offer personalised incentives."})
    elif high_risk_pct >= 10:
        recs.append({"category":"Customer Retention","priority":MEDIUM,
            "title":"Moderate Churn Risk Requires Monitoring",
            "detail":f"{high_risk} customers flagged as high-risk.",
            "action":"Begin proactive outreach to at-risk customers."})

    order = {HIGH:0, MEDIUM:1, LOW:2}
    recs.sort(key=lambda x: order.get(x["priority"], 3))
    for i, r in enumerate(recs):
        r["id"] = i + 1
    return recs
