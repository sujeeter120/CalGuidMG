#!/usr/bin/env python3
"""Entry point for the integrated MG1 Calibration Guide with authentication."""

import sys
import os
import json

CONFIG_PATH = os.path.join(os.path.dirname(__file__), "config.json")


def load_config():
    config = {}
    if os.path.exists(CONFIG_PATH):
        with open(CONFIG_PATH, "r") as f:
            config = json.load(f)
    return config


if __name__ == "__main__":
    from auth_system import app

    config = load_config()
    app.main(db_path=config.get("db_path"))
