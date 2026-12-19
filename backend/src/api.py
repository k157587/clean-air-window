import json
import logging
import math
import re
from datetime import datetime, timezone, timedelta
from decimal import Decimal

import boto3
from ingest import GROUNDS, _cache_table, compute_all_grounds, get_city_data, get_station_readings, score_ground

logger = logging.getLogger(__name__)
TABLE_NAME = __import__("os").environ.get("TABLE_NAME", "ClearAirWindowTable")
# Smooth repeating diurnal profile: winter morning/evening peaks and midday clean-air trough.
DIURNAL_ANCHORS = [(0,1.13),(4,1.09),(6,1.18),(8,1.25),(10,1.05),(12,.88),(14,.78),(16,.82),(18,1.08),(20,1.22),(22,1.18),(24,1.13)]

class DecimalEncoder(json.JSONEncoder):
    def default(self, obj):
        if isinstance(obj, Decimal): return float(obj)
        return super().default(obj)

def _parse_time(value):
    if not re.fullmatch(r"(?:[01]\d|2[0-3]):[0-5]\d", value or ""):
        raise ValueError("time must use 24-hour HH:MM format")
    hour, minute = map(int, value.split(":"))
    return hour*60+minute

def _factor(minute):
    minute %= 1440
    hour=minute/60
    for i in range(len(DIURNAL_ANCHORS)-1):
        h0,f0=DIURNAL_ANCHORS[i]; h1,f1=DIURNAL_ANCHORS[i+1]
        if h0 <= hour <= h1:
            return f0+(f1-f0)*(hour-h0)/(h1-h0)
    return DIURNAL_ANCHORS[-1][1]

def _window_avg(base_aqi, start, duration):
    # One-minute sampling keeps arbitrary durations and midnight wrap accurate.
    end=start+duration
    return round(sum(base_aqi*_factor(minute) for minute in range(start,end))/duration)

def _best_window(base_aqi, duration):
    candidates=range(0,1440,15)
    start=min(candidates,key=lambda minute:_window_avg(base_aqi,minute,duration))
    end=(start+duration)%1440
    return f"{start//60:02d}:{start%60:02d} - {end//60:02d}:{end%60:02d}"

def _hourly_curve(base_aqi):
    return [{"time":f"{hour:02d}:00","aqi":round(base_aqi*_factor(hour*60))} for hour in range(24)]

def _json_safe(value):
    if isinstance(value, Decimal): return float(value)
    if isinstance(value, dict): return {k:_json_safe(v) for k,v in value.items()}
    if isinstance(value, list): return [_json_safe(v) for v in value]
    return value

def lambda_handler(event, context):
    params=event.get("queryStringParameters") or {}
    requested_time=params.get("time",params.get("window","14:00"))
    try:
        start=_parse_time(requested_time)
        duration=int(params.get("duration","120"))
        if duration < 15 or duration > 720: raise ValueError("duration must be between 15 and 720 minutes")
    except (ValueError,TypeError) as exc:
        return {"statusCode":400,"headers":{"Content-Type":"application/json","Access-Control-Allow-Origin":"*"},"body":json.dumps({"error":str(exc)})}
    simulate=params.get("simulate_stale","false").lower()=="true"
    query=(params.get("query") or params.get("city") or "Jaipur").strip()
    custom=None
    try:
        if params.get("lat") is not None and params.get("lon") is not None:
            lat=float(params["lat"]); lon=float(params["lon"])
            if not (-90<=lat<=90 and -180<=lon<=180): raise ValueError("coordinates out of range")
            custom={"id":"custom_pin","name":params.get("label") or "Custom Practice Pin","lat":lat,"lon":lon}
    except (ValueError,TypeError) as exc:
        return {"statusCode":400,"headers":{"Content-Type":"application/json","Access-Control-Allow-Origin":"*"},"body":json.dumps({"error":f"Invalid coordinates: {exc}"})}

    table=_cache_table()
    if query.lower() in ("jaipur",""):
        ground_defs=GROUNDS
        stations=get_station_readings(simulate)
    else:
        try:
            ground_defs,stations=get_city_data(query,table)
            stations=[dict(station) for station in stations]
            if simulate and stations:
                stale_station=sorted(stations,key=lambda station:station["station_id"])[-1]
                stale_station["updated_at"]=datetime.now(timezone.utc)-timedelta(hours=4,minutes=15)
        except Exception as exc:
            # Never return Jaipur under a different search label; that makes a
            # successful-looking response display the wrong city and grounds.
            logger.exception("City lookup failed for %r", query)
            return {"statusCode": 502, "headers": {"Content-Type": "application/json", "Access-Control-Allow-Origin": "*"}, "body": json.dumps({"error": str(exc), "city": query})}
    if custom:
        ground_defs=[*ground_defs,custom]
        if query.lower() not in ("jaipur","") and not stations:
            stations=get_station_readings(simulate)
    now=datetime.now(timezone.utc)
    results=[score_ground(ground,stations,now) for ground in ground_defs]
    for ground in results:
        base=float(ground["estimated_aqi"])
        ground["window_aqi"]=_window_avg(base,start,duration)
        ground["selected_window"]=requested_time
        ground["duration_minutes"]=duration
        ground["hourly_curve"]=_hourly_curve(base)
        ground["best_window"]=_best_window(base,duration)
    results.sort(key=lambda g:g["window_aqi"]+(40 if g["confidence_label"]=="Low" else 0))
    body={"selected_window":requested_time,"start_time":requested_time,"duration_minutes":duration,"end_time":f"{(start+duration)//60%24:02d}:{(start+duration)%60:02d}","simulate_stale":simulate,"city":query,"hourly_windows":[f"{h:02d}:00" for h in range(24)],"grounds":results,"best_window":results[0]["best_window"] if results else _best_window(100,duration)}
    return {"statusCode":200,"headers":{"Content-Type":"application/json","Access-Control-Allow-Origin":"*"},"body":json.dumps(_json_safe(body),cls=DecimalEncoder)}
