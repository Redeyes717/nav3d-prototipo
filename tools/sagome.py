# Scarica da OpenStreetMap (Overpass) le sagome degli edifici intorno ai monumenti fatti per Zenit.
# Gira su GitHub Actions (vedi .github/workflows/sagome.yml) e salva monumenti/sagome.json.
import json, glob, time, urllib.request, urllib.parse
EP = ['https://overpass-api.de/api/interpreter', 'https://overpass.kumi.systems/api/interpreter', 'https://overpass.private.coffee/api/interpreter']
out = {}
for fn in sorted(glob.glob('monumenti/zone/*.json')):
    for e in json.load(open(fn)):
        f = e.get('fit')
        if not f: continue
        R = int(max(200, max(f['L'], f['W']) * 1.5)); la, lo = e['p'][1], e['p'][0]
        q = f'[out:json][timeout:90];(way[building](around:{R},{la},{lo});relation[building](around:{R},{la},{lo});way[leisure=stadium](around:{R},{la},{lo});way["building:part"](around:{R},{la},{lo}););out geom tags;'
        d = None
        for ep in EP * 2:
            try:
                d = json.load(urllib.request.urlopen(urllib.request.Request(ep, data=urllib.parse.urlencode({'data': q}).encode(), headers={'User-Agent': 'zenit-nav3d-sagome'}), timeout=120)); break
            except Exception as ex:
                print('retry', e['i'], ep, ex); time.sleep(5)
        if d is None: continue
        B = []
        for el in d['elements']:
            if el['type'] == 'way' and 'geometry' in el:
                B.append({'id': 'w%d' % el['id'], 't': el.get('tags', {}), 'r': [[[round(g['lon'], 7), round(g['lat'], 7)] for g in el['geometry']]]})
            elif el['type'] == 'relation':
                rs = [[[round(g['lon'], 7), round(g['lat'], 7)] for g in m['geometry']] for m in el.get('members', []) if m.get('role') == 'outer' and 'geometry' in m]
                if rs: B.append({'id': 'r%d' % el['id'], 't': el.get('tags', {}), 'r': rs})
        out[e['i']] = {'p': e['p'], 'b': B}
        print(e['i'], len(B)); time.sleep(2)
json.dump(out, open('monumenti/sagome.json', 'w'), ensure_ascii=False, separators=(',', ':'))
