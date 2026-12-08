(function(global){
  'use strict';
  function clamp(v, lo, hi){ return Math.max(lo, Math.min(hi, v)); }
  function evaluateAlpineConditions(input){
    const d = input || {};
    const activity = String(d.activity || 'skitour').toLowerCase();
    const region = String(d.region || 'Unbekanntes Gebiet').trim() || 'Unbekanntes Gebiet';
    const avLevel = clamp(Number(d.avalancheLevel || 1), 1, 5);
    const slopeDeg = clamp(Number(d.slopeAngleDeg || 25), 0, 60);
    const windKmh = clamp(Number(d.windSpeedKmh || 15), 0, 180);
    const freshSnowCm = clamp(Number(d.freshSnowCm || 0), 0, 250);
    const visibilityM = clamp(Number(d.visibilityMeters || 2000), 0, 10000);
    const thunderstormRisk = Boolean(d.thunderstormRisk);
    const icingRisk = Boolean(d.icingRisk);
    const reports = Array.isArray(d.reports) ? d.reports : [];
    const hazards = [];
    const mandatoryGear = ['Alpinnotruf 140 / Euro-Notruf 112', 'Erste-Hilfe-Set & Biwaksack', 'Offline-Karte & geladenes Mobiltelefon'];
    if (activity === 'skitour' || activity === 'skifahren') {
      mandatoryGear.push('LVS-Geraet (eingeschaltet & Partnercheck)', 'Lawinenschaufel & Lawinensonde');
    } else if (activity === 'bergsteigen') {
      mandatoryGear.push('Steigeisen / Groedel & Pickel bei Firn/Eis', 'Helm & Wetterschutz');
    }
    let favorableProb = 88;
    let criticalCap = 88;
    if (avLevel >= 4) {
      hazards.push('KRITISCH: Lawinenwarnstufe ' + avLevel + ' (Gross/Sehr gross) - Verzicht dringend empfohlen!');
      criticalCap = Math.min(criticalCap, 12);
      favorableProb -= 72;
    } else if (avLevel === 3) {
      hazards.push('ERHOEHTE GEFAHR: Lawinenwarnstufe 3 (Erheblich) - defensives Gelaende unter 30 Grad waehlen!');
      criticalCap = Math.min(criticalCap, slopeDeg >= 30 ? 22 : 42);
      favorableProb -= (slopeDeg >= 30 ? 55 : 35);
    } else if (avLevel === 2) {
      hazards.push('MAESSIGE GEFAHR: Lawinenwarnstufe 2 - Triebschnee in Kammlagen & Rinnen beachten.');
      if (slopeDeg >= 35) { criticalCap = Math.min(criticalCap, 45); favorableProb -= 32; } else { favorableProb -= 14; }
    }
    if (thunderstormRisk) {
      hazards.push('KRITISCH: Gewitter-/Blitzschlaggefahr - Grate, Gipfel & Klettersteige meiden!');
      criticalCap = Math.min(criticalCap, 15);
      favorableProb -= 65;
    }
    if (windKmh >= 60) {
      hazards.push('STURMWARNUNG (' + windKmh + ' km/h): Massive Triebschneebildung & Auskuehlung!');
      criticalCap = Math.min(criticalCap, 25);
      favorableProb -= 45;
    } else if (windKmh >= 35) {
      hazards.push('Starker Hoehenwind (' + windKmh + ' km/h): Verfrachtung & Windchill beachten.');
      favorableProb -= 16;
    }
    if (freshSnowCm >= 30) {
      hazards.push('Neuschnee (' + freshSnowCm + ' cm): Setzung abwarten, spontane Rutsche moeglich.');
      criticalCap = Math.min(criticalCap, 35);
      favorableProb -= 28;
    }
    if (visibilityM < 150) {
      hazards.push('WHITEOUT / NEBEL (unter 150 m Sicht): Absturz- & Orientierungsgefahr!');
      criticalCap = Math.min(criticalCap, 24);
      favorableProb -= 42;
    }
    if (icingRisk) {
      hazards.push('VEREISUNG / HARSCHDECKEL: Absturzgefahr ohne Steigeisen/Harscheisen!');
      criticalCap = Math.min(criticalCap, 38);
      favorableProb -= 26;
    }
    const dangerTokens = /(lawine|wumm|riss|triebschnee|eis|vereist|steinschlag|sturm|nebel|whiteout|abgebrochen|umgekehrt|gefaehrlich)/i;
    const positiveTokens = /(gut|pulver|firn|stabil|griffig|sicher|gespurt)/i;
    let freshReportWeight = 0, warningReports = 0, staleReports = 0;
    for (const rep of reports) {
      const ageH = Math.max(0, Number(rep.ageHours != null ? rep.ageHours : 48));
      const txt = String(rep.text || '');
      const freshness = ageH <= 12 ? 1.0 : (ageH <= 24 ? 0.7 : (ageH <= 48 ? 0.4 : 0.15));
      if (ageH > 36) staleReports++;
      freshReportWeight += freshness;
      if (dangerTokens.test(txt)) {
        warningReports++;
        favorableProb -= Math.round(24 * freshness);
        criticalCap = Math.min(criticalCap, ageH <= 24 ? 38 : 55);
        hazards.push('Meldung (' + ageH + 'h alt): Warnsignal erkannt -> ' + txt.slice(0, 70));
      } else if (positiveTokens.test(txt) && ageH <= 24) {
        favorableProb += Math.round(4 * freshness);
      }
    }
    let confidencePct = Math.round(clamp(25 + Math.min(55, freshReportWeight * 18) - (staleReports * 8), 15, 92));
    if (reports.length === 0) {
      confidencePct = 20;
      hazards.push('DATENLUECKE: Keine aktuellen Gebietsmeldungen - konservative Sicherheitsmarge aktiv.');
      favorableProb -= 14;
    } else if (staleReports === reports.length) {
      hazards.push('VERALTETE MELDUNGEN (ueber 36h): Verhaeltnisse koennen sich komplett geaendert haben!');
      favorableProb -= 12;
    }
    favorableProb = Math.round(clamp(Math.min(favorableProb, criticalCap), 5, 85));
    const residualRiskPct = 100 - favorableProb;
    let riskBand = 'MODIFIED_CAUTION', riskLabel = 'ERHOEHTE VORSICHT (Defensiv planen)', badgeColor = '#f59e0b';
    if (favorableProb <= 30 || avLevel >= 4 || thunderstormRisk) {
      riskBand = 'CRITICAL_AVOID'; riskLabel = 'KRITISCH / TOUR NICHT EMPFOHLEN'; badgeColor = '#ef4444';
    } else if (favorableProb <= 55 || avLevel === 3 || warningReports > 0) {
      riskBand = 'HIGH_CAUTION'; riskLabel = 'ANSPRUCHSVOLL / HOHE VORSICHT'; badgeColor = '#f97316';
    } else if (favorableProb >= 72 && confidencePct >= 55) {
      riskBand = 'FAVORABLE_WITH_CHECK'; riskLabel = 'GUENSTIG - NUR MIT EIGENCHECK VOR ORT'; badgeColor = '#10b981';
    }
    return {
      region, activity, favorableProbabilityPct: favorableProb, residualRiskPct, confidencePct,
      riskBand, riskLabel, badgeColor, hazards, mandatoryGear,
      safetyDisclaimer: 'SICHERHEITSHINWEIS: KI- & Community-Prognosen sind Wahrscheinlichkeits-Schaetzungen und bieten KEINE Sicherheitsgarantie. Vor jeder Tour zwingend amtlichen Lawinenwarndienst (lawine.at / avalanches.org), GeoSphere-Wetterbericht pruefen und eigene Gelaendebeurteilung durchfuehren!'
    };
  }
  global.AlpinSafeEngine = { evaluateAlpineConditions };
})(typeof window !== 'undefined' ? window : globalThis);
