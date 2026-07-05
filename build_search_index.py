import json, os, re, html

CHAPTERS_DIR = os.path.join(os.path.dirname(__file__), 'chapters')
TOC_FILE = os.path.join(CHAPTERS_DIR, 'toc.json')
OUTPUT_FILE = os.path.join(CHAPTERS_DIR, 'search_index.json')

with open(TOC_FILE, 'r', encoding='utf-8') as f:
    toc = json.load(f)

index = []
for entry in toc:
    ch = entry['num']
    title = entry['title']
    fn = f'ch{ch:02d}.html'
    fp = os.path.join(CHAPTERS_DIR, fn)
    if not os.path.exists(fp):
        print(f'WARNING: {fn} not found, skipping')
        continue
    with open(fp, 'r', encoding='utf-8') as f:
        content = f.read()
    # Remove HTML tags, decode entities
    text = re.sub(r'<[^>]+>', ' ', content)
    text = html.unescape(text)
    text = re.sub(r'\s+', ' ', text).strip()
    # Truncate to 15000 chars to keep file manageable
    text = text[:15000]
    index.append({'ch': ch, 'title': title, 'text': text})

with open(OUTPUT_FILE, 'w', encoding='utf-8') as f:
    json.dump(index, f, ensure_ascii=False, indent=1)

print(f'Generated search_index.json with {len(index)} chapters')
