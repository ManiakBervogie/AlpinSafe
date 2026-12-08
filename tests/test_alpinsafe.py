import json
import subprocess
from pathlib import Path

APP_DIR = Path(r"D:\AI_Projects\AlpinSafe")

def test_alpinsafe_conservative_safety_invariants():
    engine_path = APP_DIR / "alpinsafe_engine.js"
    html_path = APP_DIR / "index.html"
    assert engine_path.exists() and html_path.exists()

    html = html_path.read_text(encoding="utf-8-sig")
    assert "lawine.at" in html
    assert "avalanches.org" in html
    assert "140" in html
    assert "NO FALSE SENSE OF SECURITY" in html

    harness = """
const fs = require('fs');
const vm = require('vm');
const ctx = { window: {}, console };
ctx.window = ctx;
vm.createContext(ctx);
vm.runInContext(fs.readFileSync(process.env.ENGINE_PATH, 'utf8'), ctx);
const evalFn = ctx.AlpinSafeEngine.evaluateAlpineConditions;

const ideal = evalFn({
  region: 'Rax', activity: 'wandern', avalancheLevel: 1, slopeAngleDeg: 15,
  windSpeedKmh: 5, freshSnowCm: 0, visibilityMeters: 5000,
  reports: [{ ageHours: 2, text: 'Weg trocken, griffig und stabil' }]
});
if (ideal.favorableProbabilityPct > 85 || ideal.residualRiskPct < 15) {
  throw new Error('Falsche Scheinsicherheit bei Idealbedingungen: ' + JSON.stringify(ideal));
}

const av4 = evalFn({
  region: 'Arlberg', activity: 'skitour', avalancheLevel: 4, slopeAngleDeg: 35,
  windSpeedKmh: 10, freshSnowCm: 0, visibilityMeters: 5000,
  reports: [{ ageHours: 1, text: 'Traumhafter Pulver, super griffig und sicher' }]
});
if (av4.favorableProbabilityPct > 15 || av4.riskBand !== 'CRITICAL_AVOID') {
  throw new Error('Lawinenwarnstufe 4 wurde verharmlost! ' + JSON.stringify(av4));
}

const thunder = evalFn({
  region: 'Grossglockner', activity: 'bergsteigen', avalancheLevel: 1, slopeAngleDeg: 25,
  windSpeedKmh: 20, thunderstormRisk: true,
  reports: [{ ageHours: 1, text: 'Gute Verhaeltnisse' }]
});
if (thunder.favorableProbabilityPct > 20 || thunder.riskBand !== 'CRITICAL_AVOID') {
  throw new Error('Gewittergefahr nicht konservativ gekappt! ' + JSON.stringify(thunder));
}

const stale = evalFn({
  region: 'Hohe Tauern', activity: 'skitour', avalancheLevel: 2, slopeAngleDeg: 28,
  reports: [{ ageHours: 72, text: 'Vor 3 Tagen stabil' }]
});
if (stale.confidencePct >= 40 || !stale.hazards.some(h => h.includes('VERALTETE MELDUNGEN'))) {
  throw new Error('Veraltete Meldungen nicht abgewertet! ' + JSON.stringify(stale));
}

console.log(JSON.stringify({ ok: true, ideal: ideal.favorableProbabilityPct, av4: av4.favorableProbabilityPct }));
"""
    res = subprocess.run(
        ["node", "-e", harness],
        env={"PATH": "", "SystemRoot": r"C:\Windows", "ENGINE_PATH": str(engine_path)},
        capture_output=True, text=True, encoding="utf-8", errors="replace", timeout=10,
    )
    assert res.returncode == 0, f"AlpinSafe Node-Test fehlgeschlagen: {res.stderr}"


def test_alpinsafe_git_remote_and_live_github_pages_url():
    import subprocess, urllib.request
    r = subprocess.run(["git", "-C", str(APP_DIR), "remote", "get-url", "origin"], capture_output=True, text=True, check=True)
    assert "ManiakBervogie/AlpinSafe" in r.stdout
    req = urllib.request.Request("https://maniakbervogie.github.io/AlpinSafe/", headers={"User-Agent": "AlpinSafe-Test/1.0"})
    with urllib.request.urlopen(req, timeout=8) as resp:
        html = resp.read().decode("utf-8", errors="replace")
        assert resp.status == 200
        assert "AlpinSafe" in html and "NO FALSE SENSE OF SECURITY" in html
