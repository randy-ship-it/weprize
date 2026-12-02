#!/usr/bin/env python3
"""Kept for old notes: the spin tiers are now built by scripts/recalibrate.py (run scripts/recalibrate.sh)."""
import os, sys
here = os.path.dirname(os.path.abspath(__file__))
os.execv(sys.executable, [sys.executable, os.path.join(here, 'recalibrate.py')])
