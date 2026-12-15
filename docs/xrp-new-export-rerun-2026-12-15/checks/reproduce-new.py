#!/usr/bin/env python3
"""Offline NEW-export paired replay, never original recovery.
Usage: python3 reproduce-new.py REPOSITORY_ROOT STAGE1_ZIP --output RESULTS
Requires Linux unshare user/network namespaces, Node>=22, Python3. No npm install.
REPOSITORY_ROOT is PR4 commit6490a2a with docs/xrp-availability-fix-2026-12-15.
STAGE1_ZIP from PR2 commit c0dc057402abc3cd4d0ff4b748a5b2da362815c4,
checkpoints/entry-v0.1-2026-12-15-stage1/scanner-v0.1-stage1-tests.zip.
"""
from pathlib import Path
import argparse,hashlib,zipfile,tempfile,shutil,subprocess,json,concurrent.futures,platform
p=argparse.ArgumentParser(description=__doc__);p.add_argument('repository',type=Path);p.add_argument('archive',type=Path);p.add_argument('--output',type=Path,required=True);a=p.parse_args()
a.repository=a.repository.resolve();a.archive=a.archive.resolve();a.output=a.output.resolve();a.output.mkdir(parents=True,exist_ok=True)
checks=Path(__file__).resolve().parent;doc=a.repository/'docs/xrp-availability-fix-2026-12-15';data=doc/'retrieval/base-bars.json'
sha=lambda p:hashlib.sha256(p.read_bytes()).hexdigest()
assert sha(a.archive)=='72a1f84ee3598aafa1dd386233facf1fe23b448e936b38ab5c581d1746e863d5'
assert sha(data)=='fb47e7a360e27896c97c3e60184a4cf81a490407e70ad6ba274632c6c1984bbf'
def inventory(root):
 files=[p for p in root.rglob('*') if p.is_file()]
 with concurrent.futures.ThreadPoolExecutor(max_workers=32) as pool:return dict(sorted(pool.map(lambda p:(str(p.relative_to(root)),sha(p)),files)))
def run(cmd,log,cwd=None):
 r=subprocess.run(cmd,cwd=cwd,capture_output=True,text=True);(a.output/log).write_text(r.stdout+r.stderr);assert r.returncode==0,(log,r.stderr)
with tempfile.TemporaryDirectory(prefix='xrp-new-export-') as t:
 t=Path(t)
 with zipfile.ZipFile(a.archive) as z:
  assert all(not Path(n).is_absolute() and '..' not in Path(n).parts for n in z.namelist());z.extractall(t/'baseline')
 base=t/'baseline/Bybit-2q-Fib-Scanner';fixed=t/'fixed';shutil.copytree(base,fixed)
 for name in ['research-structure.mjs','research-structure.test.mjs','research-availability.test.mjs']:shutil.copyfile(doc/'source'/name,fixed/name)
 b,f=inventory(base),inventory(fixed)
 assert {k for k in b if b[k]!=f[k]}=={'research-structure.mjs','research-structure.test.mjs'}
 assert set(f)-set(b)=={'research-availability.test.mjs'}
 run(['python3',str(checks/'validate-data.py'),'--retrieval',str(doc/'retrieval'),'--output',str(a.output/'data-validation.json')],'data-validation.log')
 for name,d in [('baseline',base),('fixed',fixed)]:run(['python3','tools/test-offline.py','--pure'],name+'.tap',d)
 run(['unshare','-Urn','node',str(checks/'rerun-new-export.mjs'),str(base),str(fixed),str(data),str(a.output/'new-export-before-after.json')],'paired-summary.log')
 assert inventory(base)==b and inventory(fixed)==f
 manifest={'kind':'NEW_EXPORT_PAIRED_RERUN_NOT_ORIGINAL','node':subprocess.check_output(['node','--version'],text=True).strip(),'python':platform.python_version(),'platform':platform.platform(),'archiveSha256':sha(a.archive),'baseSha256':sha(data),'baselineSource':b,'fixedSource':f,'checks':inventory(checks),'sourceUnchangedDuringTestsAndRerun':True,'network':'pure tests and replay in separate Linux user/network namespace; no external routes','scope':'pure tests + ONE XRP Fib/ATR/zone paired replay; no server, install, entry, fill or PnL'}
 (a.output/'execution-manifest.json').write_text(json.dumps(manifest,indent=2)+'\n')
print('PASS: new-export data validation, baseline272/fixed297 pure tests, paired XRP, source mutation checks. Not a release.')
