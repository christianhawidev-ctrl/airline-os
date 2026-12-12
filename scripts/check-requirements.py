#!/usr/bin/env python3
"""Validate the separate implementation register against the immutable Phase 0 baseline."""
import csv
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
BASELINE = ROOT / 'docs/phase-0/requirements.csv'
EXECUTION = ROOT / 'docs/engineering/requirements-status.csv'
ALLOWED = {'Planned', 'Designed', 'Implemented', 'Tested', 'Verified', 'Blocked'}

with BASELINE.open(newline='', encoding='utf-8') as stream:
    baseline_reader = csv.DictReader(stream)
    baseline_fields = list(baseline_reader.fieldnames or [])
    baseline = list(baseline_reader)
with EXECUTION.open(newline='', encoding='utf-8') as stream:
    execution_reader = csv.DictReader(stream)
    execution_fields = list(execution_reader.fieldnames or [])
    execution = list(execution_reader)

assert len(baseline) == 924, f'Expected 924 baseline rows, found {len(baseline)}'
assert len(execution) == len(baseline), 'Execution register row count differs from baseline'
assert len({row['ID'] for row in baseline}) == len(baseline), 'Duplicate baseline IDs'
assert {row['ID'] for row in baseline} == {row['ID'] for row in execution}, 'ID set mismatch'
assert execution_fields[:len(baseline_fields)] == baseline_fields, 'Baseline columns/order were not preserved'
base_by_id = {row['ID']: row for row in baseline}
for row in execution:
    identifier = row['ID']
    for field in baseline_fields:
        assert row[field] == base_by_id[identifier][field], f'Phase 0 field changed for {identifier}: {field}'
    status = row['Execution status']
    assert status in ALLOWED, f'Invalid execution status for {identifier}: {status}'
    if status in {'Tested', 'Verified'}:
        assert row['Execution evidence'].strip(), f'{status} row lacks evidence: {identifier}'
print(f'PASS: {len(execution)} unchanged requirement IDs, valid execution statuses and evidence references.')
