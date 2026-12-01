"""Read public response headers. Does not proxy sites or alter their security headers."""
import concurrent.futures,datetime,json,re,urllib.request
from pathlib import Path
root=Path(__file__).resolve().parents[1];urls=sorted(set(re.findall(r"url:'(https://[^']+)'",(root/'dist/data.js').read_text())));portfolio='https://southdev.codxa-agency.online'
def probe(url):
 result={'url':url,'checked_at':datetime.datetime.now(datetime.timezone.utc).isoformat()}
 try:
  with urllib.request.urlopen(urllib.request.Request(url,headers={'User-Agent':'Mozilla/5.0'}),timeout=15) as response:
   csp=response.headers.get('Content-Security-Policy','');xfo=response.headers.get('X-Frame-Options','').upper();fa=re.search(r'frame-ancestors\s+([^;]+)',csp)
   blocked=(fa and portfolio not in fa.group(1) and '*' not in fa.group(1)) or (not fa and xfo in ['DENY','SAMEORIGIN']);result.update(status=response.status,mode='blocked' if blocked else 'allowed',x_frame_options=xfo or None,frame_ancestors=fa.group(1) if fa else None)
 except Exception as error:result.update(mode='unavailable',error=str(error))
 return result
rows=list(concurrent.futures.ThreadPoolExecutor(9).map(probe,urls));policy={r['url'].split('//')[1].split('/')[0]:r for r in rows};(root/'dist/assets/embed-policy.json').write_text(json.dumps(policy,indent=2));print(json.dumps([{k:r.get(k) for k in ['url','status','mode','error']} for r in rows],indent=2))
