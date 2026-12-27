# SPDX-License-Identifier: MIT
"""Compile a version 1 Live FX assignment profile into 16 target IDs."""
import json
from pathlib import Path
import re

TARGETS = (
    "algorithm", "feedback", "transpose", "level", "reverb_send", "delay_send",
    "return", "reverb_time", "delay_feedback", "lfo_speed", "lfo_delay",
    "pitch_depth", "amp_depth", "op1_level", "op2_level", "op3_level",
    "op4_level", "op5_level", "op6_level", "cutoff", "drive", "mono",
)

DEFAULT = {
    "version": 1, "name": "OPEN Live",
    "quick": ["cutoff", "drive", "reverb_send", "delay_send", "algorithm", "feedback", "mono", "level"],
    "fx": ["cutoff", "drive", "reverb_send", "delay_send", "reverb_time", "delay_feedback", "return", "level"],
}


def unique(pairs):
    result = {}
    for key, value in pairs:
        if key in result:
            raise ValueError(f"duplicate key: {key}")
        result[key] = value
    return result


def decode(text):
    if len(text) > 8192:
        raise ValueError("profile is too large")
    profile = json.loads(text, object_pairs_hook=unique)
    if type(profile) is not dict or set(profile) != set(DEFAULT):
        raise ValueError("expected version, name, quick and fx")
    if type(profile["version"]) is not int or profile["version"] != 1:
        raise ValueError("unsupported profile version")
    name = profile["name"]
    if not isinstance(name, str) or not re.fullmatch(r"[a-zA-Z0-9 _+\-]{1,32}", name.strip()):
        raise ValueError("invalid profile name")
    profile["name"] = name.strip()
    for page in ("quick", "fx"):
        values = profile[page]
        if type(values) is not list or len(values) != 8 or any(key not in TARGETS for key in values):
            raise ValueError(f"{page} must contain eight known target IDs")
    return profile


def compile_profile(path=None):
    if path and Path(path).stat().st_size > 8192:
        raise ValueError("profile is too large")
    profile = decode(Path(path).read_text(encoding="utf-8-sig")) if path else DEFAULT
    return bytes(TARGETS.index(k) for k in profile["quick"] + profile["fx"])


def header(compiled):
    if len(compiled) != 16 or max(compiled) >= len(TARGETS):
        raise ValueError("invalid binding IDs")
    # User-entered names never become source, logs or firmware metadata.
    return ("/* SPDX-License-Identifier: MIT */\n#define LIVE_MAPPING_DEFAULTS {" +
            ", ".join(str(x) for x in compiled) + "}\n").encode("ascii")
