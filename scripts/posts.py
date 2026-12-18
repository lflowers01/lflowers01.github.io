"""Read notes and projects directly from Markdown files with optional YAML front matter."""
from datetime import date, datetime
from pathlib import Path
import re
from urllib.parse import urlsplit

import yaml


def load_posts(directory, kind):
    entries, ids = [], set()
    for path in sorted(Path(directory).iterdir()):
        if not path.is_file() or path.suffix.lower() != '.md' or path.name.startswith('_'):
            continue
        try:
            text, meta = path.read_text(encoding='utf-8-sig').strip(), {}
            if text.startswith('---\n'):
                match = re.match(r'^---\n(.*?)\n---(?:\n|$)', text, re.S)
                if not match:
                    raise ValueError('Front matter needs a closing --- line')
                meta = yaml.safe_load(match[1]) or {}
                text = text[match.end():].strip()
            if not isinstance(meta, dict):
                raise ValueError('Front matter must contain field: value pairs')
            allowed = (
                {'title', 'date', 'summary', 'draft'}
                | (
                    {'x', 'y'} if kind == 'notes'
                    else {
                        'rank', 'area', 'problem', 'posed_by', 'result', 'verification', 'toolchain',
                        'declarations', 'palomar_status', 'palomar_url', 'release_tag', 'doi',
                        'upstream_status', 'upstream_url', 'upstream_issue_label', 'upstream_issue_url',
                        'repo', 'commit', 'pdf', 'author', 'ai_system', 'disclosure',
                        'source_label', 'source_url', 'image', 'image_alt',
                    } if kind == 'proofs'
                    else {'status', 'role', 'repo', 'image', 'image_alt', 'tag', 'listed'}
                )
            )
            if set(meta) - allowed:
                raise ValueError('Unknown fields: ' + ', '.join(map(str, set(meta) - allowed)))
            if type(meta.get('draft', False)) is not bool:
                raise ValueError('draft must be true or false')
            if meta.get('draft'):
                continue
            slug = re.sub(r'[^a-z0-9]+', '-', path.stem.lower()).strip('-')
            if kind in ('projects', 'proofs') and slug in {'ai-tools', 'formal-proofs'}:
                raise ValueError(f'{slug} is reserved for a collection page')
            if not slug or slug in {'index', 'archive'} or slug in ids:
                raise ValueError('Use a unique filename other than index.md or archive.md')
            ids.add(slug)
            heading = re.match(r'^# (.+)(?:\n|$)', text)
            title = meta.get('title', heading[1] if heading else path.stem.replace('-', ' ').replace('_', ' ').capitalize())
            if heading:
                text = text[heading.end():].strip()
            if not text:
                raise ValueError('Add some post text, or set draft: true')
            fallback_date = re.match(r'^\d{4}-\d{2}-\d{2}', path.stem)
            published = str(meta.get('date', fallback_date[0] if fallback_date else datetime.fromtimestamp(path.stat().st_mtime).date()))
            date.fromisoformat(published)
            if not isinstance(title, str) or not title.strip():
                raise ValueError('title must be nonempty text')
            paragraph = next((b for b in text.split('\n\n') if not b.startswith(('#', '```', '- ', '!['))), title)
            summary = re.sub(r'\s+', ' ', re.sub(r'[*`_]', '', paragraph)).strip()
            summary = summary if len(summary) <= 180 else summary[:177].rsplit(' ', 1)[0] + '…'
            summary = meta.get('summary', summary)
            if not all(isinstance(value, str) and value.strip() for value in (title, summary)):
                raise ValueError('title and summary must be nonempty text')
            entry = {'id': slug, 'title': title, 'date': published, 'summary': summary, 'body': text}
            if kind == 'notes':
                entry.update(excerpt=summary, x=meta.get('x'), y=meta.get('y'), color=0)
                for axis in ('x', 'y'):
                    if entry[axis] is not None and (type(entry[axis]) not in (int, float) or not 0 <= entry[axis] <= 1):
                        raise ValueError(f'{axis} must be a number between 0 and 1')
            elif kind == 'proofs':
                rank = meta.get('rank')
                if type(rank) is not int or rank < 1:
                    raise ValueError('rank must be a positive integer (1 = top)')
                decls = meta.get('declarations', [])
                if not isinstance(decls, list) or not decls or not all(isinstance(d, str) and d.strip() for d in decls):
                    raise ValueError('declarations must be a nonempty list of Lean theorem names')
                entry.update(
                    rank=rank,
                    area=meta.get('area', 'Mathematics'),
                    problem=meta.get('problem', ''),
                    posed_by=meta.get('posed_by', ''),
                    result=meta.get('result', ''),
                    verification=meta.get('verification', 'Verified in Lean 4 (kernel-checked, comparator-audited)'),
                    toolchain=meta.get('toolchain', 'Lean v4.36.0 · Mathlib v4.36.0'),
                    declarations=decls,
                    palomar_status=meta.get('palomar_status', 'Registration pending'),
                    palomar_url=meta.get('palomar_url', ''),
                    release_tag=meta.get('release_tag', ''),
                    doi=meta.get('doi', ''),
                    upstream_status=meta.get('upstream_status', ''),
                    upstream_url=meta.get('upstream_url', ''),
                    upstream_issue_label=meta.get('upstream_issue_label', ''),
                    upstream_issue_url=meta.get('upstream_issue_url', ''),
                    repo=meta.get('repo', ''),
                    commit=str(meta.get('commit', '')),
                    pdf=meta.get('pdf', ''),
                    author=meta.get('author', 'Lucas Daniel Flowers'),
                    ai_system=meta.get('ai_system', 'Gemini 4 Carbon (Google Antigravity)'),
                    disclosure=meta.get('disclosure', ''),
                    source_label=meta.get('source_label', ''),
                    source_url=meta.get('source_url', ''),
                    image=meta.get('image', ''),
                    imageAlt=meta.get('image_alt', title),
                )
                if not isinstance(entry['disclosure'], str):
                    raise ValueError('disclosure must be text')
                if not entry['disclosure'].strip():
                    entry['disclosure'] = (
                        f"Author: {entry['author']}. Formalized in Lean 4 with {entry['ai_system']} "
                        f"under the direction and responsibility of {entry['author']}."
                    )
                req_str = (
                    'area', 'problem', 'posed_by', 'result', 'verification', 'toolchain',
                    'palomar_status', 'repo', 'commit', 'pdf', 'author', 'ai_system',
                    'source_label', 'source_url',
                )
                if not all(isinstance(entry[k], str) and entry[k].strip() for k in req_str):
                    raise ValueError('Proof metadata fields must be nonempty text')
                opt_str = (
                    'palomar_url', 'release_tag', 'doi', 'upstream_status', 'upstream_url',
                    'upstream_issue_label', 'upstream_issue_url', 'commit', 'pdf',
                    'source_label', 'source_url', 'image', 'imageAlt',
                )
                if not all(isinstance(entry[k], str) for k in opt_str):
                    raise ValueError('Optional proof fields must be text')
                for lk, uk in (
                    ('source_label', 'source_url'),
                    ('upstream_status', 'upstream_url'),
                    ('upstream_issue_label', 'upstream_issue_url'),
                ):
                    if bool(entry[lk].strip()) != bool(entry[uk].strip()):
                        raise ValueError(f'{lk} and {uk} must be provided together')
                if entry['doi'] and not re.fullmatch(r'10\.\d{4,9}/[^\s"<>]+', entry['doi']):
                    raise ValueError('doi must be a bare DOI identifier')
                if entry['commit'] and not re.fullmatch(r'[0-9a-f]{7,40}', entry['commit']):
                    raise ValueError('commit must be a lowercase hex git SHA')
                for key in ('repo', 'palomar_url', 'source_url', 'upstream_url', 'upstream_issue_url'):
                    value = entry[key]
                    if key == 'repo' or value:
                        if not (urlsplit(value).scheme == 'https' and urlsplit(value).netloc):
                            raise ValueError(f'{key} must be an HTTPS URL')
                for key in ('pdf', 'image'):
                    value = entry[key]
                    if value and not (value.startswith('/assets/') and '..' not in value.split('/')):
                        raise ValueError(f'{key} must be an /assets/ path')
            else:
                if type(meta.get('listed', True)) is not bool:
                    raise ValueError('listed must be true or false')
                entry.update(status=meta.get('status', 'In progress'), role=meta.get('role', 'Design and development'), repo=meta.get('repo', ''), image=meta.get('image', ''), imageAlt=meta.get('image_alt', title), tag=meta.get('tag', ''), listed=meta.get('listed', True))
                if not all(isinstance(entry[k], str) for k in ('status', 'role', 'repo', 'image', 'imageAlt', 'tag')):
                    raise ValueError('Project fields must be text')
                for key in ('repo', 'image'):
                    value = entry[key]
                    if value and not (urlsplit(value).scheme == 'https' and urlsplit(value).netloc) and not (key == 'image' and value.startswith('/assets/') and '..' not in value.split('/')):
                        raise ValueError(f'{key} must be an HTTPS URL' + (' or an /assets/ path' if key == 'image' else ''))
            entries.append(entry)
        except (ValueError, yaml.YAMLError) as error:
            raise ValueError(f'{path}: {error}') from error
    if kind == 'proofs':
        seen_ranks = set()
        for entry in entries:
            if entry['rank'] in seen_ranks:
                raise ValueError(f"Duplicate proof rank: {entry['rank']}")
            seen_ranks.add(entry['rank'])
        entries.sort(key=lambda entry: (entry['rank'], -date.fromisoformat(entry['date']).toordinal(), entry['id']))
    else:
        entries.sort(key=lambda entry: (-date.fromisoformat(entry['date']).toordinal(), entry['id']))
    if kind == 'notes':
        for i, entry in enumerate(entries):
            for axis, default in zip(('x', 'y'), ((.08, .85, .42)[i % 3], (.08, .16, .83)[i % 3])):
                if entry[axis] is None:
                    entry[axis] = default
    return entries
