#!/usr/bin/env python3
"""Generate a Graphviz ERD from the live PostgreSQL schema."""
import subprocess
from pathlib import Path

OUT = Path(__file__).resolve().parents[1] / "diagrams"
tables = {
 "app_users": ["id|bigint|PK", "email|varchar|UQ", "initials|varchar|", "full_name|varchar|", "password_hash|varchar|", "role|varchar|", "is_active|boolean|", "created_at|timestamptz|"],
 "projects": ["id|bigint|PK", "project_name|varchar|", "project_manager_id|bigint|FK", "created_date|date|"],
 "activities": ["id|bigint|PK", "activity_number|varchar|UQ", "activity_name|varchar|", "project_id|bigint|FK", "status|varchar|", "created_date|date|", "start_date|date|", "due_date|date|", "volume_unit|varchar|"],
 "activity_translators": ["id|bigint|PK", "activity_id|bigint|FK", "translator_id|bigint|FK", "is_responsible|boolean|", "assigned_date|date|", "responsible_activity_id|bigint|FK"],
 "work_records": ["id|bigint|PK", "activity_id|bigint|FK", "translator_id|bigint|FK", "record_date|date|", "translated_volume|numeric|", "work_hours|numeric|", "rework_pages|numeric|", "rework_review_id|bigint|FK", "created_at|timestamptz|", "updated_at|timestamptz|"],
 "weekly_estimates": ["id|bigint|PK", "activity_id|bigint|FK", "translator_id|bigint|FK", "week_start_date|date|UQ", "remaining_text_volume|numeric|", "completed_volume_snapshot|numeric|", "created_at|timestamptz|", "updated_at|timestamptz|"],
 "reviews": ["id|bigint|PK", "activity_id|bigint|FK", "chief_editor_id|bigint|FK", "cycle_number|int|UQ", "review_kind|varchar|", "week_start_date|date|", "submitted_at|timestamptz|", "checking_date|date|", "result|varchar|", "mistakes_notes|text|", "document_storage_key|varchar|", "document_original_name|varchar|", "document_content_type|varchar|", "document_size_bytes|bigint|", "document_sha256|varchar|", "expected_checking_hours|numeric|", "decided_at|timestamptz|", "open_slot|smallint|UQ", "correction_pages|int|", "correction_page_numbers|text|"],
 "review_annotations": ["id|bigint|PK", "review_id|bigint|FK", "page_number|int|", "kind|varchar|", "rects_json|text|", "quoted_text|text|", "comment|text|", "suggested_replacement|text|", "created_at|timestamptz|", "updated_at|timestamptz|"],
 "review_transfers": ["id|bigint|PK", "review_id|bigint|FK", "manager_id|bigint|FK", "previous_editor_id|bigint|FK", "new_editor_id|bigint|FK", "transferred_at|timestamptz|"],
 "project_chief_editors": ["id|bigint|PK", "project_id|bigint|FK", "chief_editor_id|bigint|FK", "is_responsible|boolean|", "responsible_project_id|bigint|FK"],
 "chief_editor_availability": ["user_id|bigint|PK,FK", "weekly_hours|numeric|", "updated_at|timestamptz|"],
 "notifications": ["id|bigint|PK", "user_id|bigint|FK", "activity_id|bigint|FK", "type|varchar|", "period_date|date|", "dedupe_key|varchar|UQ", "message|varchar|", "created_at|timestamptz|", "is_read|boolean|", "read_at|timestamptz|", "deleted_at|timestamptz|"],
 "work_record_edit_requests": ["id|bigint|PK", "work_record_id|bigint|FK", "active_work_record_id|bigint|FK", "translator_id|bigint|FK", "project_manager_id|bigint|FK", "reason|varchar|", "status|varchar|", "decision_comment|varchar|", "requested_at|timestamptz|", "decided_at|timestamptz|", "used_at|timestamptz|"],
}
edges = [
 ("projects","project_manager_id","app_users","id"),
 ("activities","project_id","projects","id"),
 ("activity_translators","activity_id","activities","id"),
 ("activity_translators","translator_id","app_users","id"),
 ("activity_translators","responsible_activity_id","activities","id"),
 ("work_records","activity_id","activities","id"),
 ("work_records","translator_id","app_users","id"),
 ("work_records","rework_review_id","reviews","id"),
 ("weekly_estimates","activity_id","activities","id"),
 ("weekly_estimates","translator_id","app_users","id"),
 ("reviews","activity_id","activities","id"),
 ("reviews","chief_editor_id","app_users","id"),
 ("review_annotations","review_id","reviews","id"),
 ("review_transfers","review_id","reviews","id"),
 ("review_transfers","manager_id","app_users","id"),
 ("review_transfers","previous_editor_id","app_users","id"),
 ("review_transfers","new_editor_id","app_users","id"),
 ("project_chief_editors","project_id","projects","id"),
 ("project_chief_editors","chief_editor_id","app_users","id"),
 ("chief_editor_availability","user_id","app_users","id"),
 ("notifications","user_id","app_users","id"),
 ("notifications","activity_id","activities","id"),
 ("work_record_edit_requests","work_record_id","work_records","id"),
 ("work_record_edit_requests","active_work_record_id","work_records","id"),
 ("work_record_edit_requests","translator_id","app_users","id"),
 ("work_record_edit_requests","project_manager_id","app_users","id"),
]

