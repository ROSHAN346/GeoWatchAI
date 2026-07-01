from app.core.config import settings


def calculate_severity(
    vegetation_change: float,
    water_change: float,
    urban_change: float,
) -> float:
    score = (
        abs(vegetation_change) * settings.SEVERITY_VEG_WEIGHT
        + abs(water_change) * settings.SEVERITY_WATER_WEIGHT
        + abs(urban_change) * settings.SEVERITY_URBAN_WEIGHT
    ) * 100 / 50
    return min(score, 100.0)


def get_severity_label(score: float) -> str:
    if score <= 25:
        return "LOW"
    if score <= 50:
        return "MEDIUM"
    if score <= 75:
        return "HIGH"
    return "CRITICAL"


def adjust_severity_for_weather(
    base_severity: str,
    weather_context: dict,
    vegetation_change: float,
) -> str:
    score_map = {"LOW": 12.5, "MEDIUM": 37.5, "HIGH": 62.5, "CRITICAL": 87.5}
    score = score_map.get(base_severity, 37.5)

    drought_index = weather_context.get("drought_index", 0)
    total_precip = weather_context.get("total_precipitation", 0)
    avg_temp = weather_context.get("avg_temperature", 25)

    if drought_index > 0.6 and vegetation_change < -10:
        score += 10
    elif drought_index > 0.4 and vegetation_change < -5:
        score += 5

    if total_precip < 10 and vegetation_change < -15:
        score += 8

    if avg_temp > 35 and vegetation_change < -10:
        score += 5

    score = min(score, 100.0)
    return get_severity_label(score)


def generate_weather_impact_text(weather_context: dict, vegetation_change: float) -> str:
    drought_index = weather_context.get("drought_index", 0)
    total_precip = weather_context.get("total_precipitation", 0)
    avg_temp = weather_context.get("avg_temperature", 25)

    if drought_index > 0.6 and vegetation_change < -10:
        return "Severe drought conditions likely contributed to significant vegetation loss."
    if drought_index > 0.4 and vegetation_change < -5:
        return "Moderate drought conditions may have contributed to vegetation stress."
    if total_precip < 10 and vegetation_change < -10:
        return "Low rainfall period coincides with observed vegetation decline."
    if avg_temp > 35 and vegetation_change < -10:
        return "High temperature extremes may have stressed vegetation cover."
    if vegetation_change > 10 and total_precip > 50:
        return "Adequate rainfall supported vegetation recovery and growth."
    return "Weather conditions had minimal impact on observed changes."
