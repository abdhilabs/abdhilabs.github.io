import os, subprocess, hashlib, datetime, json, re
from pathlib import Path
root=Path('/root/projects/abdhilabs.github.io/research/apple-sources')
root.mkdir(parents=True,exist_ok=True)
sources={
'apple-home.html':'https://www.apple.com/', 'iphone.html':'https://www.apple.com/iphone/', 'mac.html':'https://www.apple.com/mac/', 'ipad.html':'https://www.apple.com/ipad/', 'newsroom.html':'https://www.apple.com/newsroom/',
'hig-root.html':'https://developer.apple.com/design/human-interface-guidelines/', 'hig-typography.html':'https://developer.apple.com/design/human-interface-guidelines/typography/', 'hig-color.html':'https://developer.apple.com/design/human-interface-guidelines/color/', 'hig-layout.html':'https://developer.apple.com/design/human-interface-guidelines/layout/', 'hig-materials.html':'https://developer.apple.com/design/human-interface-guidelines/materials/', 'hig-motion.html':'https://developer.apple.com/design/human-interface-guidelines/motion/', 'hig-accessibility.html':'https://developer.apple.com/design/human-interface-guidelines/accessibility/', 'hig-buttons.html':'https://developer.apple.com/design/human-interface-guidelines/buttons/', 'hig-touch-targets.html':'https://developer.apple.com/design/human-interface-guidelines/accessibility/#Touch-targets',
}
rows=[]
for name,url in sources.items():
 p=root/name
 r=subprocess.run(['curl','-L','--max-time','50','-sS','-D',str(p)+'.headers','-o',str(p),url],capture_output=True,text=True)
 data=p.read_bytes() if p.exists() else b''
 headers=Path(str(p)+'.headers').read_text(errors='ignore') if Path(str(p)+'.headers').exists() else ''
 status='unknown'; ct='unknown'
 for line in headers.splitlines():
  if line.startswith('HTTP/'): status=line.split()[1]
  if line.lower().startswith('content-type:'): ct=line.split(':',1)[1].strip()
 rows.append({'filename':name,'url':url,'retrieved_at':datetime.datetime.now(datetime.timezone.utc).isoformat(),'status':status,'content_type':ct,'bytes':len(data),'sha256':hashlib.sha256(data).hexdigest(),'curl_error':r.stderr.strip(),'nontrivial':len(data)>3000})
manifest=['# Apple source manifest','']
for x in rows:
 manifest += [f"## {x['filename']}",f"- Original URL: {x['url']}",f"- Retrieved at: {x['retrieved_at']}",f"- HTTP status: {x['status']}; content-type: {x['content_type']}",f"- Bytes: {x['bytes']}; SHA-256: `{x['sha256']}`",f"- Non-trivial (>3KB): {x['nontrivial']}"+(f"; curl note: {x['curl_error']}" if x['curl_error'] else ''),'']
(root/'MANIFEST.md').write_text('\n'.join(manifest))
print(json.dumps(rows,indent=2))