def html_table(name, cols):
    rows = []
    for c in cols:
        col, typ, key = c.split("|")
        keytxt = key.replace(",", ", ") if key else "&nbsp;"
        color = "#1F4E78" if "PK" in key else ("#9C2A2A" if "FK" in key else "#333333")
        weight = "BOLD" if key else "NORMAL"
        rows.append(f'<TR><TD ALIGN="LEFT" PORT="{col}"><FONT COLOR="{color}" POINT-SIZE="8"><B>{col}</B></FONT></TD>'
                    f'<TD ALIGN="LEFT"><FONT POINT-SIZE="7">{typ}</FONT></TD>'
                    f'<TD ALIGN="CENTER"><FONT COLOR="{color}" POINT-SIZE="7"><B>{keytxt}</B></FONT></TD></TR>')
    body = "".join(rows)
    return (f'<<TABLE BORDER="0" CELLBORDER="0" CELLSPACING="0" CELLPADDING="2">'
            f'<TR><TD COLSPAN="3" BGCOLOR="#1F4E78"><FONT COLOR="white" POINT-SIZE="10"><B>{name}</B></FONT></TD></TR>'
            f'<TR><TD BGCOLOR="#D9E2F3"><FONT POINT-SIZE="7"><B>column</B></FONT></TD>'
            f'<TD BGCOLOR="#D9E2F3"><FONT POINT-SIZE="7"><B>type</B></FONT></TD>'
            f'<TD BGCOLOR="#D9E2F3"><FONT POINT-SIZE="7"><B>key</B></FONT></TD></TR>'
            f'{body}</TABLE>>')

lines = ['digraph ERD {',
         'graph [rankdir=LR, bgcolor="white", fontname="Helvetica", nodesep=0.28, ranksep=0.55, pad=0.2, splines=spline];',
         'node [shape=plaintext, fontname="Helvetica", fontsize=8, margin="0.02,0.02"];',
         'edge [color="#64748B", penwidth=1.1, arrowsize=0.6, fontname="Helvetica", fontsize=7];']
for name, cols in tables.items():
    lines.append(f'{name} [label={html_table(name, cols)}];')
for i, (a, ac, b, bc) in enumerate(edges):
    lines.append(f'{a}:"{ac}":e -> {b}:"{bc}":w [id="e{i}"];')
lines.append('legend [shape=plaintext, label=<<TABLE BORDER="1" CELLBORDER="0" CELLSPACING="2" CELLPADDING="3"><TR><TD COLSPAN="2"><B>LEGEND</B></TD></TR><TR><TD ALIGN="LEFT">PK</TD><TD ALIGN="LEFT">primary key</TD></TR><TR><TD ALIGN="LEFT">FK</TD><TD ALIGN="LEFT">foreign key</TD></TR><TR><TD ALIGN="LEFT">UQ</TD><TD ALIGN="LEFT">unique / partial unique slot</TD></TR><TR><TD ALIGN="LEFT">Crow foot</TD><TD ALIGN="LEFT">many rows reference the parent row</TD></TR></TABLE>>];')
lines.append('}')
dot = "\n".join(lines)
(OUT / "easylang-erd.dot").write_text(dot)
subprocess.run(["dot", "-Tpng", str(OUT / "easylang-erd.dot"), "-o", str(OUT / "easylang-erd.png")], check=True)
subprocess.run(["dot", "-Tsvg", str(OUT / "easylang-erd.dot"), "-o", str(OUT / "easylang-erd.svg")], check=True)
subprocess.run(["dot", "-Tpdf", str(OUT / "easylang-erd.dot"), "-o", str(OUT / "easylang-erd.pdf")], check=True)
print("wrote ERD")
