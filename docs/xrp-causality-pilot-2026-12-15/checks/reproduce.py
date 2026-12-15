"""Offline only: verify ZIP, characterize existing boundary, run 7 structure tests.
Usage: python3 checks/reproduce.py /absolute/path/scanner-v0.1-stage1-tests.zip
Does not install dependencies, start server, fetch data or modify source.
"""
from pathlib import Path
import tempfile,zipfile,hashlib,subprocess,json,platform,argparse
checks=Path(__file__).resolve().parent
parser=argparse.ArgumentParser(description=__doc__)
parser.add_argument('archive',type=Path,help='PR2 stage1 ZIP downloaded separately; expected SHA256 is checked')
archive=parser.parse_args().archive.resolve()
expected='72a1f84ee3598aafa1dd386233facf1fe23b448e936b38ab5c581d1746e863d5'
sha=lambda p:hashlib.sha256(p.read_bytes()).hexdigest()
assert sha(archive)==expected,'PR2 ZIP hash mismatch'
with tempfile.TemporaryDirectory(prefix='xrp-causal-audit-') as tmp:
    with zipfile.ZipFile(archive) as z:
        for n in z.namelist():
            assert not Path(n).is_absolute() and '..' not in Path(n).parts
        z.extractall(tmp)
    source=Path(tmp)/'Bybit-2q-Fib-Scanner'
    before={str(p.relative_to(source)):sha(p) for p in source.rglob('*') if p.is_file()}
    p=subprocess.run(['node',str(checks/'boundary-audit.mjs'),str(source)],capture_output=True,text=True,check=True)
    (checks/'boundary-result.json').write_text(p.stdout)
    p=subprocess.run(['node','--test','research-structure.test.mjs'],cwd=source,capture_output=True,text=True,check=True)
    (checks/'existing-structure-tests.tap').write_text(p.stdout+p.stderr)
    after={str(p.relative_to(source)):sha(p) for p in source.rglob('*') if p.is_file()}
    assert before==after,'Source changed during checks'
    metadata={'node':subprocess.check_output(['node','--version'],text=True).strip(),'platform':platform.platform(),'archiveSha256':expected,'sourceUnchanged':True,'sourceFiles':before,'scope':'synthetic characterization plus existing 7 structure tests only; NOT XRP replay'}
    (checks/'execution-manifest.json').write_text(json.dumps(metadata,indent=2)+'\n')
print('PASS: verified PR2 ZIP; boundary characterization; 7 existing tests; source unchanged')
