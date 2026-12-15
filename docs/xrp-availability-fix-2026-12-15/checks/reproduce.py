#!/usr/bin/env python3
"""Offline pure baseline/patch verification. No install, server, live adapters or network.
Run: python3 checks/reproduce.py /absolute/path/stage1.zip [--base-bars exact-base-bars.json]
Outputs into --output (default checks/reproduced/). Requires Linux user/net namespaces.
Optional XRP replay refuses any base-bars file except the frozen prior SHA256.
"""
from pathlib import Path
import argparse,hashlib,zipfile,tempfile,shutil,subprocess,json,concurrent.futures,platform
p=argparse.ArgumentParser(description=__doc__);p.add_argument('archive',type=Path);p.add_argument('--base-bars',type=Path);p.add_argument('--output',type=Path,default=Path(__file__).resolve().parent/'reproduced');a=p.parse_args()
package=Path(__file__).resolve().parent.parent
sha=lambda p:hashlib.sha256(p.read_bytes()).hexdigest()
expected='72a1f84ee3598aafa1dd386233facf1fe23b448e936b38ab5c581d1746e863d5'
assert sha(a.archive)==expected,'wrong baseline ZIP'
if a.base_bars: assert sha(a.base_bars)=='a40acc13eeda0290aed199196e309dbdec50699d01bf6e99928d799db38340d8','not the frozen original XRP input; replay refused'
a.output.mkdir(parents=True,exist_ok=True)
def inventory(root):
    files=[p for p in root.rglob('*') if p.is_file()]
    with concurrent.futures.ThreadPoolExecutor(max_workers=32) as pool:return dict(pool.map(lambda p:(str(p.relative_to(root)),sha(p)),files))
with tempfile.TemporaryDirectory(prefix='xrp-safety-') as tmp:
    tmp=Path(tmp)
    with zipfile.ZipFile(a.archive) as z:
        assert all(not Path(n).is_absolute() and '..' not in Path(n).parts for n in z.namelist())
        z.extractall(tmp/'baseline')
    base=tmp/'baseline/Bybit-2q-Fib-Scanner';patched=tmp/'patched';shutil.copytree(base,patched)
    for name in ['research-structure.mjs','research-structure.test.mjs','research-availability.test.mjs']:shutil.copyfile(package/'source'/name,patched/name)
    before,after=inventory(base),inventory(patched)
    assert {k for k in before if before[k]!=after[k]}=={'research-structure.mjs','research-structure.test.mjs'}
    assert set(after)-set(before)=={'research-availability.test.mjs'}
    for label,root in [('baseline',base),('patched',patched)]:
        proc=subprocess.run(['python3','tools/test-offline.py','--pure'],cwd=root,capture_output=True,text=True)
        (a.output/(label+'.tap')).write_text(proc.stdout+proc.stderr);assert proc.returncode==0,label+' tests failed'
    if a.base_bars:
        # trace imports only pure modules. OS isolation just as the test runner.
        proc=subprocess.run(['unshare','-Urn','node',str(package/'checks/trace-xrp.mjs'),str(base),str(patched),str(a.base_bars.resolve())],capture_output=True,text=True)
        (a.output/'xrp-before-after.json').write_text(proc.stdout);assert proc.returncode==0,proc.stderr
    assert inventory(base)==before and inventory(patched)==after,'test mutated source'
    manifest={'node':subprocess.check_output(['node','--version'],text=True).strip(),'platform':platform.platform(),'archiveSha256':expected,'baselineSource':before,'patchedSource':after,'sourceUnchangedDuringTests':True,'xrpReplay':'EXECUTED' if a.base_bars else 'BLOCKED_ORIGINAL_BASE_BARS_MISSING','actualFeedAvailability':'UNKNOWN','scope':'pure tests; no entry/fill/PnL'}
    (a.output/'execution-manifest.json').write_text(json.dumps(manifest,indent=2)+'\n')
print('PASS: original and patched pure suites; source mutation check; XRP '+manifest['xrpReplay'])
